# frozen_string_literal: true

require_relative "spawner"

# Test double for Spawner. Records what the child would have seen; never starts a process.
class FakeSpawner
  class Hung < StandardError; end

  Call = Data.define(:env, :argv, :shell, :stdin, :timeout)
  Status = Data.define(:exitstatus) do
    def success? = exitstatus.zero?
  end

  attr_reader :calls

  def initialize(stdout: "", stderr: "", exitstatus: 0, hang: false)
    @stdout = stdout
    @stderr = stderr
    @exitstatus = exitstatus
    @hang = hang
    @calls = []
  end

  def call(env, *argv, stdin_data:, timeout: nil, unsetenv_others: false)
    child_env = unsetenv_others ? env : ENV.to_h.merge(env)
    @calls << Call.new(env: child_env, argv: argv, shell: argv.size == 1, stdin: stdin_data, timeout: timeout)
    if @hang
      raise Spawner::Timeout, "helper killed after #{timeout}s" if timeout

      raise Hung, "helper never exited and nothing was going to stop it"
    end
    [@stdout, @stderr, Status.new(exitstatus: @exitstatus)]
  end

  def last = calls.last
end
