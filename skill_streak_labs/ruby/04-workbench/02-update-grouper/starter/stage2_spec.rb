# typed: false
# frozen_string_literal: true

require_relative "grouper"

RSpec.describe "Stage 2: Grouper::Planner#plan with groups" do
  def update(name, from, to, type: :production)
    Grouper::Update.new(dependency: Grouper::Dependency.new(name:, current: from, type:), to:)
  end

  def summary(plans) = plans.map { |p| [p.group, p.updates.map(&:name)] }

  let(:updates) do
    [
      update("rubocop-rails", "2.20.0", "2.21.0", type: :development),
      update("rails", "7.1.0", "7.1.4"),
      update("rubocop", "1.60.0", "1.61.0", type: :development),
      update("rack", "2.2.8", "3.0.0"),
      update("aws-sdk-s3", "1.140.0", "1.141.0")
    ]
  end

  it "without groups, opens one plan per update, sorted by name" do
    plans = Grouper::Planner.new.plan(updates)
    expect(summary(plans)).to eq([[nil, ["aws-sdk-s3"]], [nil, ["rack"]], [nil, ["rails"]], [nil, ["rubocop"]], [nil, ["rubocop-rails"]]])
    expect(plans.map(&:action).uniq).to eq([:create])
  end

  it "collects the updates a group's patterns match, sorted by name" do
    plans = Grouper::Planner.new(groups: [{ name: "lint", patterns: ["rubocop*"] }]).plan(updates)
    expect(summary(plans).first).to eq(["lint", %w[rubocop rubocop-rails]])
  end

  it "honours exclude_patterns" do
    groups = [{ name: "lint", patterns: ["rubocop*"], exclude_patterns: ["rubocop-rails"] }]
    expect(summary(Grouper::Planner.new(groups:).plan(updates))).to include(["lint", ["rubocop"]], [nil, ["rubocop-rails"]])
  end

  it "only groups the listed update types; the rest go alone" do
    groups = [{ name: "safe", patterns: ["*"], update_types: %i[minor patch] }]
    expect(summary(Grouper::Planner.new(groups:).plan(updates)))
      .to eq([["safe", %w[aws-sdk-s3 rails rubocop rubocop-rails]], [nil, ["rack"]]])
  end

  it "filters by dependency type" do
    groups = [{ name: "dev", dependency_type: :development }]
    expect(summary(Grouper::Planner.new(groups:).plan(updates)).first).to eq(["dev", %w[rubocop rubocop-rails]])
  end

  it "gives each update to the first group in config order that matches it" do
    groups = [{ name: "rails-stack", patterns: ["rails", "rubocop-rails"] }, { name: "lint", patterns: ["rubocop*"] }]
    expect(summary(Grouper::Planner.new(groups:).plan(updates)).first(2))
      .to eq([["rails-stack", %w[rails rubocop-rails]], ["lint", ["rubocop"]]])
  end

  it "lists groups in config order, skips empty groups, then ungrouped updates by name" do
    groups = [{ name: "aws", patterns: ["aws-*"] }, { name: "empty", patterns: ["nothing*"] }, { name: "lint", patterns: ["rubocop*"] }]
    expect(summary(Grouper::Planner.new(groups:).plan(updates)))
      .to eq([["aws", ["aws-sdk-s3"]], ["lint", %w[rubocop rubocop-rails]], [nil, ["rack"]], [nil, ["rails"]]])
  end
end
