# frozen_string_literal: true

# Opens the pull request for one dependency update: branch, commit, PR, labels.
class PullRequestCreator
  Update = Data.define(:name, :from, :to, :development) do
    def initialize(name:, from:, to:, development: false)
      super
    end
  end

  Result = Data.define(:number, :branch, :title, :commit_message)

  TITLE_MAX = 72
  DEFAULT_LABEL = "dependencies"

  def initialize(github:, base_branch: "main", base_sha: "b" * 40, commit_message: {}, release_notes: nil, source_url: nil)
    @github = github
    @base_branch = base_branch
    @base_sha = base_sha
    @commit_message = commit_message
    @release_notes = release_notes
    @source_url = source_url
  end

  def create(ecosystem:, directory:, update:)
    branch = branch_name(ecosystem, directory, update)
    message = commit_message_for(update)

    sha = @github.create_commit(message:, tree: "t" * 40, parents: [@base_sha])
    @github.create_ref("refs/heads/#{branch}", sha)

    pull = @github.create_pull_request(title: title_for(update), body: body_for(update), head: branch, base: @base_branch)
    @github.add_labels(pull.number, [DEFAULT_LABEL])

    Result.new(number: pull.number, branch:, title: pull.title, commit_message: message)
  end

  private

  def branch_name(ecosystem, directory, update)
    dir = directory == "/" ? "" : "#{directory.delete_prefix('/')}/"
    "dependabot/#{ecosystem}/#{dir}#{update.name}-#{update.to}"
  end

  def commit_message_for(update)
    "Bump #{update.name} from #{update.from} to #{update.to}"
  end

  def title_for(update)
    commit_message_for(update)[0, TITLE_MAX]
  end

  def body_for(update)
    body = +"Bumps #{update.name}."
    body << "\n\n#{@release_notes}" if @release_notes
    body << "\n\nSource: #{@source_url}" if @source_url
    body
  end
end
