# frozen_string_literal: true

require "logger"
require_relative "platform"
require_relative "retrying"

# Upserts a batch of rows into one table. Writes to a table are serialised with a named
# lock, because concurrent bulk upserts on the same table deadlock.
class BulkWriteJob
  include Retrying

  retry_on StandardError, attempts: 5

  LOCK_TIMEOUT = 5 # seconds

  def initialize(store:, locker:, billing:, queue:, sleeper: Kernel.method(:sleep), logger: Logger.new(IO::NULL))
    @store = store
    @locker = locker
    @billing = billing
    @queue = queue
    @sleeper = sleeper
    @logger = logger
  end

  # The worker marks the job complete when this returns true.
  def perform(job)
    with_retries(job) do
      billing.charge(job.account_id, credits: job.rows.size)

      locker.with_lock("bulk_write:#{job.table}", timeout: LOCK_TIMEOUT) do
        store.upsert(job.table, job.rows)
      end
      true
    rescue Locker::Timeout => e
      logger.warn("bulk write skipped, #{job.table} is busy: #{e.message}")
      true
    end
  end

  private

  attr_reader :store, :locker, :billing, :queue, :sleeper, :logger
end
