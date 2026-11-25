# typed: strict
# frozen_string_literal: true

require "rubygems"

# Provided. Don't change this file.
module Grouper
  DAY = 86_400

  Dependency = Data.define(:name, :type, :current) do
    def initialize(name:, current:, type: :production)
      super(name:, type:, current: Gem::Version.new(current))
    end
  end

  Candidate = Data.define(:version, :released_at) do
    def initialize(version:, released_at:)
      super(version: Gem::Version.new(version), released_at:)
    end
  end

  Update = Data.define(:dependency, :to, :security) do
    def initialize(dependency:, to:, security: false)
      super(dependency:, to: Gem::Version.new(to), security:)
    end

    def name = dependency.name
  end

  PullRequestPlan = Data.define(:group, :updates, :action, :replaces) do
    def initialize(group:, updates:, action: :create, replaces: nil)
      super
    end
  end

  OpenPr = Data.define(:dependency_names, :targets, :group, :security) do
    def initialize(dependency_names:, targets:, group: nil, security: false)
      super(dependency_names:, targets: targets.transform_values { |v| Gem::Version.new(v) }, group:, security:)
    end
  end
end
