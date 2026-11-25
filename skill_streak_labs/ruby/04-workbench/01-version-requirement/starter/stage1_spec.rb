# typed: false
# frozen_string_literal: true

require_relative "versioning"

RSpec.describe "Stage 1: Versioning::Version" do
  def v(string) = Versioning::Version.new(string)

  it "splits numeric segments into integers" do
    expect(v("1.2.10").segments).to eq([1, 2, 10])
  end

  it "compares segments as numbers, not strings" do
    expect(v("1.2.10")).to be > v("1.2.9")
    expect(v("1.10.0")).to be > v("1.9.9")
  end

  it "treats missing trailing segments as zero" do
    expect(v("1.0")).to eq(v("1.0.0"))
    expect(v("1")).to eq(v("1.0.0"))
    expect(v("1.0.1")).to be > v("1")
  end

  it "splits pre-release tags, with '.' or '-' as the separator" do
    expect(v("1.0.0.rc1").segments).to eq([1, 0, 0, "rc", 1])
    expect(v("1.0.0-beta.2").segments).to eq([1, 0, 0, "beta", 2])
  end

  it "sorts a pre-release below its release and above the previous release" do
    expect(v("1.0.0.rc1")).to be < v("1.0.0")
    expect(v("1.0.0.rc1")).to be > v("0.9.9")
    expect(v("1.0.0-beta.2")).to be < v("1.0.0.rc1")
    expect(v("1.0.0.rc1")).to be < v("1.0.0.rc2")
  end

  it "reports pre-release status" do
    expect(v("1.0.0.rc1")).to be_prerelease
    expect(v("1.0.0")).not_to be_prerelease
  end

  it "exposes the release part and major, minor, patch" do
    expect(v("1.0.0-beta.2").release).to eq(v("1.0.0"))
    expect(v("2").minor).to eq(0)
    expect([v("3.4.5.rc1").major, v("3.4.5.rc1").minor, v("3.4.5.rc1").patch]).to eq([3, 4, 5])
  end

  it "keeps the original string" do
    expect(v("1.0.0-beta.2").to_s).to eq("1.0.0-beta.2")
  end

  it "sorts a mixed list" do
    sorted = %w[1.10.0 1.2.0 1.2.0.rc1 1.9.9 1.2].map { |s| v(s) }.sort.map(&:to_s)
    expect(sorted.first(2)).to eq(%w[1.2.0.rc1 1.2.0]).or eq(%w[1.2.0.rc1 1.2])
    expect(sorted.last(2)).to eq(%w[1.9.9 1.10.0])
  end

  it "rejects strings that are not versions" do
    ["", "abc", "1..2", "1.2.", "v1.2", "1.2.3+build", " 1.2"].each do |bad|
      expect { v(bad) }.to raise_error(ArgumentError), "expected #{bad.inspect} to be rejected"
    end
  end

  it "rejects nil through the Sorbet sig, before your code runs" do
    expect { Versioning::Version.new(nil) }.to raise_error(TypeError)
  end

  it "is not comparable with other types" do
    expect(v("1.0") <=> "1.0").to be_nil
    expect(v("1.0") == "1.0").to be(false)
  end
end
