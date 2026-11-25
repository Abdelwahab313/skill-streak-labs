# typed: false
# frozen_string_literal: true

require_relative "versioning"

RSpec.describe "Stage 2: Versioning::Requirement (Bundler syntax)" do
  def v(string) = Versioning::Version.new(string)
  def req(string) = Versioning::Requirement.new(string)

  def allows(requirement, *versions) = versions.map { |s| req(requirement).satisfied_by?(v(s)) }

  it "reads a bare version as '='" do
    expect(allows("1.2", "1.2.0", "1.2.1")).to eq([true, false])
  end

  it "supports the comparison operators" do
    expect(allows("= 1.2", "1.2", "1.3")).to eq([true, false])
    expect(allows("!= 1.2", "1.2", "1.3")).to eq([false, true])
    expect(allows("> 1.2", "1.2", "1.2.1")).to eq([false, true])
    expect(allows(">= 1.2", "1.1.9", "1.2")).to eq([false, true])
    expect(allows("< 1.2", "1.1.9", "1.2")).to eq([true, false])
    expect(allows("<= 1.2", "1.2.0", "1.2.1")).to eq([true, false])
  end

  it "reads '~> 2.3' as >= 2.3 and < 3.0" do
    expect(allows("~> 2.3", "2.3", "2.9.9", "3.0", "2.2.9")).to eq([true, true, false, false])
  end

  it "reads '~> 2.3.1' as >= 2.3.1 and < 2.4" do
    expect(allows("~> 2.3.1", "2.3.1", "2.3.9", "2.4.0", "2.3.0")).to eq([true, true, false, false])
  end

  it "reads '~> 2' as >= 2 and < 3, and keeps pre-releases of the next major out" do
    expect(allows("~> 2", "2.0", "2.99", "3.0")).to eq([true, true, false])
    expect(allows("~> 2.3", "3.0.0.rc1")).to eq([false])
  end

  it "joins comma-separated constraints with AND" do
    expect(allows(">= 1.0, < 2", "0.9", "1.0", "1.9.9", "2.0")).to eq([false, true, true, false])
  end

  it "tolerates missing or extra spaces after the operator" do
    expect(allows(">=1.0", "1.0")).to eq([true])
    expect(allows(">=   1.0,<2", "1.5")).to eq([true])
  end

  it "does not filter pre-releases itself (that is the update checker's job)" do
    expect(allows(">= 1.0", "1.1.0.rc1")).to eq([true])
  end

  it "prints a normalised form" do
    expect(req(">=1.0,<2").to_s).to eq(">= 1.0, < 2")
  end

  it "rejects malformed requirements" do
    ["", "=> 1.0", "~> abc", ">= 1.0,", ">> 1"].each do |bad|
      expect { req(bad) }.to raise_error(ArgumentError), "expected #{bad.inspect} to be rejected"
    end
  end
end
