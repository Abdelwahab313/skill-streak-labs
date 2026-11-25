# typed: strict
# frozen_string_literal: true

require "sorbet-runtime"

module Updater
  module Ecosystems
    extend T::Sig

    KINDS = T.let(%i[file_fetcher file_parser update_checker file_updater metadata_finder].freeze, T::Array[Symbol])

    class UnknownEcosystem < StandardError; end

    @classes = T.let({}, T::Hash[[Symbol, String], T::Class[T.anything]])

    sig { params(kind: Symbol, name: String, klass: T::Class[T.anything]).void }
    def self.register(kind, name, klass)
      raise ArgumentError, "unknown kind #{kind}" unless KINDS.include?(kind)

      @classes[[kind, name]] = klass
    end

    sig { params(kind: Symbol, name: String).returns(T::Class[T.anything]) }
    def self.for(kind, name)
      @classes.fetch([kind, name]) { raise UnknownEcosystem, "no #{kind} registered for #{name}" }
    end
  end
end
