# typed: strict
# frozen_string_literal: true

require "rubygems"

module ToyResolver
  class CircularDependency < StandardError
    attr_reader :path

    def initialize(path)
      @path = path
      super("circular dependency: #{path.join(' -> ')}")
    end
  end

  # Stage 3 fills this in: #package, #requirements, #explanation (also the message).
  class VersionConflict < StandardError
  end

  # Stage 1
  class Graph
    def initialize(index, chosen)
      @index = index
      @chosen = chosen
    end

    def dependencies_of(name)
      raise NotImplementedError, "stage 1: Graph#dependencies_of"
    end

    def topological_order
      raise NotImplementedError, "stage 1: Graph#topological_order"
    end

    def cycles
      raise NotImplementedError, "stage 1: Graph#cycles"
    end
  end

  # Stages 2-4
  class Resolver
    def initialize(index)
      @index = index
    end

    # Stage 2; locked: and unlock: are stage 4
    def resolve(roots, locked: {}, unlock: [])
      raise NotImplementedError, "stage 2: Resolver#resolve"
    end

    # Stage 4
    def minimal_unlock(roots, locked:, target:)
      raise NotImplementedError, "stage 4: Resolver#minimal_unlock"
    end

    # Stage 4
    def self.diff(locked, resolved)
      raise NotImplementedError, "stage 4: Resolver.diff"
    end
  end
end
