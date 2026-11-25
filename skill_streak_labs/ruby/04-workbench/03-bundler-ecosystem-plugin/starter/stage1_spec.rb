# frozen_string_literal: true

require_relative "testkit"

RSpec.describe "Stage 1: FileFetcher" do
  let(:fetcher_class) { Updater::Bundler::FileFetcher }

  it "knows which file a Bundler project needs" do
    expect(fetcher_class.required_files_in?(%w[README.md Gemfile])).to be(true)
    expect(fetcher_class.required_files_in?(%w[Gemfile.lock package.json])).to be(false)
    expect(fetcher_class.required_files_message).to include("Gemfile")
    expect { fetcher_class.new(repo: { "/Gemfile" => "" }) }.to raise_error(TypeError)
  end

  it "fetches the Gemfile and the lockfile, Gemfile first" do
    files = fetcher_class.new(repo: Testkit.repo_for("plain")).fetch_files

    expect(files.map(&:name)).to eq(%w[Gemfile Gemfile.lock])
    expect(files.first.content).to eq(Testkit.fixture("plain", "Gemfile"))
    expect(files.last.content).to eq(Testkit.fixture("plain", "Gemfile.lock"))
  end

  it "picks up .ruby-version when the repo has one" do
    repo = Testkit.repo_for("plain", extra: { "/.ruby-version" => "3.3.0\n" })

    files = fetcher_class.new(repo: repo).fetch_files

    expect(files.map(&:name)).to eq(%w[Gemfile Gemfile.lock .ruby-version])
    expect(files.last.content).to eq("3.3.0\n")
  end

  it "treats the lockfile as optional" do
    repo = Updater::FakeRepo.new("/Gemfile" => Testkit.fixture("plain", "Gemfile"))

    expect(fetcher_class.new(repo: repo).fetch_files.map(&:name)).to eq(%w[Gemfile])
  end

  it "fetches from a subdirectory and records it on each file" do
    repo = Testkit.repo_for("plain", directory: "/backend", extra: { "/Gemfile" => "gem \"other\"\n" })

    files = fetcher_class.new(repo: repo, directory: "/backend").fetch_files

    expect(files.map(&:name)).to eq(%w[Gemfile Gemfile.lock])
    expect(files.map(&:directory).uniq).to eq(["/backend"])
    expect(files.first.content).to eq(Testkit.fixture("plain", "Gemfile"))
  end

  it "raises DependencyFileNotFound with the full path when the Gemfile is missing" do
    repo = Updater::FakeRepo.new("/backend/Gemfile.lock" => "GEM\n", "/Gemfile" => "")

    expect { fetcher_class.new(repo: repo, directory: "/backend").fetch_files }
      .to raise_error(Updater::DependencyFileNotFound) { |e| expect(e.file_path).to eq("/backend/Gemfile") }
  end
end
