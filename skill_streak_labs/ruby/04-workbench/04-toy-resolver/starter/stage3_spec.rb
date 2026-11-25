# typed: false
# frozen_string_literal: true

require_relative "resolver"
require_relative "testkit"

RSpec.describe "Stage 3: ToyResolver::VersionConflict#explanation" do
  let(:resolver) { ToyResolver::Resolver.new(ToyResolver::Testkit::INDEX) }

  def conflict_for(roots)
    resolver.resolve(roots)
    raise "expected a VersionConflict"
  rescue ToyResolver::VersionConflict => e
    e
  end

  it "names the package and the two requirements that cannot be met together" do
    error = conflict_for("rails" => "= 7.1.0", "sidekiq" => "= 6.0.0")
    expect(error.package).to eq("activesupport")
    expect(error.requirements).to eq([["rails 7.1.0", "= 7.1.0"], ["sidekiq 6.0.0", "< 7"]])
    expect(error.explanation).to eq(<<~TEXT.chomp)
      Could not find compatible versions for activesupport:
        rails 7.1.0 requires activesupport = 7.1.0
        sidekiq 6.0.0 requires activesupport < 7
    TEXT
  end

  it "lists the older demand first, so a Gemfile line comes before a transitive one" do
    error = conflict_for("activesupport" => "< 7", "rails" => "= 7.1.0")
    expect(error.explanation).to eq(<<~TEXT.chomp)
      Could not find compatible versions for activesupport:
        Gemfile requires activesupport < 7
        rails 7.1.0 requires activesupport = 7.1.0
    TEXT
  end

  it "explains a requirement no published version satisfies" do
    error = conflict_for("thor" => ">= 3")
    expect(error.explanation).to eq(<<~TEXT.chomp)
      Could not find a version of thor matching >= 3
        Gemfile requires thor >= 3
    TEXT
  end

  it "explains an unknown package" do
    error = conflict_for("nokogiri" => ">= 1.15")
    expect(error.explanation).to eq(<<~TEXT.chomp)
      Could not find package nokogiri
        Gemfile requires nokogiri >= 1.15
    TEXT
  end

  it "uses the explanation as the exception message" do
    error = conflict_for("thor" => ">= 3")
    expect(error.message).to eq(error.explanation)
  end

  it "reports the first dead end, even after backtracking has exhausted every alternative" do
    error = conflict_for("rails" => "~> 7.1", "sidekiq" => "= 6.0.0")
    expect(error.requirements.first).to eq(["rails 7.2.0", "= 7.2.0"])
  end
end
