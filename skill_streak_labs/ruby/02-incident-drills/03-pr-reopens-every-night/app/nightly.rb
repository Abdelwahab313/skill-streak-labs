# frozen_string_literal: true

require "digest"

# A cut-down nightly "version update" job: fetch the registry's view of the
# lockfile's gems, rewrite the lockfile with the one bumped dependency, then
# decide what to do about the pull request that may already be open for it.
module Nightly
  Dependency = Data.define(:name, :version)
  PullRequest = Data.define(:number, :dependency_name, :from, :to, :content_sha)
  Result = Data.define(:decision, :lockfile, :pull_request, :log)

  # Parses and writes the `specs:` block of a Gemfile.lock-like file. Only flat
  # `    name (version)` lines; sub-dependencies are out of scope here.
  class Lockfile
    SPEC_LINE = /\A {4}(?<name>\S+) \((?<version>[^)]+)\)\z/

    attr_reader :header, :footer, :specs

    def initialize(text)
      lines = text.lines(chomp: true)
      start = lines.index("  specs:")
      raise ArgumentError, "no specs: block" unless start

      finish = lines[(start + 1)..].index { |l| !l.start_with?("    ") } || (lines.size - start - 1)
      @header = lines[0..start]
      spec_lines = lines[(start + 1)..(start + finish)]
      @footer = lines[(start + finish + 1)..] || []
      @specs = spec_lines.to_h do |line|
        m = SPEC_LINE.match(line) or raise ArgumentError, "bad spec line: #{line.inspect}"
        [m[:name], m[:version]]
      end
    end

    def version_of(name) = specs.fetch(name)

    def self.render(header:, specs:, footer:)
      body = specs.map { |name, version| "    #{name} (#{version})" }
      (header + body + footer).join("\n") + "\n"
    end
  end

  # The registry fake stands in for two different endpoints of a real package
  # index: the full specs feed, fetched concurrently (so it arrives in whatever
  # order the requests complete), and the versions index, which returns a
  # display version.
  class Registry
    def initialize(specs:, latest:)
      @specs = specs
      @latest = latest
    end

    # Concurrent fetches complete in arbitrary order; `rng` decides tonight's.
    def fetch_specs(names, rng:)
      names.shuffle(random: rng).map { |n| [n, @specs.fetch(n)] }
    end

    # Display version from the versions index: trailing ".0" segments stripped.
    def latest_display_version(name) = @latest.fetch(name)
  end

  class LockfileUpdater
    def initialize(registry:, rng:)
      @registry = registry
      @rng = rng
    end

    def update(lockfile_text, dependency_name)
      lockfile = Lockfile.new(lockfile_text)
      fetched = @registry.fetch_specs(lockfile.specs.keys, rng: @rng).to_h
      updated = fetched.merge(dependency_name => fetched.fetch(dependency_name))
      text = Lockfile.render(header: lockfile.header, specs: updated, footer: lockfile.footer)
      [text, updated.fetch(dependency_name)]
    end
  end

  class PullRequestDecider
    # existing: PullRequest or nil for this dependency
    def decide(existing:, candidate_to:, content_sha:)
      return :create if existing.nil?
      return :noop if existing.to == candidate_to && existing.content_sha == content_sha

      :supersede
    end
  end

  class Job
    def initialize(registry:, decider: PullRequestDecider.new, next_pr_number: 100)
      @registry = registry
      @decider = decider
      @next_pr_number = next_pr_number
    end

    def run(lockfile_text:, dependency_name:, existing_prs:, rng: Random.new)
      log = []
      before = Lockfile.new(lockfile_text).version_of(dependency_name)
      candidate_to = @registry.latest_display_version(dependency_name)
      log << "update.check dependency=#{dependency_name} from=#{before} to=#{candidate_to}"

      text, written_version = LockfileUpdater.new(registry: @registry, rng: rng).update(lockfile_text, dependency_name)
      sha = Digest::SHA256.hexdigest(text)[0, 12]

      existing = existing_prs.find { |pr| pr.dependency_name == dependency_name }
      decision = @decider.decide(existing:, candidate_to:, content_sha: sha)

      pr = case decision
           when :noop
             log << "pr.unchanged number=#{existing.number}"
             existing
           when :create, :supersede
             log << "pr.superseded closed=#{existing.number} to=#{candidate_to}" if decision == :supersede
             number = @next_pr_number
             @next_pr_number += 1
             log << "pr.created number=#{number} from=#{before} to=#{written_version} sha=#{sha}"
             PullRequest.new(number:, dependency_name:, from: before, to: written_version, content_sha: sha)
           end

      Result.new(decision:, lockfile: text, pull_request: pr, log:)
    end
  end
end
