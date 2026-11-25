# typed: strict
# frozen_string_literal: true

require "sorbet-runtime"

module Updater
  # Stands in for the GitHub contents API: absolute path => file content.
  class FakeRepo
    extend T::Sig

    sig { params(files: T::Hash[String, String]).void }
    def initialize(files)
      @files = files
    end

    sig { params(path: String).returns(T.nilable(String)) }
    def read(path)
      @files[path]
    end

    sig { params(directory: String).returns(T::Array[String]) }
    def files_in(directory)
      prefix = directory.end_with?("/") ? directory : "#{directory}/"
      @files.keys
            .select { |path| path.start_with?(prefix) && !path.delete_prefix(prefix).include?("/") }
            .map { |path| path.delete_prefix(prefix) }
            .sort
    end
  end

  # Stands in for rubygems.org: published versions (some yanked) and gem metadata.
  class FakeIndex
    extend T::Sig

    Entry = Data.define(:version, :yanked)

    sig do
      params(
        versions: T::Hash[String, T::Array[String]],
        yanked: T::Hash[String, T::Array[String]],
        metadata: T::Hash[String, T::Hash[String, String]]
      ).void
    end
    def initialize(versions:, yanked: {}, metadata: {})
      @versions = versions
      @yanked = yanked
      @metadata = metadata
    end

    sig { params(name: String).returns(T::Array[Entry]) }
    def versions(name)
      @versions.fetch(name, []).map do |v|
        Entry.new(version: Gem::Version.new(v), yanked: @yanked.fetch(name, []).include?(v))
      end
    end

    sig { params(name: String).returns(T::Hash[String, String]) }
    def metadata(name)
      @metadata.fetch(name, {})
    end
  end
end
