# frozen_string_literal: true

require_relative "fake_http"
require_relative "pr_name_prefixer"

RSpec.describe Updater::PrNamePrefixer do
  let(:http) { FakeHttp.new }
  let(:client) { Clients::Bitbucket.new(http: http, token: "tok_app_password") }
  let(:prefixer) { described_class.new(client: client, repo: "acme/api") }

  def history(*messages)
    http.history("acme/api", messages.map { |m| FakeHttp.commit(m) })
  end

  it "copies build(deps) from a conventional-commit repo" do
    history("feat: add search", "build: pin node", "fix: typo")
    expect(prefixer.pr_name_prefix).to eq("build(deps): ")
  end

  it "uses chore(deps) when the repo has no build commits" do
    history("feat: add search", "chore: tidy", "fix: typo")
    expect(prefixer.pr_name_prefix).to eq("chore(deps): ")
  end

  it "uses a capitalised Bump for a plain capitalised repo" do
    history("Add search", "Fix typo", "Update readme")
    expect(prefixer.pr_name_prefix).to eq("Bump ")
  end

  it "uses a lowercase bump for a lowercase repo" do
    history("add search", "fix typo", "update readme")
    expect(prefixer.pr_name_prefix).to eq("bump ")
  end

  it "defaults to Bump for an empty repo" do
    history
    expect(prefixer.pr_name_prefix).to eq("Bump ")
  end

  it "falls back to Bump when Bitbucket errors" do
    http.on("/2.0/repositories/acme/api/commits", status: 500, body: {})
    expect(prefixer.pr_name_prefix).to eq("Bump ")
  end
end
