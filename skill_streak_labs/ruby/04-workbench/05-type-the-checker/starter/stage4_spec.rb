# typed: false
# frozen_string_literal: true

require_relative "checker"
require_relative "testkit"

RSpec.describe "Stage 4: behaviour unchanged" do
  let(:registry) { TypeTheChecker::Registry.new(TypeTheChecker::Testkit::REGISTRY_DATA) }
  let(:now) { TypeTheChecker::Testkit::NOW }
  let(:source) { File.read(File.join(__dir__, "checker.rb")) }

  def v(string) = Gem::Version.new(string)

  def dependency(version, *requirements)
    TypeTheChecker::Dependency.new(name: "rails", version: v(version), requirements: requirements)
  end

  def checker(dep, **options) = TypeTheChecker::UpdateChecker.new(dependency: dep, registry: registry, now: now, **options)

  it "picks the highest release, skipping pre-releases" do
    expect(checker(dependency("7.1.0")).latest_version).to eq(v("7.2.0"))
  end

  it "skips ignored versions" do
    expect(checker(dependency("7.1.0"), ignored_versions: ["~> 7.2"]).latest_version).to eq(v("7.1.3"))
  end

  it "skips versions still cooling down, and treats a missing release date as old" do
    expect(checker(dependency("7.1.0"), cooldown_days: 7).latest_version).to eq(v("7.1.3"))
    thor = TypeTheChecker::Dependency.new(name: "thor", version: v("1.2.0"))
    expect(checker(thor, cooldown_days: 7).latest_version).to eq(v("1.3.0"))
  end

  it "keeps the resolvable version inside the requirements" do
    expect(checker(dependency("7.1.0", "~> 7.1.0")).latest_resolvable_version).to eq(v("7.1.3"))
    expect(checker(dependency("7.1.0", "~> 7.1")).latest_resolvable_version).to eq(v("7.2.0"))
  end

  it "bumps only exact requirements" do
    expect(checker(dependency("7.1.0", "= 7.1.0")).updated_requirements).to eq(["= 7.2.0"])
    expect(checker(dependency("7.1.0", "~> 7.1")).updated_requirements).to eq(["~> 7.1"])
  end

  it "answers can_update? and up_to_date? consistently" do
    expect(checker(dependency("7.1.0", "~> 7.1")).can_update?).to be(true)
    expect(checker(dependency("7.2.0")).can_update?).to be(false)
    expect(checker(dependency("7.2.0")).up_to_date?).to be(true)
    expect(checker(dependency("7.1.0")).up_to_date?).to be(false)
  end

  it "never reaches for T.untyped" do
    expect(source).not_to include("T.untyped")
  end
end
