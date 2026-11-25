# frozen_string_literal: true

require "json"
require_relative "spawner"

module NativeHelpers
  HELPER_PATH = "/opt/npm_and_yarn/helpers/run.js"

  class HelperSubprocessFailed < StandardError
    attr_reader :error_class, :error_context

    def initialize(message, error_class: nil, error_context: {})
      super(message)
      @error_class = error_class
      @error_context = error_context
    end
  end

  # Runs one function of the npm helper: request as JSON on stdin, {"result": ...} as JSON on stdout.
  # The helper configures npm from --registry and --auth-token before it reads stdin.
  def self.run(function:, args:, env: {}, spawner: Spawner)
    command = "node #{HELPER_PATH} --label=#{args[:dependency_name]} " \
              "--registry=#{args[:registry_url]} --auth-token=#{args[:auth_token]}"
    stdin = JSON.dump(function: function, args: args.except(:auth_token))

    stdout, _stderr, status = spawner.call(ENV.to_h.merge(env), command, stdin_data: stdin)
    response = JSON.parse(stdout)
    return response.fetch("result") if status.success?

    raise HelperSubprocessFailed.new("#{function} failed: #{command}", error_context: { function: function })
  end
end
