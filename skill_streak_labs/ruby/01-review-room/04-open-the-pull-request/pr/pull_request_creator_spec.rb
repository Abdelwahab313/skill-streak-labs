# frozen_string_literal: true

require_relative "fake_github"
require_relative "pull_request_creator"

RSpec.describe PullRequestCreator do
  let(:github) { FakeGitHub.new(labels: ["dependencies"]) }
  let(:update) { PullRequestCreator::Update.new(name: "rails", from: "7.0.8", to: "7.1.0") }

  subject(:creator) { described_class.new(github:) }

  it "creates the branch, commit and pull request" do
    result = creator.create(ecosystem: "bundler", directory: "/", update:)

    expect(result.branch).to eq("dependabot/bundler/rails-7.1.0")
    expect(github.refs).to have_key("refs/heads/dependabot/bundler/rails-7.1.0")
    expect(result.title).to eq("Bump rails from 7.0.8 to 7.1.0")
    expect(result.commit_message).to eq("Bump rails from 7.0.8 to 7.1.0")
    expect(github.pulls.first.base).to eq("main")
  end

  it "puts the directory in the branch name" do
    result = creator.create(ecosystem: "npm_and_yarn", directory: "/web", update:)
    expect(result.branch).to eq("dependabot/npm_and_yarn/web/rails-7.1.0")
  end

  it "labels the pull request" do
    result = creator.create(ecosystem: "bundler", directory: "/", update:)
    expect(github.pulls.find { |p| p.number == result.number }.labels).to eq(["dependencies"])
  end

  it "includes release notes and the source link in the body" do
    creator = described_class.new(github:, release_notes: "## 7.1.0\n\nBig release.", source_url: "https://github.com/rails/rails")
    creator.create(ecosystem: "bundler", directory: "/", update:)
    expect(github.pulls.first.body).to include("Big release.").and include("https://github.com/rails/rails")
  end
end
