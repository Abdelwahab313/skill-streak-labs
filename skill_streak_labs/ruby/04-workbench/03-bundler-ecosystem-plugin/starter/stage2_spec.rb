# frozen_string_literal: true

require_relative "testkit"

RSpec.describe "Stage 2: FileParser" do
  def dep(set, name) = Testkit.dependency(set, name)

  it "returns direct and transitive dependencies sorted by name" do
    names = Testkit.parse("plain").map(&:name)

    expect(names).to eq(%w[base64 mustermann nio4r puma rack rack-protection ruby2_keywords sinatra tilt])
  end

  it "reads the declared requirement and the locked version of a direct dependency" do
    sinatra = dep("plain", "sinatra")

    expect(sinatra.version).to eq("3.2.0")
    expect(sinatra.top_level).to be(true)
    expect(sinatra.requirements.map { |r| [r.file, r.requirement, r.groups] }).to eq([["Gemfile", "~> 3.1", []]])
    expect(dep("plain", "rack").requirements.first.requirement).to eq("2.2.8")
  end

  it "keeps a nil requirement for an unconstrained gem" do
    expect(dep("plain", "puma").requirements.first.requirement).to be_nil
    expect(dep("plain", "puma").version).to eq("6.4.2")
  end

  it "marks lockfile-only gems as transitive with no requirements" do
    mustermann = dep("plain", "mustermann")

    expect(mustermann.top_level).to be(false)
    expect(mustermann.requirements).to eq([])
    expect(mustermann.version).to eq("3.0.0")
  end

  it "joins several constraints, reads single quotes and ignores trailing comments and options" do
    expect(dep("constraints", "pg").requirements.first.requirement).to eq(">= 1.1, < 2.0")
    expect(dep("constraints", "rails").requirements.first.requirement).to eq("~> 7.1.3")
    expect(dep("constraints", "bootsnap").requirements.first.requirement).to be_nil
  end

  it "strips the platform suffix and reports a multi-platform gem once" do
    nokogiri = Testkit.parse("constraints").select { |d| d.name == "nokogiri" }

    expect(nokogiri.size).to eq(1)
    expect(nokogiri.first.version).to eq("1.16.2")
  end

  it "does not treat the ruby directive as a dependency" do
    expect(Testkit.parse("constraints").map(&:name)).not_to include("ruby")
  end

  it "flags git-sourced gems with their source" do
    devise = dep("git_source", "devise")

    expect(devise.git?).to be(true)
    expect(devise.source).to eq(type: "git", url: "https://github.com/heartcombo/devise.git", branch: "main")
    expect(devise.version).to eq("4.9.4")
    expect(dep("git_source", "warden").git?).to be(false)
  end

  it "assigns groups from group blocks and inline group options" do
    groups = Testkit.parse("groups").select(&:top_level).to_h { |d| [d.name, d.requirements.first.groups] }

    expect(groups).to eq(
      "debug" => %i[development test],
      "puma" => [],
      "rspec-rails" => %i[development test],
      "rubocop" => %i[development],
      "webmock" => %i[test]
    )
    expect(dep("groups", "puma").production?).to be(true)
    expect(dep("groups", "rubocop").production?).to be(false)
  end

  it "parses a Gemfile without a lockfile, versions unknown" do
    files = [Updater::DependencyFile.new(name: "Gemfile", content: Testkit.fixture("plain", "Gemfile"))]

    deps = Updater::Bundler::FileParser.new(dependency_files: files).parse

    expect(deps.map(&:name)).to eq(%w[puma rack sinatra])
    expect(deps.map(&:version).uniq).to eq([nil])
  end

  it "raises DependencyFileNotFound without a Gemfile" do
    files = [Updater::DependencyFile.new(name: "Gemfile.lock", content: Testkit.fixture("plain", "Gemfile.lock"))]

    expect { Updater::Bundler::FileParser.new(dependency_files: files) }.to raise_error(Updater::DependencyFileNotFound)
  end
end
