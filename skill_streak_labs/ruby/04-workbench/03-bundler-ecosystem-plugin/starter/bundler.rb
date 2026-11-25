# typed: strict
# frozen_string_literal: true

require "set"
require "uri"
require_relative "dependency"
require_relative "registry"
require_relative "fakes"

# In dependabot-core each class lives in its own file under bundler/lib/dependabot/bundler/.
# They share one file here so the reference solution swaps in as a single file.
module Updater
  module Bundler
    class FileFetcher
      extend T::Sig

      sig { params(filenames: T::Array[String]).returns(T::Boolean) }
      def self.required_files_in?(filenames)
        raise NotImplementedError
      end

      sig { returns(String) }
      def self.required_files_message
        raise NotImplementedError
      end

      sig { params(repo: FakeRepo, directory: String).void }
      def initialize(repo:, directory: "/")
        raise NotImplementedError
      end

      sig { returns(T::Array[DependencyFile]) }
      def fetch_files
        raise NotImplementedError
      end
    end

    class FileParser
      extend T::Sig

      sig { params(dependency_files: T::Array[DependencyFile]).void }
      def initialize(dependency_files:)
        raise NotImplementedError
      end

      sig { returns(T::Array[Dependency]) }
      def parse
        raise NotImplementedError
      end
    end

    class UpdateChecker
      extend T::Sig

      sig { params(dependency: Dependency, index: FakeIndex, versioning_strategy: Symbol).void }
      def initialize(dependency:, index:, versioning_strategy: :bump_versions)
        raise NotImplementedError
      end

      sig { returns(T.nilable(Gem::Version)) }
      def latest_version
        raise NotImplementedError
      end

      sig { returns(T.nilable(Gem::Version)) }
      def latest_resolvable_version_with_no_unlock
        raise NotImplementedError
      end

      sig { returns(T::Boolean) }
      def up_to_date?
        raise NotImplementedError
      end

      sig { returns(T::Boolean) }
      def can_update?
        raise NotImplementedError
      end

      sig { params(target: T.nilable(Gem::Version)).returns(T::Array[DeclaredRequirement]) }
      def updated_requirements(target = latest_version)
        raise NotImplementedError
      end
    end

    class FileUpdater
      extend T::Sig

      sig { params(dependencies: T::Array[Dependency], dependency_files: T::Array[DependencyFile]).void }
      def initialize(dependencies:, dependency_files:)
        raise NotImplementedError
      end

      sig { returns(T::Array[DependencyFile]) }
      def updated_dependency_files
        raise NotImplementedError
      end
    end

    class MetadataFinder
      extend T::Sig

      sig { params(dependency: Dependency, index: FakeIndex).void }
      def initialize(dependency:, index:)
        raise NotImplementedError
      end

      sig { returns(T.nilable(String)) }
      def source_url
        raise NotImplementedError
      end
    end
  end
end
