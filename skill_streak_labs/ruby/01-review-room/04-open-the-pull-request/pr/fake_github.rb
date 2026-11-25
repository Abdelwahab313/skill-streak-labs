# frozen_string_literal: true

# In-memory stand-in for the GitHub REST client the updater uses. Already on
# main; the PR under review only consumes it. It enforces the parts of the real
# API that bite: git ref validation, the 255-byte ref limit, duplicate refs,
# case-sensitive label names on add, and it records every call.
class FakeGitHub
  class ApiError < StandardError
    attr_reader :status

    def initialize(status, message)
      @status = status
      super("#{status}: #{message}")
    end
  end

  Pull = Struct.new(:number, :title, :body, :head, :base, :labels, :state, keyword_init: true)
  Label = Struct.new(:name, :color, keyword_init: true)

  attr_reader :refs, :pulls, :labels, :calls

  def initialize(labels: [], refs: {}, pulls: [])
    @labels = labels.map { |n| Label.new(name: n, color: "0366d6") }
    @refs = refs.dup
    @pulls = pulls.dup
    @calls = []
    @next_number = 1 + (@pulls.map(&:number).max || 0)
    @sha_counter = 0
  end

  def find_ref(name)
    record(:find_ref, name)
    @refs[name]
  end

  def create_ref(name, sha)
    record(:create_ref, name, sha)
    validate_ref!(name)
    raise ApiError.new(422, "Reference already exists") if @refs.key?(name)

    @refs[name] = sha
  end

  def update_ref(name, sha, force: false)
    record(:update_ref, name, sha, force)
    raise ApiError.new(422, "Reference does not exist") unless @refs.key?(name)
    raise ApiError.new(422, "Update is not a fast forward") unless force

    @refs[name] = sha
  end

  def create_commit(message:, tree:, parents:)
    record(:create_commit, message, tree, parents)
    @sha_counter += 1
    format("c%039d", @sha_counter)
  end

  def create_pull_request(title:, body:, head:, base:)
    record(:create_pull_request, title, head, base)
    raise ApiError.new(422, "A pull request already exists for #{head}") if open_pull_for(head)

    pull = Pull.new(number: @next_number, title:, body:, head:, base:, labels: [], state: "open")
    @next_number += 1
    @pulls << pull
    pull
  end

  def open_pull_for(head)
    record(:open_pull_for, head)
    @pulls.find { |p| p.head == head && p.state == "open" }
  end

  def create_label(name, color:)
    record(:create_label, name, color)
    raise ApiError.new(422, "Validation Failed: name already_exists") if @labels.any? { |l| l.name.casecmp?(name) }

    @labels << Label.new(name:, color:)
  end

  # GitHub resolves label names on this endpoint by exact name.
  def add_labels(number, names)
    record(:add_labels, number, names)
    pull = @pulls.find { |p| p.number == number } or raise ApiError.new(404, "Not Found")
    names.each do |n|
      raise ApiError.new(422, "Label does not exist: #{n}") unless @labels.any? { |l| l.name == n }
    end
    pull.labels.concat(names)
  end

  def calls_to(method) = @calls.select { |c| c.first == method }

  private

  def record(*call) = @calls << call

  # A subset of `git check-ref-format` plus GitHub's 255-byte limit.
  def validate_ref!(name)
    bad = name.delete_prefix("refs/heads/").bytesize > 255 ||
      name.match?(%r{[\s~^:?*\[\\]|\.\.|@\{|//|/\.|\.lock(/|\z)|\A/|/\z|\.\z}) ||
      name.split("/").any?(&:empty?)
    raise ApiError.new(422, "Reference name is not valid: #{name}") if bad
  end
end
