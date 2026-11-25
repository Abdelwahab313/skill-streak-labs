# typed: false
# frozen_string_literal: true

require_relative "resolver"
require_relative "testkit"

RSpec.describe "Stage 2: ToyResolver::Resolver#resolve" do
  let(:resolver) { ToyResolver::Resolver.new(ToyResolver::Testkit::INDEX) }

  def versions(hash) = ToyResolver::Testkit.versions(hash)

  it "picks the highest version for a single root" do
    expect(resolver.resolve({ "tzinfo" => "~> 2.0" })).to eq(versions("tzinfo" => "2.1.0"))
  end

  it "returns an empty hash for no roots" do
    expect(resolver.resolve({})).to eq({})
  end

  it "resolves transitive dependencies to their highest allowed versions" do
    expect(resolver.resolve({ "rails" => "~> 7.0" })).to eq(versions(
      "activesupport" => "7.2.0", "rails" => "7.2.0", "railties" => "7.2.0", "thor" => "1.3.0", "tzinfo" => "2.1.0"
    ))
  end

  it "returns the packages sorted by name" do
    expect(resolver.resolve({ "sidekiq" => ">= 7", "rails" => "~> 7.0" }).keys).to eq(
      %w[activesupport rails railties redis sidekiq thor tzinfo]
    )
  end

  it "combines every requirement placed on a package" do
    result = resolver.resolve({ "thor" => ">= 1.0", "railties" => "= 7.1.0" })
    expect(result["thor"]).to eq(Gem::Version.new("1.3.0"))
  end

  it "backtracks to an older version when the highest cannot be combined" do
    result = resolver.resolve({ "rails" => ">= 6.1", "sidekiq" => "= 6.0.0" })
    expect(result).to eq(versions(
      "activesupport" => "6.1.0", "rails" => "6.1.0", "railties" => "6.1.0", "redis" => "5.0.0",
      "sidekiq" => "6.0.0", "thor" => "1.3.0", "tzinfo" => "2.1.0"
    ))
  end

  it "skips pre-releases unless a requirement asks for one" do
    expect(resolver.resolve({ "thor" => ">= 2" })["thor"]).to eq(Gem::Version.new("2.0.0"))
    expect(resolver.resolve({ "thor" => ">= 2.1.0.rc1" })["thor"]).to eq(Gem::Version.new("2.1.0.rc1"))
  end

  it "raises VersionConflict when no combination works" do
    expect { resolver.resolve({ "rails" => "= 7.1.0", "sidekiq" => "= 6.0.0" }) }
      .to raise_error(ToyResolver::VersionConflict)
  end
end
