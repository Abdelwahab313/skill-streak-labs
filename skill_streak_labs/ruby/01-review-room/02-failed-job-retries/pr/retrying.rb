# frozen_string_literal: true

# Retries a job's work in place with exponential backoff.
#
#   class SomeJob
#     include Retrying
#     retry_on Store::Unavailable, attempts: 5
#   end
module Retrying
  def self.included(base)
    base.extend(ClassMethods)
  end

  module ClassMethods
    def retry_on(*errors, attempts:)
      @retryable_errors = errors
      @max_attempts = attempts
    end

    def retryable_errors
      @retryable_errors || (superclass.respond_to?(:retryable_errors) ? superclass.retryable_errors : [])
    end

    def max_attempts
      @max_attempts || (superclass.respond_to?(:max_attempts) ? superclass.max_attempts : 1)
    end
  end

  private

  def with_retries(job)
    attempt = 0
    begin
      attempt += 1
      yield
    rescue *self.class.retryable_errors
      if attempt < self.class.max_attempts
        sleeper.call(2**attempt)
        retry
      end
      queue.delete(job)
      raise
    end
  rescue Exception => e
    logger.error("job #{job.id} gave up: #{e.class}: #{e.message}")
    false
  end
end
