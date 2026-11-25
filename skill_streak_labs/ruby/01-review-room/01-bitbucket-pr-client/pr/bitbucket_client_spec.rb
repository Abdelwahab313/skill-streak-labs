# frozen_string_literal: true

require_relative "fake_http"
require_relative "bitbucket_client"

RSpec.describe Clients::Bitbucket do
  let(:http) { FakeHttp.new }
  let(:client) { described_class.new(http: http, token: "tok_app_password") }

  describe "#current_user" do
    it "returns the account id" do
      http.on("/2.0/user", body: { "account_id" => "557058:abc" })
      expect(client.current_user).to eq("557058:abc")
    end

    it "returns nil when the token is rejected" do
      http.on("/2.0/user", status: 401, body: { "error" => "unauthorized" })
      expect(client.current_user).to be_nil
    end
  end

  describe "#commits" do
    it "follows next links across pages" do
      commits = Array.new(65) { |i| FakeHttp.commit("Commit #{i}") }
      http.history("acme/api", commits)

      result = client.commits("acme/api")

      expect(result.size).to eq(65)
      expect(result.first.message).to eq("Commit 0")
      expect(http.commit_page_requests).to eq(3)
    end

    it "parses the author email from the raw author field" do
      http.history("acme/api", [FakeHttp.commit("Fix login", "ana@acme.test")])
      expect(client.commits("acme/api").first.author_email).to eq("ana@acme.test")
    end

    it "raises NotFound for a missing repo" do
      expect { client.commits("acme/missing") }.to raise_error(Clients::Bitbucket::NotFound)
    end
  end
end
