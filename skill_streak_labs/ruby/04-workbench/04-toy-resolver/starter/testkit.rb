# typed: strict
# frozen_string_literal: true

require "rubygems"

module ToyResolver
  module Testkit
    # name => version => { dependency name => requirement string }
    INDEX = {
      "rails" => {
        "6.1.0" => { "activesupport" => "= 6.1.0", "railties" => "= 6.1.0" },
        "7.0.0" => { "activesupport" => "= 7.0.0", "railties" => "= 7.0.0" },
        "7.1.0" => { "activesupport" => "= 7.1.0", "railties" => "= 7.1.0" },
        "7.2.0" => { "activesupport" => "= 7.2.0", "railties" => "= 7.2.0" }
      },
      "railties" => {
        "6.1.0" => { "activesupport" => "= 6.1.0", "thor" => "~> 1.0" },
        "7.0.0" => { "activesupport" => "= 7.0.0", "thor" => "~> 1.0" },
        "7.1.0" => { "activesupport" => "= 7.1.0", "thor" => "~> 1.0" },
        "7.2.0" => { "activesupport" => "= 7.2.0", "thor" => "~> 1.0" }
      },
      "activesupport" => {
        "6.1.0" => { "tzinfo" => "~> 2.0" },
        "7.0.0" => { "tzinfo" => "~> 2.0" },
        "7.1.0" => { "tzinfo" => "~> 2.0" },
        "7.2.0" => { "tzinfo" => "~> 2.0" }
      },
      "tzinfo" => { "2.0.6" => {}, "2.1.0" => {} },
      "thor" => { "1.2.0" => {}, "1.3.0" => {}, "2.0.0" => {}, "2.1.0.rc1" => {} },
      "sidekiq" => {
        "6.0.0" => { "redis" => ">= 4.0", "activesupport" => "< 7" },
        "7.0.0" => { "redis" => ">= 4.5", "activesupport" => ">= 7.0" }
      },
      "redis" => { "4.8.0" => {}, "5.0.0" => {} },
      "cyclic-a" => { "1.0.0" => { "cyclic-b" => ">= 1" } },
      "cyclic-b" => { "1.0.0" => { "cyclic-a" => ">= 1" } }
    }.freeze

    def self.v(string) = Gem::Version.new(string)

    def self.versions(hash) = hash.transform_values { |s| v(s) }

    RAILS_7_0_LOCK = versions(
      "rails" => "7.0.0", "activesupport" => "7.0.0", "railties" => "7.0.0",
      "thor" => "1.2.0", "tzinfo" => "2.0.6"
    ).freeze

    RAILS_6_1_SIDEKIQ_6_LOCK = versions(
      "rails" => "6.1.0", "activesupport" => "6.1.0", "railties" => "6.1.0",
      "thor" => "1.2.0", "tzinfo" => "2.0.6", "sidekiq" => "6.0.0", "redis" => "4.8.0"
    ).freeze
  end
end
