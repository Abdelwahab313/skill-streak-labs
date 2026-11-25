# frozen_string_literal: true

require_relative "testkit"

RSpec.describe "Stage 4: FileUpdater, MetadataFinder and the registry" do
  def updated(set, name, version:, requirement: :unchanged)
    dep = Testkit.dependency(set, name)
    return Testkit.bump(dep, version: version) if requirement == :unchanged

    Testkit.bump(dep, version: version, requirements: dep.requirements.map { |r| r.with(requirement: requirement) })
  end

  def run_updater(set, *dependencies)
    Updater::Bundler::FileUpdater.new(dependencies: dependencies, dependency_files: Testkit.files_for(set))
                                 .updated_dependency_files
                                 .to_h { |f| [f.name, f.content] }
  end

  describe "FileUpdater" do
    it "rewrites one Gemfile line and the lockfile, leaving every other byte alone" do
      files = run_updater("constraints", updated("constraints", "rails", version: "7.2.1", requirement: "~> 7.2.1"))

      gemfile = Testkit.fixture("constraints", "Gemfile").sub('gem "rails", "~> 7.1.3"', 'gem "rails", "~> 7.2.1"')
      lockfile = Testkit.fixture("constraints", "Gemfile.lock")
                        .sub("    rails (7.1.3)", "    rails (7.2.1)")
                        .sub("  rails (~> 7.1.3)", "  rails (~> 7.2.1)")
      expect(files).to eq("Gemfile" => gemfile, "Gemfile.lock" => lockfile)
    end

    it "keeps quote style, constraint order and trailing comments" do
      files = run_updater("constraints", updated("constraints", "pg", version: "2.0.1", requirement: ">= 1.1, < 3.0"))

      expect(files["Gemfile"]).to include("gem 'pg', '>= 1.1', '< 3.0' # keep below 2 until the adapter catches up\n")
      expect(files["Gemfile.lock"]).to include("    pg (2.0.1)\n", "  pg (>= 1.1, < 3.0)\n")
    end

    it "updates only the lockfile when the requirement is unchanged, every platform line included" do
      files = run_updater("constraints", updated("constraints", "nokogiri", version: "1.16.5"))

      expect(files.keys).to eq(["Gemfile.lock"])
      expect(files["Gemfile.lock"]).to include("    nokogiri (1.16.5-arm64-darwin)\n", "    nokogiri (1.16.5-x86_64-linux)\n")
      expect(files["Gemfile.lock"]).not_to include("1.16.2")
    end

    it "writes an exact pin as = in the DEPENDENCIES section" do
      files = run_updater("plain", updated("plain", "rack", version: "2.2.9", requirement: "2.2.9"))

      expect(files["Gemfile"]).to include("gem \"rack\", \"2.2.9\"\n")
      expect(files["Gemfile.lock"]).to include("    rack (2.2.9)\n", "  rack (= 2.2.9)\n")
    end

    it "does not touch other gems that depend on the updated one" do
      files = run_updater("plain", updated("plain", "rack", version: "2.2.9", requirement: "2.2.9"))

      expect(files["Gemfile.lock"]).to include("      rack (~> 2.2, >= 2.2.4)\n")
    end

    it "raises NoChangeError when nothing changed" do
      same = updated("plain", "rack", version: "2.2.8")

      expect { run_updater("plain", same) }.to raise_error(Updater::NoChangeError)
    end

    it "requires a Gemfile" do
      lock_only = Testkit.files_for("plain").reject { |f| f.name == "Gemfile" }

      expect { Updater::Bundler::FileUpdater.new(dependencies: [], dependency_files: lock_only) }
        .to raise_error(Updater::DependencyFileNotFound)
    end
  end

  describe "MetadataFinder" do
    def source_url(set, name)
      Updater::Bundler::MetadataFinder.new(dependency: Testkit.dependency(set, name), index: Testkit.index).source_url
    end

    it "finds the repository root from gem metadata or the git source" do
      expect(source_url("constraints", "rails")).to eq("https://github.com/rails/rails")
      expect(source_url("plain", "rack")).to eq("https://github.com/rack/rack")
      expect(source_url("git_source", "devise")).to eq("https://github.com/heartcombo/devise")
      expect(source_url("plain", "puma")).to be_nil
    end
  end

  describe "registry" do
    it "registers all five classes under bundler" do
      expect(Updater::Ecosystems::KINDS.map { |kind| Updater::Ecosystems.for(kind, "bundler") }).to eq(
        [Updater::Bundler::FileFetcher, Updater::Bundler::FileParser, Updater::Bundler::UpdateChecker,
         Updater::Bundler::FileUpdater, Updater::Bundler::MetadataFinder]
      )
      expect { Updater::Ecosystems.for(:file_fetcher, "cargo") }.to raise_error(Updater::Ecosystems::UnknownEcosystem)
    end

    it "drives fetch, parse, check and update end to end through the registry" do
      eco = ->(kind) { Updater::Ecosystems.for(kind, "bundler") }
      files = eco.(:file_fetcher).new(repo: Testkit.repo_for("constraints")).fetch_files
      rails = eco.(:file_parser).new(dependency_files: files).parse.find { |d| d.name == "rails" }
      checker = eco.(:update_checker).new(dependency: rails, index: Testkit.index)
      target = checker.latest_version
      bumped = Testkit.bump(rails, version: target.to_s, requirements: checker.updated_requirements)

      out = eco.(:file_updater).new(dependencies: [bumped], dependency_files: files).updated_dependency_files

      expect(out.map(&:name)).to eq(%w[Gemfile Gemfile.lock])
      expect(out.last.content).to include("    rails (7.2.1)\n", "  rails (~> 7.2.1)\n")
    end
  end
end
