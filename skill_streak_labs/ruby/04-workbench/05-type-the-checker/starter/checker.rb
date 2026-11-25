# typed: strict
# frozen_string_literal: true

require "rubygems"
require "sorbet-runtime"

# Working, untyped. Your job is to add the types without changing what it does.
module TypeTheChecker
  # Stage 2: a T::Struct with const fields
  class Dependency
    attr_reader :name, :version, :requirements

    def initialize(name:, version:, requirements: [])
      @name = name
      @version = version
      @requirements = requirements
    end
  end

  # Stage 1: sigs
  class Registry
    # data: name => { source_url: String or nil, versions: { version string => released_at Time or nil } }
    def initialize(data)
      @data = data
    end

    def versions(name)
      package(name).fetch(:versions, {}).keys.map { |s| Gem::Version.new(s) }.sort
    end

    def released_at(name, version)
      (package(name)[:versions] || {})[version.to_s]
    end

    def source_url(name)
      package(name)[:source_url]
    end

    private

    def package(name) = @data.fetch(name, {})
  end

  # Stage 2: abstract base
  class BaseChecker
    attr_reader :dependency, :registry

    def initialize(dependency:, registry:)
      @dependency = dependency
      @registry = registry
    end

    def latest_version
      raise NotImplementedError
    end

    def latest_resolvable_version
      raise NotImplementedError
    end

    def can_update?
      latest = latest_resolvable_version
      !latest.nil? && latest > dependency.version
    end
  end

  # Stage 3: sigs
  class UpdateChecker < BaseChecker
    DAY = 86_400

    def initialize(dependency:, registry:, ignored_versions: [], cooldown_days: nil, now: Time.now)
      super(dependency: dependency, registry: registry)
      @ignored = ignored_versions.map { |r| Gem::Requirement.new(r) }
      @cooldown_days = cooldown_days
      @now = now
    end

    def latest_version = candidates.max

    def latest_resolvable_version
      requirement = Gem::Requirement.new(*dependency.requirements)
      candidates.select { |v| requirement.satisfied_by?(v) }.max
    end

    def updated_requirements
      latest = latest_version
      return dependency.requirements if latest.nil?

      dependency.requirements.map { |r| r.start_with?("= ") ? "= #{latest}" : r }
    end

    def up_to_date?
      latest = latest_version
      latest.nil? || latest <= dependency.version
    end

    def ignored?(version) = @ignored.any? { |req| req.satisfied_by?(version) }

    def source_url = registry.source_url(dependency.name)

    private

    def candidates
      registry.versions(dependency.name).reject { |v| v.prerelease? || ignored?(v) || cooling_down?(v) }
    end

    def cooling_down?(version)
      return false if @cooldown_days.nil?

      released = registry.released_at(dependency.name, version)
      return false if released.nil?

      released > @now - (@cooldown_days * DAY)
    end
  end
end
