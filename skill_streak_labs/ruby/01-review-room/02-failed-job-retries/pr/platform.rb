# frozen_string_literal: true

# Existing platform code, unchanged by the PR.

Job = Struct.new(:id, :account_id, :table, :rows, :failed_at, :last_error, keyword_init: true)

class JobQueue
  attr_reader :jobs

  def initialize
    @jobs = []
  end

  def enqueue(job)
    @jobs << job
    job
  end

  def delete(job)
    @jobs.delete(job)
  end

  # Keeps the job for inspection and replay; the worker never picks up a failed job.
  def fail(job, error)
    job.failed_at = Time.now
    job.last_error = "#{error.class}: #{error.message}"
  end

  def failed
    @jobs.select(&:failed_at)
  end
end

module Locker
  class Timeout < StandardError; end
end

module Store
  class Unavailable < StandardError; end # connection dropped, deadlock victim, failover
  class InvalidRow < StandardError; end  # a row breaks a constraint; the same rows fail every time
end
