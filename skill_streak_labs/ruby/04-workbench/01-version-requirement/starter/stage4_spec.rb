# typed: false
# frozen_string_literal: true

require_relative "versioning"

RSpec.describe "Stage 4: Versioning::UpdateChecker" do
  def v(string) = Versioning::Version.new(string)
  def req(string) = Versioning::Requirement.new(string)

  let(:available) { %w[1.1.0 1.2.0 1.2.5 1.3.0 2.0.0 2.1.0 3.0.0.beta1].map { |s| v(s) } }

  def checker(current: "1.2.0", requirement: "~> 1.2", peers: [], ignored: [])
    Versioning::UpdateChecker.new(
      current: v(current),
      requirement: req(requirement),
      available: available,
      peer_requirements: peers.map { |p| req(p) },
      ignored: ignored
    )
  end

  it "latest_version is the highest release, skipping pre-releases" do
    expect(checker.latest_version).to eq(v("2.1.0"))
  end

  it "allows pre-releases when the current version is one" do
    expect(checker(current: "3.0.0.alpha1").latest_version).to eq(v("3.0.0.beta1"))
  end

  it "latest_resolvable_version must satisfy every peer, but may leave its own requirement" do
    expect(checker(peers: ["< 2.1"]).latest_resolvable_version).to eq(v("2.0.0"))
    expect(checker(peers: [">= 1.0", "< 2"]).latest_resolvable_version).to eq(v("1.3.0"))
  end

  it "latest_resolvable_version_with_no_unlock also stays inside its own requirement" do
    expect(checker.latest_resolvable_version_with_no_unlock).to eq(v("1.3.0"))
    expect(checker(peers: ["< 1.3"]).latest_resolvable_version_with_no_unlock).to eq(v("1.2.5"))
  end

  it "skips ignored version ranges" do
    expect(checker(ignored: [{ versions: [">= 2.1"] }]).latest_version).to eq(v("2.0.0"))
  end

  it "skips ignored update types, measured from the current version" do
    expect(checker(ignored: [{ update_types: [:major] }]).latest_version).to eq(v("1.3.0"))
    expect(checker(ignored: [{ update_types: %i[minor major] }]).latest_version).to eq(v("1.2.5"))
  end

  it "returns nil when nothing is left" do
    expect(checker(peers: ["< 1.0"]).latest_resolvable_version).to be_nil
    expect(checker(peers: ["< 1.0"]).latest_resolvable_version_with_no_unlock).to be_nil
  end

  it "lowest_security_fix_version is the lowest newer version outside every vulnerable range" do
    expect(checker.lowest_security_fix_version(vulnerable: ["< 1.2.5"])).to eq(v("1.2.5"))
    expect(checker.lowest_security_fix_version(vulnerable: ["< 1.3.0"])).to eq(v("1.3.0"))
    expect(checker.lowest_security_fix_version(vulnerable: ["< 1.2.5", ">= 1.3.0, < 2.1"])).to eq(v("1.2.5"))
  end

  it "ignore rules do not block a security fix, but peers still do" do
    ignoring = checker(ignored: [{ update_types: %i[minor major] }])
    expect(ignoring.lowest_security_fix_version(vulnerable: ["< 2.0"])).to eq(v("2.0.0"))
    expect(checker(peers: ["< 2.1"]).lowest_security_fix_version(vulnerable: ["< 2.1"])).to be_nil
  end

  it "rejects a String where the sig wants a Version" do
    expect do
      Versioning::UpdateChecker.new(current: "1.2.0", requirement: req("~> 1.2"), available: available)
    end.to raise_error(TypeError)
  end
end
