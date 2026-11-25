# frozen_string_literal: true

require "json"
require "uri"
require_relative "bitbucket_client"

# Test double for the HTTP adapter. Routes by path; records every URL requested.
class FakeHttp
  attr_reader :requests

  def initialize
    @routes = {}
    @requests = []
  end

  def on(path, status: 200, body: {})
    @routes[path] = ->(_url) { [status, body] }
    self
  end

  # Serves commits newest first, `pagelen` per page, with Bitbucket-style `next` links.
  def history(repo, commits, pagelen: 30)
    path = "/2.0/repositories/#{repo}/commits"
    @routes[path] = lambda do |url|
      page = (URI.decode_www_form(URI(url).query.to_s).to_h["page"] || "1").to_i
      values = commits.each_slice(pagelen).to_a.fetch(page - 1, [])
      body = { "values" => values }
      body["next"] = "#{Clients::Bitbucket::API}/repositories/#{repo}/commits?page=#{page + 1}" if page * pagelen < commits.size
      [200, body]
    end
    self
  end

  def get(url, headers: {})
    @requests << url
    route = @routes.fetch(URI(url).path) { ->(_) { [404, { "error" => "not found" }] } }
    status, body = route.call(url)
    Clients::Bitbucket::Response.new(status: status, body: JSON.generate(body))
  end

  def commit_page_requests
    @requests.count { |url| url.include?("/commits") }
  end

  def self.commit(message, email = "dev@example.com")
    { "message" => message, "author" => { "raw" => "Dev <#{email}>" } }
  end
end
