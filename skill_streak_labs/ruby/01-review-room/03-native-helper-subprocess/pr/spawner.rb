# frozen_string_literal: true

require "open3"

# Already on main, not part of the PR. Production process runner: env hash, argv, stdin.
# A single command string is run through /bin/sh by Ruby's spawn rules; several argv elements are not.
module Spawner
  class Timeout < StandardError; end

  def self.call(env, *argv, stdin_data:, timeout: nil, unsetenv_others: false)
    Open3.popen3(env, *argv, unsetenv_others: unsetenv_others) do |stdin, stdout, stderr, wait|
      out = Thread.new { stdout.read }
      err = Thread.new { stderr.read }
      stdin.write(stdin_data)
      stdin.close
      unless wait.join(timeout)
        Process.kill("KILL", wait.pid)
        wait.join
        raise Timeout, "helper killed after #{timeout}s"
      end
      [out.value, err.value, wait.value]
    end
  end
end
