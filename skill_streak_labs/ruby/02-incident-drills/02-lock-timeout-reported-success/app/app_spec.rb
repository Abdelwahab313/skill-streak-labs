# frozen_string_literal: true

require_relative "bulk_writes"

RSpec.describe BulkWrites::App do
  subject(:app) { described_class.new }

  let(:records) { { "k1" => "v1", "k2" => "v2", "k3" => "v3" } }

  it "writes every row, marks the job done and charges per row" do
    job = app.submit(table: "results", records: records)
    app.runner.drain!

    expect(app.store.for_job(job.id).map(&:status)).to all(eq(:written))
    expect(job.status).to eq(:done)
    expect(app.ledger.total).to eq(6)
  end

  it "releases the table lock after a write so the next job can take it" do
    first = app.submit(table: "results", records: records)
    second = app.submit(table: "results", records: { "k4" => "v4" })
    app.runner.drain!

    expect([first.status, second.status]).to eq(%i[done done])
  end

  it "charges once per job key even if the charge is repeated" do
    app.ledger.charge(key: "bulk-write:1", amount: 6)
    app.ledger.charge(key: "bulk-write:1", amount: 6)

    expect(app.ledger.total).to eq(6)
  end

  describe BulkWrites::Runner do
    let(:logger) { BulkWrites::Logger.new }
    let(:runner) { described_class.new(logger: logger, max_attempts: 2) }
    let(:flaky) do
      Class.new do
        attr_accessor :status, :attempts
        attr_reader :id

        def initialize(failures)
          @id = 99
          @failures = failures
          @attempts = 0
        end

        def perform
          if @failures.positive?
            @failures -= 1
            raise "boom"
          end
          true
        end
      end
    end

    it "retries a job that raised on the next drain" do
      job = flaky.new(1)
      runner.enqueue(job)
      runner.drain!
      expect(job.status).to eq(:retrying)

      runner.drain!
      expect(job.status).to eq(:done)
    end

    it "keeps a job as dead after max attempts" do
      job = flaky.new(5)
      runner.enqueue(job)
      2.times { runner.drain! }

      expect(job.status).to eq(:dead)
      expect(runner.queue).to be_empty
    end
  end
end
