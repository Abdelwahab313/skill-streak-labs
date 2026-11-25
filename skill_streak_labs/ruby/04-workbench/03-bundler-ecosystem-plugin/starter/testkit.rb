# frozen_string_literal: true

require_relative "bundler"

module Testkit
  FIXTURES = File.expand_path("fixtures", __dir__)

  module_function

  def fixture(set, name)
    File.read(File.join(FIXTURES, set, name))
  end

  def repo_for(set, directory: "/", extra: {})
    files = Dir.children(File.join(FIXTURES, set)).to_h do |name|
      [File.join(directory, name), fixture(set, name)]
    end
    Updater::FakeRepo.new(files.merge(extra))
  end

  def files_for(set)
    %w[Gemfile Gemfile.lock].filter_map do |name|
      path = File.join(FIXTURES, set, name)
      Updater::DependencyFile.new(name: name, content: File.read(path)) if File.exist?(path)
    end
  end

  def parse(set)
    Updater::Bundler::FileParser.new(dependency_files: files_for(set)).parse
  end

  def dependency(set, name)
    parse(set).find { |d| d.name == name } || raise("no #{name} in #{set}")
  end

  def index
    Updater::FakeIndex.new(
      versions: {
        "rails" => %w[7.1.3 7.1.4 7.1.5 7.2.1 8.0.0.rc1],
        "pg" => %w[1.5.4 1.5.6 2.0.1],
        "nokogiri" => %w[1.16.2 1.16.5],
        "sinatra" => %w[3.2.0 4.0.0],
        "puma" => %w[6.4.2 6.4.3 7.0.0.beta1 7.0.0.beta2],
        "rack" => %w[2.2.8 2.2.9 3.1.7],
        "warden" => %w[1.2.9],
        "devise" => %w[4.9.4 4.9.5],
        "rubocop" => %w[1.60.2 1.66.0],
        "rspec-rails" => %w[6.1.1 7.0.1]
      },
      yanked: { "rails" => %w[7.1.5] },
      metadata: {
        "rails" => { "source_code_uri" => "https://github.com/rails/rails/tree/v7.1.3",
                     "homepage_uri" => "https://rubyonrails.org" },
        "rack" => { "homepage_uri" => "https://github.com/rack/rack" },
        "puma" => { "homepage_uri" => "https://puma.io" }
      }
    )
  end

  # The updated dependency the updater receives: new version and requirements, old ones kept as previous_*.
  def bump(dependency, version:, requirements: dependency.requirements)
    Updater::Dependency.new(
      name: dependency.name,
      version: version,
      requirements: requirements,
      top_level: dependency.top_level,
      source: dependency.source,
      previous_version: dependency.version,
      previous_requirements: dependency.requirements
    )
  end
end
