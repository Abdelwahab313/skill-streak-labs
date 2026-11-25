# typed: false
# frozen_string_literal: true

require_relative "grouper"

RSpec.describe "Stage 1: Grouper::UpdateType" do
  def type(from, to) = Grouper::UpdateType.for(Gem::Version.new(from), Gem::Version.new(to))

  it "classifies major, minor and patch" do
    expect(type("1.2.3", "2.0.0")).to eq(:major)
    expect(type("1.2.3", "1.3.0")).to eq(:minor)
    expect(type("1.2.3", "1.2.4")).to eq(:patch)
  end

  it "pads missing segments with zero" do
    expect(type("1.2", "1.2.1")).to eq(:patch)
    expect(type("1", "1.1")).to eq(:minor)
  end

  it "treats a fourth segment as a patch" do
    expect(type("1.2.3", "1.2.3.1")).to eq(:patch)
  end

  it "treats 0.x to 1.0 as major" do
    expect(type("0.9.9", "1.0.0")).to eq(:major)
  end

  it "classifies a pre-release target by its release part" do
    expect(type("1.2.3", "2.0.0.rc1")).to eq(:major)
  end

  it "rejects a target that is not newer" do
    expect { type("1.2.3", "1.2.3") }.to raise_error(ArgumentError)
    expect { type("1.2.3", "1.2.2") }.to raise_error(ArgumentError)
  end
end
