# typed: strict
# frozen_string_literal: true

require "sorbet-runtime"

module Updater
  class DependencyFileNotFound < StandardError
    extend T::Sig

    sig { returns(String) }
    attr_reader :file_path

    sig { params(file_path: String).void }
    def initialize(file_path)
      @file_path = file_path
      super("#{file_path} not found")
    end
  end

  class NoChangeError < StandardError; end

  class DependencyFile < T::Struct
    const :name, String
    const :content, String
    const :directory, String, default: "/"
  end

  class DeclaredRequirement < T::Struct
    const :file, String
    const :requirement, T.nilable(String)
    const :groups, T::Array[Symbol]
  end

  class Dependency < T::Struct
    extend T::Sig

    const :name, String
    const :version, T.nilable(String)
    const :requirements, T::Array[DeclaredRequirement]
    const :top_level, T::Boolean
    const :source, T.nilable(T::Hash[Symbol, String]), default: nil
    const :previous_version, T.nilable(String), default: nil
    const :previous_requirements, T.nilable(T::Array[DeclaredRequirement]), default: nil

    sig { returns(T::Boolean) }
    def git?
      source&.fetch(:type, nil) == "git"
    end

    sig { returns(T::Boolean) }
    def production?
      return true if requirements.empty?

      requirements.any? { |r| r.groups.empty? || r.groups.include?(:default) }
    end
  end
end
