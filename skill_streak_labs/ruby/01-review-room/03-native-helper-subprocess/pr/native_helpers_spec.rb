# frozen_string_literal: true

require "rbconfig"
require_relative "native_helpers"
require_relative "fake_spawner"

RSpec.describe NativeHelpers do
  let(:args) { { dependency_name: "lodash", registry_url: "https://registry.npmjs.org", auth_token: "npm_tok" } }

  def run(spawner, env: {})
    described_class.run(function: "latest_version", args: args, env: env, spawner: spawner)
  end

  it "returns the helper's result" do
    spawner = FakeSpawner.new(stdout: '{"result":{"version":"4.17.21"}}')

    expect(run(spawner)).to eq("version" => "4.17.21")
  end

  it "sends the function and its arguments as JSON on stdin" do
    spawner = FakeSpawner.new(stdout: '{"result":null}')

    run(spawner)

    expect(JSON.parse(spawner.last.stdin)).to eq(
      "function" => "latest_version",
      "args" => { "dependency_name" => "lodash", "registry_url" => "https://registry.npmjs.org" }
    )
  end

  it "passes the caller's environment to the helper" do
    spawner = FakeSpawner.new(stdout: '{"result":null}')

    run(spawner, env: { "NODE_OPTIONS" => "--max-old-space-size=2048" })

    expect(spawner.last.env["NODE_OPTIONS"]).to eq("--max-old-space-size=2048")
  end

  it "raises HelperSubprocessFailed when the helper exits non-zero" do
    spawner = FakeSpawner.new(stdout: '{"error":"boom"}', exitstatus: 1)

    expect { run(spawner) }.to raise_error(NativeHelpers::HelperSubprocessFailed)
  end

  describe Spawner do
    it "runs a real process with stdin and captures stdout" do
      out, _err, status = Spawner.call({}, RbConfig.ruby, "-e", "print STDIN.read.upcase", stdin_data: "hi")

      expect([out, status.success?]).to eq(["HI", true])
    end
  end
end
