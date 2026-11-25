# frozen_string_literal: true

require_relative "nightly"

RSpec.describe Nightly do
  let(:lockfile) do
    <<~LOCK
      GEM
        remote: https://rubygems.org/
        specs:
          actionpack (7.0.8)
          nokogiri (1.16.5)
          rails (7.0.8)
          rake (13.2.1)

      PLATFORMS
        ruby

      DEPENDENCIES
        rails
        rake
    LOCK
  end

  let(:registry) do
    Nightly::Registry.new(
      specs: { "actionpack" => "7.1.0", "nokogiri" => "1.16.5", "rails" => "7.1.0", "rake" => "13.2.1" },
      latest: { "rails" => "7.1", "rake" => "13.2.1" }
    )
  end

  let(:job) { Nightly::Job.new(registry:) }

  it "parses the specs block" do
    parsed = Nightly::Lockfile.new(lockfile)
    expect(parsed.version_of("rails")).to eq("7.0.8")
    expect(parsed.specs.size).to eq(4)
    expect(parsed.footer).to include("DEPENDENCIES")
  end

  it "bumps the dependency in the lockfile" do
    result = job.run(lockfile_text: lockfile, dependency_name: "rails", existing_prs: [], rng: Random.new(1))
    expect(result.lockfile).to include("    rails (7.1.0)")
    expect(result.lockfile).to start_with("GEM\n  remote: https://rubygems.org/\n  specs:\n")
    expect(result.lockfile).to end_with("DEPENDENCIES\n  rails\n  rake\n")
  end

  it "opens a PR when none exists" do
    result = job.run(lockfile_text: lockfile, dependency_name: "rails", existing_prs: [], rng: Random.new(1))
    expect(result.decision).to eq(:create)
    expect(result.pull_request.to).to eq("7.1.0")
    expect(result.log).to include(a_string_starting_with("pr.created number=100"))
  end

  it "supersedes a PR that targets an older version" do
    stale = Nightly::PullRequest.new(number: 41, dependency_name: "rails", from: "7.0.8", to: "7.0.9", content_sha: "deadbeef0000")
    result = job.run(lockfile_text: lockfile, dependency_name: "rails", existing_prs: [stale], rng: Random.new(1))
    expect(result.decision).to eq(:supersede)
    expect(result.log).to include("pr.superseded closed=41 to=7.1")
  end
end
