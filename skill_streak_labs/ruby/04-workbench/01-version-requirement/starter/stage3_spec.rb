# typed: false
# frozen_string_literal: true

require_relative "versioning"

RSpec.describe "Stage 3: Versioning::NpmRequirement" do
  def v(string) = Versioning::Version.new(string)

  def allows(range, *versions)
    requirement = Versioning::NpmRequirement.parse(range)
    versions.map { |s| requirement.satisfied_by?(v(s)) }
  end

  it "caret allows changes that keep the left-most non-zero part" do
    expect(allows("^1.2.3", "1.2.3", "1.9.0", "2.0.0", "1.2.2")).to eq([true, true, false, false])
    expect(allows("^0.2.3", "0.2.9", "0.3.0")).to eq([true, false])
    expect(allows("^0.0.3", "0.0.3", "0.0.4")).to eq([true, false])
  end

  it "caret with partial versions" do
    expect(allows("^1.2", "1.2.0", "1.99.0", "2.0.0")).to eq([true, true, false])
    expect(allows("^0.x", "0.9.9", "1.0.0")).to eq([true, false])
    expect(allows("^0.0", "0.0.9", "0.1.0")).to eq([true, false])
  end

  it "tilde allows patch changes, or minor changes when only the major is given" do
    expect(allows("~1.2.3", "1.2.9", "1.3.0", "1.2.2")).to eq([true, false, false])
    expect(allows("~1", "1.9.0", "2.0.0")).to eq([true, false])
  end

  it "x-ranges, wildcards and bare partial versions" do
    expect(allows("1.x", "1.0.0", "1.99.0", "2.0.0")).to eq([true, true, false])
    expect(allows("1.2.*", "1.2.7", "1.3.0")).to eq([true, false])
    expect(allows("1.2", "1.2.7", "1.3.0")).to eq([true, false])
    expect(allows("*", "0.0.1", "99.0.0")).to eq([true, true])
    expect(allows("", "3.1.4")).to eq([true])
  end

  it "a full bare version is an exact match" do
    expect(allows("1.2.3", "1.2.3", "1.2.4")).to eq([true, false])
  end

  it "hyphen ranges: a full upper bound is inclusive, a partial one covers the whole range" do
    expect(allows("1.2.3 - 2.3", "1.2.3", "2.3.9", "2.4.0", "1.2.2")).to eq([true, true, false, false])
    expect(allows("1.2.3 - 2.3.4", "2.3.4", "2.3.5")).to eq([true, false])
  end

  it "space means AND, with or without a space after the operator" do
    expect(allows(">=1.2.7 <1.3.0", "1.2.7", "1.2.99", "1.3.0")).to eq([true, true, false])
    expect(allows(">= 1.2.7 < 1.3.0", "1.2.8")).to eq([true])
  end

  it "'||' means OR" do
    expect(allows("1.2.7 || >=1.2.9 <2.0.0", "1.2.7", "1.2.8", "1.4.6", "2.0.0")).to eq([true, false, true, false])
  end

  it "pre-releases match only a comparator on the same major.minor.patch that has a pre-release" do
    expect(allows(">1.2.3-alpha.3", "1.2.3-alpha.7", "3.4.5-alpha.9", "3.4.5")).to eq([true, false, true])
    expect(allows("^1.2.3", "2.0.0-rc.1", "1.5.0-beta.1")).to eq([false, false])
    expect(allows("*", "1.0.0-beta.1")).to eq([false])
  end

  it "rejects ranges it cannot read" do
    ["^abc", ">>1", "1.2.3.4.x"].each do |bad|
      expect { Versioning::NpmRequirement.parse(bad) }.to raise_error(ArgumentError), "expected #{bad.inspect} to be rejected"
    end
  end
end
