# frozen_string_literal: true

require "json"

module Clients
  class Bitbucket
    Response = Struct.new(:status, :body, keyword_init: true)
    Commit = Struct.new(:message, :author_email, keyword_init: true)

    class Unauthorized < StandardError; end
    class Forbidden < StandardError; end
    class NotFound < StandardError; end
    class RequestFailed < StandardError; end

    API = "https://api.bitbucket.org/2.0"

    def initialize(http:, token:)
      @http = http
      @token = token
    end

    # Account id of the token's owner, used to assign the PR. nil when the token has no user.
    def current_user
      get("#{API}/user").fetch("account_id")
    rescue Unauthorized
      nil
    end

    def commits(repo)
      url = "#{API}/repositories/#{repo}/commits"
      commits = []
      while url
        page = get(url)
        commits.concat(page.fetch("values").map { |raw| to_commit(raw) })
        url = page["next"]
      end
      commits
    end

    private

    def get(url)
      response = @http.get(url, headers: { "Authorization" => "Bearer #{@token}" })
      case response.status
      when 200 then JSON.parse(response.body)
      when 401 then raise Unauthorized, "401 from #{url}"
      when 403 then raise Forbidden, "403 from #{url}"
      when 404 then raise NotFound, "404 from #{url}"
      else raise RequestFailed, "GET #{url} failed with #{response.status} (token #{@token})"
      end
    end

    # Bitbucket gives the author as "Name <email>".
    def to_commit(raw)
      Commit.new(
        message: raw.fetch("message"),
        author_email: raw.dig("author", "raw").to_s[/<([^>]+)>/, 1]
      )
    end
  end
end
