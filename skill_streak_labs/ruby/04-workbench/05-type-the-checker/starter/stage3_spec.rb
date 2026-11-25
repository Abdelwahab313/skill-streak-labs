# typed: false
# frozen_string_literal: true

require_relative "checker"
require_relative "testkit"

RSpec.describe "Stage 3: sigs on the checker" do
  let(:registry) { TypeTheChecker::Registry.new(TypeTheChecker::Testkit::REGISTRY_DATA) }
  let(:dependency) { TypeTheChecker::Dependency.new(name: "rails", version: v("7.1.0"), requirements: ["~> 7.0"]) }
  let(:checker) { TypeTheChecker::UpdateChecker.new(dependency: dependency, registry: registry) }
  let(:source) { File.read(File.join(__dir__, "checker.rb")) }

  def v(string) = Gem::Version.new(string)

  it "has a sig on every public instance method of UpdateChecker and BaseChecker" do
    [TypeTheChecker::UpdateChecker, TypeTheChecker::BaseChecker].each do |klass|
      klass.public_instance_methods(false).each do |name|
        expect(T::Utils.signature_for_method(klass.instance_method(name))).not_to be_nil, "no sig on #{klass}##{name}"
      end
    end
  end

  it "types the keyword arguments of the constructor" do
    expect { TypeTheChecker::UpdateChecker.new(dependency: "rails", registry: registry) }.to raise_error(TypeError)
    expect { TypeTheChecker::UpdateChecker.new(dependency: dependency, registry: registry, ignored_versions: "~> 7") }
      .to raise_error(TypeError)
    expect { TypeTheChecker::UpdateChecker.new(dependency: dependency, registry: registry, cooldown_days: "3") }
      .to raise_error(TypeError)
    expect { TypeTheChecker::UpdateChecker.new(dependency: dependency, registry: registry, now: "today") }
      .to raise_error(TypeError)
  end

  it "accepts both strings and Gem::Requirement objects as ignored versions" do
    mixed = TypeTheChecker::UpdateChecker.new(
      dependency: dependency, registry: registry, ignored_versions: ["~> 7.2", Gem::Requirement.new(">= 8")]
    )
    expect(mixed.ignored?(v("7.2.0"))).to be(true)
    expect(mixed.ignored?(v("7.1.3"))).to be(false)
  end

  it "returns nil, not an error, where the return type is nilable" do
    empty = TypeTheChecker::UpdateChecker.new(dependency: dependency, registry: TypeTheChecker::Registry.new({}))
    expect(empty.latest_version).to be_nil
    expect(empty.latest_resolvable_version).to be_nil
  end

  it "rejects a version string where a Gem::Version is declared" do
    expect { checker.ignored?("7.2.0") }.to raise_error(TypeError)
  end

  it "declares the predicates as T::Boolean" do
    %i[up_to_date? ignored?].each do |name|
      sig = T::Utils.signature_for_method(checker.method(name))
      expect(sig.return_type.to_s).to eq("T::Boolean"), "#{name} should return T::Boolean"
    end
    sig = T::Utils.signature_for_method(checker.method(:can_update?))
    expect(sig.return_type.to_s).to eq("T::Boolean")
  end

  it "propagates the return-type check through source_url" do
    broken = TypeTheChecker::Dependency.new(name: "broken", version: v("1.0.0"))
    expect { TypeTheChecker::UpdateChecker.new(dependency: broken, registry: registry).source_url }
      .to raise_error(TypeError)
    expect(checker.source_url).to eq("https://github.com/rails/rails")
  end

  it "uses the constructs the brief asks for" do
    constructs = ["T.let(", "T.cast(", "T.nilable(", "T::Array[", "T::Hash[", "T.any(", "T::Boolean",
                  "abstract!", "abstract.", "override."]
    constructs.each do |construct|
      expect(source).to include(construct), "checker.rb does not use #{construct}"
    end
  end
end
