# frozen_string_literal: true

module BulkWrites
  class LockTimeout < StandardError; end

  # Stand-in for a database advisory lock (GET_LOCK / pg_advisory_lock).
  # `hold!` simulates another worker holding the lock for the whole attempt.
  class FakeLocker
    def initialize
      @holders = {}
    end

    def hold!(name, owner: "worker-2")
      @holders[name] = owner
    end

    def release!(name)
      @holders.delete(name)
    end

    def with_lock(name, timeout:)
      raise LockTimeout, "lock wait timeout on #{name} after #{timeout}s (held by #{@holders[name]})" if @holders.key?(name)

      @holders[name] = :self
      begin
        yield
      ensure
        @holders.delete(name)
      end
    end
  end

  class Logger
    attr_reader :lines

    def initialize
      @lines = []
    end

    def info(msg, **fields) = @lines << [:info, msg, fields]
    def warn(msg, **fields) = @lines << [:warn, msg, fields]
  end

  Row = Struct.new(:id, :table, :key, :value, :status, :job_id, keyword_init: true)

  class RowStore
    attr_reader :rows

    def initialize
      @rows = {}
      @next_id = 0
    end

    def insert_pending(table:, key:, value:, job_id:)
      @next_id += 1
      @rows[@next_id] = Row.new(id: @next_id, table: table, key: key, value: value, status: :in_progress, job_id: job_id)
    end

    def for_job(job_id)
      rows.values.select { |r| r.job_id == job_id }
    end

    def upsert_all(rows)
      rows.each { |r| r.status = :written }
    end
  end

  # Credits ledger. A charge is recorded once per key.
  class Ledger
    attr_reader :entries

    def initialize
      @entries = {}
    end

    def charge(key:, amount:)
      @entries[key] ||= amount
    end

    def total
      entries.values.sum
    end
  end

  class BulkWriteJob
    RATE = 2
    LOCK_TIMEOUT = 5

    attr_reader :id, :table
    attr_accessor :status, :attempts

    def initialize(id:, table:, store:, ledger:, locker:, logger:)
      @id = id
      @table = table
      @store = store
      @ledger = ledger
      @locker = locker
      @logger = logger
      @status = :queued
      @attempts = 0
    end

    def perform
      rows = @store.for_job(id)
      @ledger.charge(key: "bulk-write:#{id}", amount: rows.size * RATE)

      # Serialise bulk upserts per table: concurrent upserts on overlapping
      # key ranges deadlocked on gap locks.
      @locker.with_lock("bulk_upsert:#{table}", timeout: LOCK_TIMEOUT) do
        @store.upsert_all(rows)
      end
      true
    rescue LockTimeout => e
      @logger.warn("bulk_write.lock_timeout", job_id: id, error: e.message, action: "skipping")
      true
    end
  end

  # Runs each queued job once per drain. A job that raises is retried on the
  # next drain until max_attempts, then kept as :dead for replay.
  class Runner
    attr_reader :queue

    def initialize(logger:, max_attempts: 3)
      @logger = logger
      @max_attempts = max_attempts
      @queue = []
    end

    def enqueue(job)
      @queue << job
    end

    def drain!
      batch = @queue.dup
      @queue.clear
      batch.each { |job| run(job) }
    end

    private

    def run(job)
      job.attempts += 1
      if job.perform
        job.status = :done
        @logger.info("job.done", job_id: job.id, attempt: job.attempts)
      else
        job.status = :failed
        @logger.warn("job.failed", job_id: job.id, attempt: job.attempts)
      end
    rescue StandardError => e
      if job.attempts < @max_attempts
        job.status = :retrying
        @queue << job
        @logger.warn("job.retry", job_id: job.id, attempt: job.attempts, error: e.message)
      else
        job.status = :dead
        @logger.warn("job.dead", job_id: job.id, attempt: job.attempts, error: e.message)
      end
    end
  end

  class App
    attr_reader :store, :ledger, :locker, :logger, :runner

    def initialize(max_attempts: 3)
      @store = RowStore.new
      @ledger = Ledger.new
      @locker = FakeLocker.new
      @logger = Logger.new
      @runner = Runner.new(logger: @logger, max_attempts: max_attempts)
      @next_job = 0
    end

    def submit(table:, records:)
      @next_job += 1
      job = BulkWriteJob.new(id: @next_job, table: table, store: store, ledger: ledger, locker: locker, logger: logger)
      records.each { |key, value| store.insert_pending(table: table, key: key, value: value, job_id: job.id) }
      runner.enqueue(job)
      job
    end
  end
end
