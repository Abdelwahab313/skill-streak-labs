# typed: false
# frozen_string_literal: true

require_relative "grouper"

RSpec.describe "Stage 3: Grouper::Planner#select_target with cooldown" do
  let(:now) { Time.utc(2026, 11, 5, 12) }

  def days_ago(days) = now - (days * Grouper::DAY)
  def dep(name = "rails", current = "7.1.0") = Grouper::Dependency.new(name:, current:)
  def cand(version, age_days) = Grouper::Candidate.new(version:, released_at: days_ago(age_days))
  def planner(cooldown = nil) = Grouper::Planner.new(cooldown:, now: -> { now })

  let(:candidates) { [cand("7.0.8", 300), cand("7.1.0", 200), cand("7.1.3", 30), cand("7.1.4", 2), cand("7.2.0.beta1", 1)] }

  it "without cooldown, picks the highest newer release and skips pre-releases" do
    expect(planner.select_target(dep, candidates)).to eq(Gem::Version.new("7.1.4"))
    expect(planner.select_target(dep("rails", "7.1.4"), candidates)).to be_nil
  end

  it "skips versions inside the cooldown and falls back to the highest one outside it" do
    expect(planner({ default_days: 7 }).select_target(dep, candidates)).to eq(Gem::Version.new("7.1.3"))
  end

  it "allows a version released exactly at the end of the cooldown" do
    expect(planner({ default_days: 2 }).select_target(dep, candidates)).to eq(Gem::Version.new("7.1.4"))
  end

  it "uses the per-semver-level days, falling back to default_days" do
    list = [cand("7.1.1", 0), cand("7.2.0", 5), cand("8.0.0", 10)]
    cooldown = { default_days: 3, semver_major_days: 30, semver_patch_days: 0 }
    expect(planner(cooldown).select_target(dep, list)).to eq(Gem::Version.new("7.2.0"))
    expect(planner(cooldown).select_target(dep, [cand("7.1.1", 0), cand("8.0.0", 10)])).to eq(Gem::Version.new("7.1.1"))
  end

  it "applies only to dependencies in include and not in exclude" do
    cooldown = { default_days: 7, include: ["rails*"], exclude: ["rails-html-sanitizer"] }
    expect(planner(cooldown).select_target(dep("rails"), candidates)).to eq(Gem::Version.new("7.1.3"))
    expect(planner(cooldown).select_target(dep("rack", "7.1.0"), candidates)).to eq(Gem::Version.new("7.1.4"))
    expect(planner(cooldown).select_target(dep("rails-html-sanitizer", "7.1.0"), candidates)).to eq(Gem::Version.new("7.1.4"))
  end

  it "returns nil when every newer version is still cooling down" do
    expect(planner({ default_days: 60 }).select_target(dep, candidates)).to be_nil
  end

  it "lets a security update skip the cooldown" do
    expect(planner({ default_days: 60 }).select_target(dep, candidates, security: true)).to eq(Gem::Version.new("7.1.4"))
  end
end
