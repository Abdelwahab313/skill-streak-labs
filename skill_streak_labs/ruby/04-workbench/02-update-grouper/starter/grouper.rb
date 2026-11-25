# typed: strict
# frozen_string_literal: true

require_relative "testkit"

module Grouper
  # Stage 1
  module UpdateType
    def self.for(from, to)
      raise NotImplementedError, "stage 1: UpdateType.for"
    end
  end

  class Planner
    def initialize(groups: [], cooldown: nil, open_pull_requests_limit: nil, now: -> { Time.now })
      @groups = groups
      @cooldown = cooldown
      @limit = open_pull_requests_limit
      @now = now
    end

    # Stage 2, extended in stage 4
    def plan(updates, open_prs: [])
      raise NotImplementedError, "stage 2: Planner#plan"
    end

    # Stage 3
    def select_target(dependency, candidates, security: false)
      raise NotImplementedError, "stage 3: Planner#select_target"
    end
  end
end
