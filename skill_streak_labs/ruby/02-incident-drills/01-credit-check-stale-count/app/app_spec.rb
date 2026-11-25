# frozen_string_literal: true

require_relative "processing"

RSpec.describe Processing::App do
  subject(:app) { described_class.new }

  let(:account) { app.create_account(balance: 1_000) }
  let(:project) { app.create_project(account_id: account.id) }

  it "recounts the project's words after an upload" do
    app.upload(project_id: project.id, words: 300)
    app.upload(project_id: project.id, words: 200)
    app.queue.drain!

    expect(project.word_count).to eq(500)
  end

  it "processes every document and charges per word when credits cover it" do
    app.upload(project_id: project.id, words: 300)
    app.upload(project_id: project.id, words: 200)
    app.queue.drain!

    jobs = app.process(project_id: project.id)
    app.queue.drain!

    expect(jobs.map(&:status)).to all(eq(:done))
    expect(account.balance).to eq(500)
  end

  it "rejects the request up front when the estimate exceeds the balance" do
    app.upload(project_id: project.id, words: 1_500)
    app.queue.drain!

    expect { app.process(project_id: project.id) }.to raise_error(Processing::InsufficientCredits)
    expect(app.store.jobs).to be_empty
  end

  it "the credit guard pauses queued jobs the balance can't cover" do
    app.upload(project_id: project.id, words: 800)
    app.queue.drain!
    jobs = app.process(project_id: project.id)
    account.balance = 100

    guard = Processing::CreditGuard.new(app.store, Processing::Pricing::PerWord.new(1), app.logger)
    guard.call(project)

    expect(jobs.map(&:status)).to all(eq(:paused))
  end
end
