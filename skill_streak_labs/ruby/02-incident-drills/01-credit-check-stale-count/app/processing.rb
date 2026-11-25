# frozen_string_literal: true

module Processing
  class InsufficientCredits < StandardError; end

  Account = Struct.new(:id, :balance, keyword_init: true)
  Project = Struct.new(:id, :account_id, :word_count, keyword_init: true)
  Document = Struct.new(:id, :project_id, :words, keyword_init: true)
  Job = Struct.new(:id, :project_id, :document_id, :status, keyword_init: true)

  # Rows in memory, one hash per table.
  class Store
    attr_reader :accounts, :projects, :documents, :jobs

    def initialize
      @accounts = {}
      @projects = {}
      @documents = {}
      @jobs = {}
      @ids = Hash.new(0)
    end

    def next_id(table)
      @ids[table] += 1
    end

    def documents_for(project_id)
      documents.values.select { |d| d.project_id == project_id }
    end

    def queued_jobs_for(project_id)
      jobs.values.select { |j| j.project_id == project_id && j.status == :queued }
    end
  end

  # Background queue. Nothing runs until the test (or the worker) drains it.
  class Queue
    def initialize
      @items = []
    end

    def push(callable)
      @items << callable
    end

    def size
      @items.size
    end

    def drain!
      @items.shift.call until @items.empty?
    end
  end

  class Logger
    attr_reader :lines

    def initialize
      @lines = []
    end

    def info(msg, **fields)
      @lines << [:info, msg, fields]
    end
  end

  module Pricing
    class PerWord
      def initialize(rate)
        @rate = rate
      end

      def estimate(project)
        project.word_count * @rate
      end
    end
  end

  class WordCounter
    def initialize(store)
      @store = store
    end

    def refresh(project)
      project.word_count = @store.documents_for(project.id).sum(&:words)
    end
  end

  # Pauses a project's queued jobs when the account can't cover them.
  class CreditGuard
    def initialize(store, pricing, logger)
      @store = store
      @pricing = pricing
      @logger = logger
    end

    def call(project)
      account = @store.accounts.fetch(project.account_id)
      queued = @store.queued_jobs_for(project.id)
      return if queued.empty?

      cost = @pricing.estimate(project)
      return if cost <= account.balance

      queued.each { |job| job.status = :paused }
      @logger.info("credit_guard.paused", project_id: project.id, jobs: queued.size, cost: cost, balance: account.balance)
    end
  end

  class RecountJob
    def initialize(store, counter, guard, project_id)
      @store = store
      @counter = counter
      @guard = guard
      @project_id = project_id
    end

    def call
      project = @store.projects.fetch(@project_id)
      @counter.refresh(project)
      @guard.call(project)
    end
  end

  class Uploads
    def initialize(store, queue, counter, guard)
      @store = store
      @queue = queue
      @counter = counter
      @guard = guard
    end

    def call(project_id:, words:)
      doc = Document.new(id: @store.next_id(:documents), project_id: project_id, words: words)
      @store.documents[doc.id] = doc
      @queue.push(RecountJob.new(@store, @counter, @guard, project_id))
      doc
    end
  end

  class ProcessingJob
    def initialize(store, pricing_rate, job_id)
      @store = store
      @rate = pricing_rate
      @job_id = job_id
    end

    def call
      job = @store.jobs.fetch(@job_id)
      return unless job.status == :queued

      doc = @store.documents.fetch(job.document_id)
      account = @store.accounts.fetch(@store.projects.fetch(job.project_id).account_id)
      account.balance -= doc.words * @rate
      job.status = :done
    end
  end

  # POST /projects/:id/process
  class ProcessRequest
    def initialize(store, queue, pricing, rate, logger)
      @store = store
      @queue = queue
      @pricing = pricing
      @rate = rate
      @logger = logger
    end

    def call(project_id:)
      project = @store.projects.fetch(project_id)
      account = @store.accounts.fetch(project.account_id)

      estimate = @pricing.estimate(project)
      @logger.info("process.request", project_id: project_id, word_count: project.word_count, estimate: estimate)
      raise InsufficientCredits, "needs #{estimate}, balance #{account.balance}" if estimate > account.balance

      @store.documents_for(project_id).map do |doc|
        job = Job.new(id: @store.next_id(:jobs), project_id: project_id, document_id: doc.id, status: :queued)
        @store.jobs[job.id] = job
        @queue.push(ProcessingJob.new(@store, @rate, job.id))
        job
      end
    end
  end

  # Wires the pieces the way production does.
  class App
    RATE = 1

    attr_reader :store, :queue, :logger

    def initialize
      @store = Store.new
      @queue = Queue.new
      @logger = Logger.new
      @pricing = Pricing::PerWord.new(RATE)
      @counter = WordCounter.new(@store)
      @guard = CreditGuard.new(@store, @pricing, @logger)
    end

    def create_account(balance:)
      account = Account.new(id: store.next_id(:accounts), balance: balance)
      store.accounts[account.id] = account
    end

    def create_project(account_id:)
      project = Project.new(id: store.next_id(:projects), account_id: account_id, word_count: 0)
      store.projects[project.id] = project
    end

    def upload(project_id:, words:)
      Uploads.new(store, queue, @counter, @guard).call(project_id: project_id, words: words)
    end

    def process(project_id:)
      ProcessRequest.new(store, queue, @pricing, RATE, logger).call(project_id: project_id)
    end
  end
end
