# frozen_string_literal: true

require_relative "fakes"
require_relative "bulk_write_job"

RSpec.describe BulkWriteJob do
  let(:store) { FakeStore.new }
  let(:locker) { FakeLocker.new }
  let(:billing) { FakeBilling.new }
  let(:queue) { JobQueue.new }
  let(:sleeper) { FakeSleeper.new }
  let(:job) { described_class.new(store: store, locker: locker, billing: billing, queue: queue, sleeper: sleeper) }
  let(:record) do
    queue.enqueue(Job.new(id: 42, account_id: "acct_1", table: "tm_segments", rows: [{ id: 1 }, { id: 2 }, { id: 3 }]))
  end

  def run_job
    job.perform(record)
  rescue StandardError => e
    e
  end

  it "writes the rows under the table lock and reports success" do
    expect(job.perform(record)).to be(true)
    expect(store.rows["tm_segments"]).to eq([{ id: 1 }, { id: 2 }, { id: 3 }])
    expect(locker.acquired).to eq(["bulk_write:tm_segments"])
  end

  it "charges one credit per row" do
    job.perform(record)
    expect(billing.total).to eq(3)
  end

  context "when the database drops the connection once" do
    let(:store) { FakeStore.new(failures: [Store::Unavailable.new("connection reset")]) }

    it "retries and writes the rows" do
      expect(job.perform(record)).to be(true)
      expect(store.rows["tm_segments"].size).to eq(3)
    end
  end

  context "when the database is down for a while" do
    let(:store) { FakeStore.new(failures: Array.new(2) { Store::Unavailable.new("failover") }) }

    it "waits between attempts" do
      job.perform(record)
      expect(sleeper.delays.size).to eq(2)
      expect(sleeper.delays).to all(be_positive)
    end
  end

  context "when the database never comes back" do
    let(:store) { FakeStore.new(failures: Array.new(10) { Store::Unavailable.new("down") }) }

    it "stops after five attempts" do
      run_job
      expect(store.calls).to eq(5)
    end
  end
end
