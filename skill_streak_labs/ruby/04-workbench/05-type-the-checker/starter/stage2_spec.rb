# typed: false
# frozen_string_literal: true

require_relative "checker"
require_relative "testkit"

RSpec.describe "Stage 2: T::Struct and the abstract base" do
  let(:registry) { TypeTheChecker::Registry.new(TypeTheChecker::Testkit::REGISTRY_DATA) }
  let(:dependency) { TypeTheChecker::Dependency.new(name: "rails", version: v("7.1.0")) }

  def v(string) = Gem::Version.new(string)

  it "makes Dependency a T::Struct" do
    expect(TypeTheChecker::Dependency.ancestors).to include(T::Struct)
  end

  it "defaults requirements to an empty array" do
    expect(dependency.requirements).to eq([])
    expect(dependency.name).to eq("rails")
  end

  it "requires every field without a default" do
    expect { TypeTheChecker::Dependency.new(version: v("7.1.0")) }.to raise_error(ArgumentError)
  end

  it "checks field types on construction" do
    expect { TypeTheChecker::Dependency.new(name: "rails", version: "7.1.0") }.to raise_error(TypeError)
    expect { TypeTheChecker::Dependency.new(name: "rails", version: v("7.1.0"), requirements: "~> 7") }
      .to raise_error(TypeError)
  end

  it "has const fields, so there are no setters" do
    expect(dependency).not_to respond_to(:name=)
    expect(dependency).not_to respond_to(:version=)
  end

  it "cannot instantiate the abstract base" do
    expect { TypeTheChecker::BaseChecker.new(dependency: dependency, registry: registry) }
      .to raise_error(RuntimeError, /abstract/)
  end

  it "declares latest_version and latest_resolvable_version abstract" do
    %i[latest_version latest_resolvable_version].each do |name|
      sig = T::Utils.signature_for_method(TypeTheChecker::BaseChecker.instance_method(name))
      expect(sig&.mode).to eq("abstract"), "BaseChecker##{name} is not declared abstract"
    end
  end

  it "makes a subclass that forgets an abstract method fail when it is called" do
    partial = Class.new(TypeTheChecker::BaseChecker)
    expect { partial.new(dependency: dependency, registry: registry).latest_version }
      .to raise_error(NotImplementedError)
  end

  it "types the base constructor" do
    expect { TypeTheChecker::UpdateChecker.new(dependency: dependency, registry: "rubygems") }
      .to raise_error(TypeError)
  end
end
