# typed: false
# frozen_string_literal: true

require_relative "resolver"
require_relative "testkit"

RSpec.describe "Stage 4: conservative updates" do
  let(:resolver) { ToyResolver::Resolver.new(ToyResolver::Testkit::INDEX) }
  let(:rails_lock) { ToyResolver::Testkit::RAILS_7_0_LOCK }
  let(:big_lock) { ToyResolver::Testkit::RAILS_6_1_SIDEKIQ_6_LOCK }

  def v(string) = Gem::Version.new(string)

  it "keeps every locked version when nothing is unlocked, even if newer versions exist" do
    expect(resolver.resolve({ "rails" => "~> 7.0" }, locked: rails_lock, unlock: [])).to eq(rails_lock)
  end

  it "moves only the unlocked package" do
    result = resolver.resolve({ "rails" => "~> 7.0" }, locked: rails_lock, unlock: ["thor"])
    expect(result).to eq(rails_lock.merge("thor" => v("1.3.0")))
  end

  it "cannot move a package whose dependencies stay locked (the no-unlock answer)" do
    result = resolver.resolve({ "rails" => "~> 7.0" }, locked: rails_lock, unlock: ["rails"])
    expect(result["rails"]).to eq(v("7.0.0"))
  end

  it "explains a lock that contradicts the Gemfile" do
    expect { resolver.resolve({ "rails" => "= 7.1.0" }, locked: rails_lock, unlock: []) }
      .to raise_error(ToyResolver::VersionConflict) do |error|
        expect(error.explanation).to eq(<<~TEXT.chomp)
          Could not find compatible versions for rails:
            Gemfile.lock requires rails = 7.0.0
            Gemfile requires rails = 7.1.0
        TEXT
      end
  end

  it "drops a locked package nothing requires any more" do
    locked = rails_lock.merge("redis" => v("4.8.0"))
    result = resolver.resolve({ "rails" => "~> 7.0" }, locked: locked, unlock: [])
    expect(result).not_to have_key("redis")
    expect(ToyResolver::Resolver.diff(locked, result)).to eq("redis" => [v("4.8.0"), nil])
  end

  it "diffs changed, added and removed packages, sorted, omitting unchanged ones" do
    resolved = rails_lock.merge("thor" => v("1.3.0"), "redis" => v("5.0.0")).reject { |k, _| k == "tzinfo" }
    expect(ToyResolver::Resolver.diff(rails_lock, resolved)).to eq(
      "redis" => [nil, v("5.0.0")],
      "thor" => [v("1.2.0"), v("1.3.0")],
      "tzinfo" => [v("2.0.6"), nil]
    )
  end

  it "finds the smallest set of other packages to unlock so the target reaches its best version" do
    result = resolver.minimal_unlock({ "rails" => "~> 7.0" }, locked: rails_lock, target: "rails")
    expect(result[:unlocked]).to eq(%w[activesupport railties])
    expect(result[:versions]).to eq(rails_lock.merge(
      "rails" => v("7.2.0"), "activesupport" => v("7.2.0"), "railties" => v("7.2.0")
    ))
  end

  it "unlocks through a second level when the target's new version needs it" do
    roots = { "rails" => ">= 6.1", "sidekiq" => ">= 6.0" }
    result = resolver.minimal_unlock(roots, locked: big_lock, target: "sidekiq")
    expect(result[:unlocked]).to eq(%w[activesupport rails railties])
    expect(result[:versions]).to include(
      "sidekiq" => v("7.0.0"), "rails" => v("7.2.0"), "redis" => v("4.8.0"), "thor" => v("1.2.0")
    )
  end
end
