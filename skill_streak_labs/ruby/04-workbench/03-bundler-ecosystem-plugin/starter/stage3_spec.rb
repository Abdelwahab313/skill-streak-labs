# frozen_string_literal: true

require_relative "testkit"

RSpec.describe "Stage 3: UpdateChecker" do
  def checker(set, name, strategy = :bump_versions)
    Updater::Bundler::UpdateChecker.new(
      dependency: Testkit.dependency(set, name), index: Testkit.index, versioning_strategy: strategy
    )
  end

  def requirements_after(set, name, strategy, target = nil)
    c = checker(set, name, strategy)
    reqs = target ? c.updated_requirements(Gem::Version.new(target)) : c.updated_requirements
    reqs.map(&:requirement)
  end

  it "finds the latest version, skipping yanked releases and pre-releases" do
    expect(checker("constraints", "rails").latest_version).to eq(Gem::Version.new("7.2.1"))
    expect(checker("plain", "puma").latest_version).to eq(Gem::Version.new("6.4.3"))
  end

  it "allows pre-releases when the current version is one" do
    beta = Testkit.dependency("plain", "puma").with(version: "7.0.0.beta1")

    c = Updater::Bundler::UpdateChecker.new(dependency: beta, index: Testkit.index)

    expect(c.latest_version).to eq(Gem::Version.new("7.0.0.beta2"))
  end

  it "keeps the Gemfile requirement for the no-unlock version" do
    expect(checker("constraints", "rails").latest_resolvable_version_with_no_unlock).to eq(Gem::Version.new("7.1.4"))
    expect(checker("constraints", "pg").latest_resolvable_version_with_no_unlock).to eq(Gem::Version.new("1.5.6"))
    expect(checker("constraints", "pg").latest_version).to eq(Gem::Version.new("2.0.1"))
  end

  it "skips git-sourced gems" do
    devise = checker("git_source", "devise")

    expect(devise.latest_version).to be_nil
    expect(devise.can_update?).to be(false)
  end

  it "reports whether an update exists" do
    expect(checker("git_source", "warden").up_to_date?).to be(true)
    expect(checker("constraints", "rails").up_to_date?).to be(false)
    expect(checker("constraints", "rails").can_update?).to be(true)
  end

  it "bump_versions moves the version and keeps the operator and precision" do
    expect(requirements_after("constraints", "rails", :bump_versions)).to eq(["~> 7.2.1"])
    expect(requirements_after("plain", "sinatra", :bump_versions)).to eq(["~> 4.0"])
    expect(requirements_after("plain", "rack", :bump_versions)).to eq(["3.1.7"])
    expect(requirements_after("constraints", "pg", :bump_versions)).to eq([">= 1.1, < 3.0"])
    expect(requirements_after("plain", "puma", :bump_versions)).to eq([nil])
  end

  it "lockfile_only never touches the Gemfile requirement" do
    expect(requirements_after("constraints", "rails", :lockfile_only)).to eq(["~> 7.1.3"])
    expect(requirements_after("constraints", "pg", :lockfile_only)).to eq([">= 1.1, < 2.0"])
  end

  it "widen leaves a requirement alone when the target already fits" do
    expect(requirements_after("constraints", "rails", :widen, "7.1.4")).to eq(["~> 7.1.3"])
    expect(requirements_after("constraints", "pg", :widen, "1.5.6")).to eq([">= 1.1, < 2.0"])
  end

  it "widen opens the range up to the next major when it must" do
    expect(requirements_after("constraints", "rails", :widen)).to eq([">= 7.1.3, < 8.0.0"])
    expect(requirements_after("constraints", "pg", :widen)).to eq([">= 1.1, < 3.0"])
    expect(requirements_after("plain", "rack", :widen)).to eq([">= 2.2.8, < 4.0.0"])
  end

  it "keeps the file and groups on each updated requirement" do
    rubocop = checker("groups", "rubocop").updated_requirements.first

    expect([rubocop.file, rubocop.requirement, rubocop.groups]).to eq(["Gemfile", "~> 1.66", %i[development]])
  end

  it "rejects an unknown versioning strategy" do
    expect { checker("plain", "rack", :yolo) }.to raise_error(ArgumentError)
  end
end
