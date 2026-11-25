# typed: strict
# frozen_string_literal: true

require "sorbet-runtime"

module Versioning
  # Stage 1
  class Version
    extend T::Sig
    include Comparable

    sig { params(string: String).void }
    def initialize(string)
      raise NotImplementedError, "stage 1: Version#initialize"
    end

    sig { returns(T::Array[T.any(Integer, String)]) }
    def segments
      raise NotImplementedError, "stage 1: Version#segments"
    end

    sig { returns(T::Boolean) }
    def prerelease?
      raise NotImplementedError, "stage 1: Version#prerelease?"
    end

    sig { returns(Version) }
    def release
      raise NotImplementedError, "stage 1: Version#release"
    end

    sig { returns(Integer) }
    def major
      raise NotImplementedError, "stage 1: Version#major"
    end

    sig { returns(Integer) }
    def minor
      raise NotImplementedError, "stage 1: Version#minor"
    end

    sig { returns(Integer) }
    def patch
      raise NotImplementedError, "stage 1: Version#patch"
    end

    sig { params(other: T.untyped).returns(T.nilable(Integer)) }
    def <=>(other)
      raise NotImplementedError, "stage 1: Version#<=>"
    end

    sig { returns(String) }
    def to_s
      raise NotImplementedError, "stage 1: Version#to_s"
    end
  end

  # Stage 2
  class Requirement
    extend T::Sig

    sig { params(string: String).void }
    def initialize(string)
      raise NotImplementedError, "stage 2: Requirement#initialize"
    end

    sig { params(version: Version).returns(T::Boolean) }
    def satisfied_by?(version)
      raise NotImplementedError, "stage 2: Requirement#satisfied_by?"
    end

    sig { returns(String) }
    def to_s
      raise NotImplementedError, "stage 2: Requirement#to_s"
    end
  end

  # Stage 3
  class NpmRequirement
    extend T::Sig

    sig { params(string: String).returns(NpmRequirement) }
    def self.parse(string)
      raise NotImplementedError, "stage 3: NpmRequirement.parse"
    end

    sig { params(version: Version).returns(T::Boolean) }
    def satisfied_by?(version)
      raise NotImplementedError, "stage 3: NpmRequirement#satisfied_by?"
    end
  end

  # Stage 4
  class UpdateChecker
    extend T::Sig

    IgnoreRule = T.type_alias { T::Hash[Symbol, T::Array[T.any(String, Symbol)]] }

    sig do
      params(
        current: Version,
        requirement: Requirement,
        available: T::Array[Version],
        peer_requirements: T::Array[Requirement],
        ignored: T::Array[IgnoreRule]
      ).void
    end
    def initialize(current:, requirement:, available:, peer_requirements: [], ignored: [])
      raise NotImplementedError, "stage 4: UpdateChecker#initialize"
    end

    sig { returns(T.nilable(Version)) }
    def latest_version
      raise NotImplementedError, "stage 4: UpdateChecker#latest_version"
    end

    sig { returns(T.nilable(Version)) }
    def latest_resolvable_version
      raise NotImplementedError, "stage 4: UpdateChecker#latest_resolvable_version"
    end

    sig { returns(T.nilable(Version)) }
    def latest_resolvable_version_with_no_unlock
      raise NotImplementedError, "stage 4: UpdateChecker#latest_resolvable_version_with_no_unlock"
    end

    sig { params(vulnerable: T::Array[String]).returns(T.nilable(Version)) }
    def lowest_security_fix_version(vulnerable:)
      raise NotImplementedError, "stage 4: UpdateChecker#lowest_security_fix_version"
    end
  end
end
