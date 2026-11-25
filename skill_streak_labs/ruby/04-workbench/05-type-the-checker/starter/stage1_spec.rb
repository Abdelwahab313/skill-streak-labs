# typed: false
# frozen_string_literal: true

require_relative "checker"
require_relative "testkit"

RSpec.describe "Stage 1: sigs on Registry" do
  let(:registry) { TypeTheChecker::Registry.new(TypeTheChecker::Testkit::REGISTRY_DATA) }

  def v(string) = Gem::Version.new(string)

  it "has a sig on every public instance method" do
    TypeTheChecker::Registry.public_instance_methods(false).each do |name|
      expect(T::Utils.signature_for_method(registry.method(name))).not_to be_nil, "no sig on Registry##{name}"
    end
  end

  it "rejects a non-hash data argument" do
    expect { TypeTheChecker::Registry.new("not a hash") }.to raise_error(TypeError)
  end

  it "rejects a non-string package name" do
    expect { registry.versions(:rails) }.to raise_error(TypeError)
  end

  it "rejects a version string where a Gem::Version is declared" do
    expect { registry.released_at("rails", "7.1.0") }.to raise_error(TypeError)
    expect(registry.released_at("rails", v("7.1.0"))).to eq(TypeTheChecker::Testkit.days_ago(200))
  end

  it "allows nil where the return type is nilable" do
    expect(registry.released_at("rails", v("9.9.9"))).to be_nil
    expect(registry.source_url("thor")).to be_nil
  end

  it "enforces the return type on data it did not produce" do
    expect(registry.source_url("rails")).to eq("https://github.com/rails/rails")
    expect { registry.source_url("broken") }.to raise_error(TypeError)
  end
end
