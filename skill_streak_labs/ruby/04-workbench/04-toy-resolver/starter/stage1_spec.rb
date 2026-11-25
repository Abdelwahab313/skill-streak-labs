# typed: false
# frozen_string_literal: true

require_relative "resolver"
require_relative "testkit"

RSpec.describe "Stage 1: ToyResolver::Graph" do
  include ToyResolver::Testkit

  let(:index) { ToyResolver::Testkit::INDEX }
  let(:rails_set) { ToyResolver::Testkit::RAILS_7_0_LOCK }

  def graph(chosen) = ToyResolver::Graph.new(index, chosen)

  it "lists a package's dependencies sorted by name" do
    expect(graph(rails_set).dependencies_of("railties")).to eq(%w[activesupport thor])
    expect(graph(rails_set).dependencies_of("tzinfo")).to eq([])
  end

  it "orders dependencies before dependents, ties broken by name" do
    expect(graph(rails_set).topological_order).to eq(%w[thor tzinfo activesupport railties rails])
  end

  it "never places a package before one of its dependencies" do
    chosen = ToyResolver::Testkit.versions(
      "sidekiq" => "7.0.0", "redis" => "5.0.0", "activesupport" => "7.1.0", "tzinfo" => "2.1.0"
    )
    order = graph(chosen).topological_order
    chosen.each_key do |name|
      graph(chosen).dependencies_of(name).each { |dep| expect(order.index(dep)).to be < order.index(name) }
    end
  end

  it "rejects a chosen set that is missing a dependency" do
    chosen = ToyResolver::Testkit.versions("rails" => "7.0.0", "railties" => "7.0.0")
    expect { graph(chosen) }.to raise_error(KeyError, /activesupport/)
  end

  it "reports no cycles for a tree" do
    expect(graph(rails_set).cycles).to eq([])
  end

  it "finds the cycle path and refuses to order it" do
    chosen = ToyResolver::Testkit.versions("cyclic-a" => "1.0.0", "cyclic-b" => "1.0.0")
    expect(graph(chosen).cycles).to eq([%w[cyclic-a cyclic-b cyclic-a]])
    expect { graph(chosen).topological_order }.to raise_error(ToyResolver::CircularDependency) do |error|
      expect(error.path).to eq(%w[cyclic-a cyclic-b cyclic-a])
    end
  end
end
