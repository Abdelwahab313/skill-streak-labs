# frozen_string_literal: true

require_relative "platform"

# Test doubles. Each records what happened so specs can assert on it.

class FakeLocker
  attr_reader :acquired

  def initialize(timeouts: 0)
    @timeouts = timeouts
    @acquired = []
  end

  def with_lock(name, timeout:)
    if @timeouts.positive?
      @timeouts -= 1
      raise Locker::Timeout, "could not get #{name} within #{timeout}s"
    end
    @acquired << name
    yield
  end
end

class FakeStore
  attr_reader :rows, :calls

  # failures: errors (or exception classes) raised by the first upsert calls, in order.
  def initialize(failures: [])
    @failures = failures.dup
    @rows = Hash.new { |h, k| h[k] = [] }
    @calls = 0
  end

  def upsert(table, rows)
    @calls += 1
    failure = @failures.shift
    raise failure if failure

    @rows[table] |= rows
  end
end

class FakeBilling
  attr_reader :charges

  def initialize
    @charges = []
  end

  # Charges once per idempotency key; without a key every call charges.
  def charge(account_id, credits:, idempotency_key: nil)
    return if idempotency_key && @charges.any? { |c| c[:idempotency_key] == idempotency_key }

    @charges << { account_id: account_id, credits: credits, idempotency_key: idempotency_key }
  end

  def total
    @charges.sum { |c| c[:credits] }
  end
end

class FakeSleeper
  attr_reader :delays

  def initialize
    @delays = []
  end

  def call(seconds)
    @delays << seconds
  end
end
