# frozen_string_literal: true

require_relative "bitbucket_client"

module Updater
  # Picks the start of the PR title so it matches how the repo already writes commits.
  class PrNamePrefixer
    BOT_EMAIL = "support@depbot.example.com"
    DEFAULT_PREFIX = "Bump "
    CONVENTIONAL = /\A(feat|fix|build|chore|docs|refactor|test|ci|perf|style)(\([^)]*\))?!?: /

    def initialize(client:, repo:)
      @client = client
      @repo = repo
    end

    def pr_name_prefix
      conventional_prefix || plain_prefix
    rescue => e
      DEFAULT_PREFIX
    end

    private

    attr_reader :client, :repo

    def conventional_prefix
      @conventional_prefix ||= detect_conventional_prefix
    end

    def detect_conventional_prefix
      messages = human_commit_messages
      return nil if messages.empty?
      return nil unless messages.count { |m| m.match?(CONVENTIONAL) } * 2 > messages.size

      messages.any? { |m| m.start_with?("build") } ? "build(deps): " : "chore(deps): "
    end

    def plain_prefix
      capitalize? ? "Bump " : "bump "
    end

    def capitalize?
      messages = human_commit_messages
      return true if messages.empty?

      messages.count { |m| m.match?(/\A[A-Z]/) } * 2 >= messages.size
    end

    def human_commit_messages
      client.commits(repo)
            .reject { |commit| commit.author_email == BOT_EMAIL }
            .map(&:message)
    end
  end
end
