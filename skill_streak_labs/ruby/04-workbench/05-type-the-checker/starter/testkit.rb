# typed: strict
# frozen_string_literal: true

require "rubygems"

module TypeTheChecker
  module Testkit
    NOW = Time.utc(2026, 11, 6, 12, 0, 0)

    def self.days_ago(days) = NOW - (days * 86_400)

    # name => { source_url: String or nil, versions: { version string => released_at Time or nil } }
    REGISTRY_DATA = {
      "rails" => {
        source_url: "https://github.com/rails/rails",
        versions: {
          "7.0.0" => days_ago(400), "7.1.0" => days_ago(200), "7.1.3" => days_ago(90),
          "7.2.0" => days_ago(2), "8.0.0.beta1" => days_ago(1)
        }
      },
      "thor" => { source_url: nil, versions: { "1.2.0" => nil, "1.3.0" => nil } },
      "broken" => { source_url: 42, versions: { "1.0.0" => nil } }
    }.freeze

    def self.v(string) = Gem::Version.new(string)
  end
end
