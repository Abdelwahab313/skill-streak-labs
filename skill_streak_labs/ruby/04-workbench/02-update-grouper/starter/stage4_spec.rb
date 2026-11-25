# typed: false
# frozen_string_literal: true

require_relative "grouper"

RSpec.describe "Stage 4: Grouper::Planner#plan with security, open PRs and a limit" do
  def update(name, from, to, security: false)
    Grouper::Update.new(dependency: Grouper::Dependency.new(name:, current: from), to:, security:)
  end

  def open_pr(targets, group: nil, security: false)
    Grouper::OpenPr.new(dependency_names: targets.keys, targets:, group:, security:)
  end

  def summary(plans) = plans.map { |p| [p.group, p.updates.map(&:name), p.action] }

  let(:lint) { [{ name: "lint", patterns: ["rubocop*"] }] }

  it "never groups a security update, and lists security plans first" do
    updates = [update("rubocop", "1.60.0", "1.61.0"), update("rubocop-ast", "1.30.0", "1.30.1", security: true), update("rack", "2.2.8", "2.2.9")]
    expect(summary(Grouper::Planner.new(groups: lint).plan(updates)))
      .to eq([[nil, ["rubocop-ast"], :create], ["lint", ["rubocop"], :create], [nil, ["rack"], :create]])
  end

  it "supersedes an open PR for the same dependency with an older target" do
    existing = open_pr({ "rack" => "2.2.8.1" })
    plans = Grouper::Planner.new.plan([update("rack", "2.2.8", "2.2.9")], open_prs: [existing])
    expect(plans.map(&:action)).to eq([:supersede])
    expect(plans.first.replaces).to be(existing)
  end

  it "does nothing when an open PR already targets that version or a newer one" do
    same = open_pr({ "rack" => "2.2.9" })
    newer = open_pr({ "rails" => "7.2.0" })
    plans = Grouper::Planner.new.plan([update("rack", "2.2.8", "2.2.9"), update("rails", "7.1.0", "7.1.4")], open_prs: [same, newer])
    expect(plans.map { |p| [p.action, p.replaces] }).to eq([[:noop, same], [:noop, newer]])
  end

  it "refreshes an open group PR in place" do
    existing = open_pr({ "rubocop" => "1.60.1" }, group: "lint")
    plans = Grouper::Planner.new(groups: lint).plan([update("rubocop", "1.60.0", "1.61.0")], open_prs: [existing])
    expect(plans.map { |p| [p.group, p.action, p.replaces] }).to eq([["lint", :refresh, existing]])
  end

  it "caps new version-update PRs, counting the ones already open" do
    updates = %w[a b c d].map { |name| update(name, "1.0.0", "1.1.0") }
    plans = Grouper::Planner.new(open_pull_requests_limit: 3).plan(updates, open_prs: [open_pr({ "z" => "2.0.0" })])
    expect(summary(plans)).to eq([[nil, ["a"], :create], [nil, ["b"], :create]])
  end

  it "never caps security PRs, and open security PRs don't use up the limit" do
    updates = [update("s1", "1.0.0", "1.0.1", security: true), update("s2", "1.0.0", "1.0.1", security: true),
               update("v1", "1.0.0", "1.1.0"), update("v2", "1.0.0", "1.1.0")]
    plans = Grouper::Planner.new(open_pull_requests_limit: 1).plan(updates, open_prs: [open_pr({ "s0" => "1.0.1" }, security: true)])
    expect(summary(plans).map { |_, names, _| names.first }).to eq(%w[s1 s2 v1])
  end

  it "lets a supersede reuse its slot without taking a new one" do
    existing = open_pr({ "a" => "1.0.5" })
    updates = [update("a", "1.0.0", "1.1.0"), update("b", "1.0.0", "1.1.0")]
    plans = Grouper::Planner.new(open_pull_requests_limit: 1).plan(updates, open_prs: [existing])
    expect(summary(plans)).to eq([[nil, ["a"], :supersede]])
  end
end
