# Ruby Refresher for a Ruby Interview

_Playbook_

## What it covers

A drill sheet for a senior engineer who wrote Rails for years and then spent two years mostly on infrastructure and TypeScript. Four parts: 40 rapid language questions, an RSpec refresher in the style dependabot-core uses, 20 katas with reference answers, and Ruby 3.3/3.4 notes. Everything runs on plain Ruby >= 3.3; try each kata in `irb` or `ruby -e` before opening the answer.

## Key takeaways

- Interviewers for a Ruby role test fluency, not trivia: `Enumerable`, blocks, `Comparable`, modules, exceptions and pattern matching cover 80% of what you will type live.
- Say the TypeScript analogue when it helps you ("`Data` is a readonly interface with a constructor"), then drop it. Nobody wants a translation layer during live coding.
- Know the three equality methods and `hash`; that is where "senior" shows in a Ruby conversation.
- Prefer `fetch`, `filter_map`, `each_with_object`, `Comparable`, `Data.define` and guard clauses; avoid `rescue Exception`, `||=` on booleans, and `sleep` in library code.
- RSpec: one behaviour per example, `let` lazily, `instance_double` over `double`, WebMock for HTTP, no real network.

## Checklist

### Part A: 40 rapid questions

Answer out loud in under 30 seconds each, then open.

- [ ] **1.** `each_with_object` vs `inject`/`reduce`?

  <details><summary>Answer</summary>

  `each_with_object(memo)` yields `(element, memo)` and always returns the memo, so mutation is natural (`h[k] = v`). `reduce` yields `(acc, element)` and the block's return value becomes the next accumulator, so you must return it (`h.merge(k => v)`). Use `reduce` for folds (`sum`, `max`), `each_with_object` for building collections.

  </details>

- [ ] **2.** `group_by`, `partition`, `chunk_while`, `tally`: one line each.

  <details><summary>Answer</summary>

  `group_by { f }` returns a Hash key to array. `partition { pred }` returns two arrays `[trues, falses]`. `chunk_while { |a, b| cond }` splits consecutive runs. `tally` counts occurrences into a Hash. `tally_by` (3.1) counts by a block.

  </details>

- [ ] **3.** `filter_map` vs `map.compact`?

  <details><summary>Answer</summary>

  Same result for nil, one pass instead of two, and `filter_map` also drops `false`, which `compact` keeps.

  </details>

- [ ] **4.** What does `zip` do with uneven arrays? And `each_slice` vs `each_cons`?

  <details><summary>Answer</summary>

  `[1,2,3].zip([4,5])` gives `[[1,4],[2,5],[3,nil]]`: receiver length wins, missing filled with nil. `each_slice(2)`: non-overlapping chunks. `each_cons(2)`: sliding window.

  </details>

- [ ] **5.** When do you reach for `lazy`?

  <details><summary>Answer</summary>

  Infinite or very large sources chained with `map`/`select`/`take`:

  ```ruby
  (1..Float::INFINITY).lazy.map { _1 * 2 }.select { _1 % 3 == 0 }.first(5)
  ```

  Without `lazy` the first `map` never ends. Cost: slower per element, so only when the eager version is wrong or huge.

  </details>

- [ ] **6.** Block vs proc vs lambda: arity and `return`.

  <details><summary>Answer</summary>

  A block is syntax, not an object; `&blk` turns it into a Proc. Procs are lenient on arity (missing args nil, extra dropped) and `return` inside returns from the enclosing method (LocalJumpError if that method is gone). Lambdas (`->(x) {}`, `lambda`) check arity strictly and `return` returns from the lambda itself. `proc.lambda?` tells you which. Methods become lambdas with `method(:name).to_proc`.

  </details>

- [ ] **7.** `yield` vs `block.call` vs `block_given?`?

  <details><summary>Answer</summary>

  `yield` is fastest and needs no parameter; `&block` captures a Proc you can store or pass on. Guard optional blocks with `block_given?`, or `return to_enum(__method__) unless block_given?` to make the method enumerable.

  </details>

- [ ] **8.** `Struct` vs `Data` (3.2+) vs `T::Struct`?

  <details><summary>Answer</summary>

  - `Struct.new(:a, :b, keyword_init: true)`: mutable, positional or keyword, has `to_a`, `==` by value.
  - `Data.define(:a, :b)`: immutable, keyword or positional, `with(a: 1)` for copies, no setters, `to_h`; raises on missing args.
  - `T::Struct` (sorbet-runtime): `const :a, String` / `prop :b, T.nilable(Integer)`, runtime type-checked constructor, `serialize`.

  dependabot-core uses plain classes with sigs for Dependency/DependencyFile and T::Struct/T::Enum elsewhere (e.g. `RequirementsUpdateStrategy < T::Enum`).

  </details>

- [ ] **9.** What do you need for `Comparable`?

  <details><summary>Answer</summary>

  Define `<=>` returning -1/0/1 or nil for incomparable; `include Comparable` gives `< <= == > >= between? clamp`. Note `==` from Comparable does not define `eql?`/`hash`, so Hash keys and `uniq` still need those.

  </details>

- [ ] **10.** What do you need for `Enumerable`?

  <details><summary>Answer</summary>

  Define `each` yielding elements and `include Enumerable`; you get `map select sort_by min_by reduce include? first lazy` and more. Return `to_enum(:each) unless block_given?` so chaining works without a block.

  </details>

- [ ] **11.** `include` vs `extend` vs `prepend`, and where each lands in `ancestors`.

  <details><summary>Answer</summary>

  `include M` inserts M after the class in the lookup chain (instance methods). `extend M` adds M to the singleton class (class-level methods, or one object). `prepend M` inserts M before the class, so M's method runs first and can call `super` into the class: the clean way to wrap methods instead of alias_method chains. Check with `Klass.ancestors`.

  </details>

- [ ] **12.** How does method lookup proceed, and what does `super` with no parens do?

  <details><summary>Answer</summary>

  Singleton class, prepended modules, the class, included modules (last included first), then the superclass chain, then `method_missing`. Bare `super` forwards the same arguments and block; `super()` forwards none.

  </details>

- [ ] **13.** What are refinements and why rarely?

  <details><summary>Answer</summary>

  `refine String do ... end` inside a module, activated per file with `using M`: a lexically scoped monkey patch. Rare because tooling, `send`, and metaprogramming don't see them, and most teams ban global patches anyway and use helper modules instead.

  </details>

- [ ] **14.** Pattern matching: match a hash with a nested array and bind a variable.

  <details><summary>Answer</summary>

  ```ruby
  case payload
  in { type: "update", deps: [{ name: String => first }, *rest] }
    puts first
  in { type: "security", id: /^GHSA/ => id }
    puts id
  else raise ArgumentError
  end
  ```

  Hash patterns match a subset of keys; array patterns match the whole length unless you use a splat. `=>` binds. `in [*, {status: "failed"} => job, *]` is the find pattern. `^var` pins an existing variable instead of binding. `NoMatchingPatternError` if no branch and no `else`. One-line form: `h => { name: }` raises, `h in { name: }` returns a boolean.

  </details>

- [ ] **15.** Keyword args, `**opts`, and the Ruby 3 hash/kwarg split.

  <details><summary>Answer</summary>

  Ruby 3 separates positional hashes from keywords: `f(opts)` no longer fills keywords, you need `f(**opts)`. Required keyword `def f(name:)` raises ArgumentError when missing. `**opts` collects the rest; `**nil` (3.4) declares a method accepts no keywords. `...` forwards everything.

  </details>

- [ ] **16.** `# frozen_string_literal: true`: what changes?

  <details><summary>Answer</summary>

  Every string literal in the file is frozen, so `s << "x"` raises FrozenError; use `+""`, `String.new`, or `dup` for a mutable buffer. Saves allocations and stops accidental mutation of shared constants. Ruby 3.4 warns on mutation of literals in files without the comment ("chilled strings") when deprecation warnings are on.

  </details>

- [ ] **17.** `dup` vs `clone`?

  <details><summary>Answer</summary>

  Both are shallow copies. `clone` keeps frozen state and singleton methods; `dup` drops both. `clone(freeze: false)` for an unfrozen copy. Neither copies nested objects: use `Marshal.load(Marshal.dump(o))` or build a `deep_dup`.

  </details>

- [ ] **18.** `==` vs `eql?` vs `equal?`, and why `hash`?

  <details><summary>Answer</summary>

  `==` is value equality you define. `eql?` is strict value equality used by Hash lookup (`1 == 1.0` true, `1.eql?(1.0)` false). `equal?` is identity, never override. If you define `eql?` you must define `hash` consistently or Hash keys and `uniq` break. `Data` and `Struct` do all three for you.

  </details>

- [ ] **19.** Exception hierarchy: where do `StandardError`, `Timeout::Error`, `Interrupt`, `NoMemoryError` sit?

  <details><summary>Answer</summary>

  `Exception` > `StandardError` (what bare `rescue` catches: ArgumentError, RuntimeError, IOError, Timeout::Error, JSON::ParserError...), and siblings outside it: `SignalException` > `Interrupt`, `SystemExit`, `NoMemoryError`, `ScriptError` > `LoadError`/`NotImplementedError`. `rescue Exception` eats Ctrl-C and `exit`, so a worker cannot shut down: never do it in library code.

  </details>

- [ ] **20.** `retry`, `ensure`, `else` in a `begin` block.

  <details><summary>Answer</summary>

  `retry` inside `rescue` re-runs the `begin` body; count attempts yourself. `else` runs when nothing was raised. `ensure` always runs and does not change the return value unless you write an explicit `return` in it (don't). Methods and blocks (`do ... rescue ... end`, 2.6+) are implicit `begin`.

  </details>

- [ ] **21.** Custom exceptions: how, and what to carry?

  <details><summary>Answer</summary>

  ```ruby
  class HelperSubprocessFailed < StandardError
    attr_reader :error_class

    def initialize(message:, error_class:)
      super(message)
      @error_class = error_class
    end
  end
  ```

  One base error per library (`DependabotError < StandardError`), typed subclasses for callers to branch on, context in readers not in the message string, and never a secret in the message. `raise Klass, "msg"` vs `raise Klass.new(...)` when the constructor has keywords. `e.cause` is set automatically when raising inside a rescue.

  </details>

- [ ] **22.** `method_missing` and friends.

  <details><summary>Answer</summary>

  Define `method_missing(name, *args, &blk)` and call `super` for names you don't handle, plus `respond_to_missing?(name, include_private = false)` so `respond_to?` and `method(:x)` work. Prefer `define_method` in a loop at class load: faster, discoverable, works with Sorbet. `public_send` over `send` to respect visibility.

  </details>

- [ ] **23.** `Set`: when, and what does it need from the elements?

  <details><summary>Answer</summary>

  Membership and dedup in O(1): `require "set"` is no longer needed (autoloaded since 3.2). Needs consistent `eql?`/`hash`. `Set#add?` returns nil when already present, handy for "seen" checks. Sorbet type: `T::Set[String]`.

  </details>

- [ ] **24.** `Hash#fetch` vs `[]`, default values and default procs.

  <details><summary>Answer</summary>

  `h[:k]` returns nil (or the default) silently; `h.fetch(:k)` raises KeyError, `fetch(:k, default)` or `fetch(:k) { compute }`. `Hash.new([])` shares one array across keys (classic bug); use `Hash.new { |h, k| h[k] = [] }`. `dig` for nested, `to_h { }` and `transform_values` for reshaping, `except`/`slice` for subsets.

  </details>

- [ ] **25.** `Gem::Version` and `Gem::Requirement` in 4 lines.

  <details><summary>Answer</summary>

  `Gem::Version.new("1.2.0.rc1") < Gem::Version.new("1.2.0")` is true; `.prerelease?`, `.segments`, `.bump` (drops last segment and increments), `.release` (strips pre-release), `.canonical_segments`. `Gem::Requirement.new("~> 1.2", ">= 1.2.3").satisfied_by?(v)`; `.requirements` gives `[[op, version], ...]`; `Gem::Requirement.parse("~> 1.2")` returns `["~>", Gem::Version]`. dependabot-core subclasses both (`Dependabot::Version < Gem::Version`).

  </details>

- [ ] **26.** Shelling out: backticks vs `system` vs `Open3.capture3`.

  <details><summary>Answer</summary>

  Backticks return stdout only and go through a shell when the string has metacharacters. `system` returns true/false/nil and inherits stdio. `Open3.capture3("cmd", "arg1", "arg2", stdin_data: json, chdir: dir)` returns `[stdout, stderr, status]`, no shell when given an argv list, so no injection. Add `Timeout.timeout` or `Process.spawn` + `Process.kill` for a deadline. Pass secrets via `env` hash as the first argument, not argv.

  </details>

- [ ] **27.** `JSON.parse` options you should know.

  <details><summary>Answer</summary>

  `JSON.parse(str, symbolize_names: true)` for symbol keys; it raises `JSON::ParserError` (a StandardError) on bad input, so rescue it specifically. `JSON.generate`/`to_json`; `JSON.pretty_generate` for fixtures. Never `JSON.load` on untrusted input (it can create objects via `json_class`; `create_additions` defaults off in modern versions but `parse` is the safe habit).

  </details>

- [ ] **28.** Format a string three ways.

  <details><summary>Answer</summary>

  Interpolation `"#{a}"`; `format("%05.2f %s", 3.14159, "x")` or `"%s=%d" % [k, v]`; `rjust/ljust/center` for columns. Heredoc `<<~TXT` strips leading indentation.

  </details>

- [ ] **29.** `freeze` on constants: what does it protect and what doesn't it?

  <details><summary>Answer</summary>

  `LIST = %w[a b].freeze` stops `<<`, not reassignment (constants warn on reassignment, don't raise) and not nested elements: `LIST.first << "x"` works unless the strings are frozen too (frozen_string_literal does that). Use `.map(&:freeze).freeze` or `Ractor.make_shareable` for deep freezing.

  </details>

- [ ] **30.** GC and allocation basics: what makes Ruby code slow?

  <details><summary>Answer</summary>

  Allocations. Every string literal (unless frozen), array, hash, block-to-proc conversion, and `map` chain allocates; GC is generational mark-and-sweep with incremental marking. Hot-path fixes: freeze literals, `each` instead of `map.each`, `filter_map`, symbols for fixed keys, avoid `send` and `method_missing`. Measure with `benchmark-ips`, `stackprof` (dry-run.rb has `--profile`), `ObjectSpace.count_objects` or `memory_profiler`.

  </details>

- [ ] **31.** GVL: so threads are useless?

  <details><summary>Answer</summary>

  The GVL lets one thread run Ruby code at a time, but it is released during blocking I/O, so threads help for network and subprocess waits (that is how a worker can wait on several helpers), not for CPU work. CPU parallelism needs processes (`fork`, Puma workers) or Ractors. Threads still need `Mutex` around shared state: `||=` and `Hash` mutation are not atomic.

  </details>

- [ ] **32.** Fiber vs Thread vs Ractor in one line each.

  <details><summary>Answer</summary>

  - Fiber: cooperative, one at a time, you `resume`/`Fiber.yield`; the base of Enumerator and of the 3.x fiber scheduler (Async gem).
  - Thread: pre-emptive, GVL-bound, I/O parallel.
  - Ractor: isolated actor with true parallelism, only shareable (frozen) objects cross, still experimental in practice.

  </details>

- [ ] **33.** `Mutex`, `Queue`, `Concurrent::Map`: which for what?

  <details><summary>Answer</summary>

  `Mutex#synchronize` around check-then-act on shared state; `Thread::Queue` (and `SizedQueue` for backpressure) for producer/consumer, `pop` blocks; `Monitor` when re-entrancy is needed; `concurrent-ruby` for maps, futures and thread pools. `Timeout.timeout` is unsafe around mutexes (raises inside critical sections).

  </details>

- [ ] **34.** `require` vs `require_relative` vs `autoload` vs Zeitwerk.

  <details><summary>Answer</summary>

  `require "x"` searches `$LOAD_PATH` (gems); `require_relative "x"` is relative to the current file, use it inside a project. `autoload :Foo, "foo"` loads on first constant reference. Zeitwerk (Rails 6+) maps file paths to constant names and autoloads/reloads, so you stop writing requires in app code. dependabot-core uses explicit `require` trees per gem.

  </details>

- [ ] **35.** `attr_reader` and visibility: `private attr_reader`, `protected`, `private_constant`.

  <details><summary>Answer</summary>

  `private attr_reader :x` works (3.0+ returns the symbol array). `private` methods can be called with implicit receiver or `self.` (2.7+); `protected` allows calls from instances of the same class, useful in `<=>`. `private_constant :Helper` hides a nested class. `private_class_method :new` for factories.

  </details>

- [ ] **36.** Memoization: `@x ||= compute` pitfalls.

  <details><summary>Answer</summary>

  Re-computes whenever the value is nil or false, so booleans and nilable lookups re-run every call (the bug in Review Room 01). Use `return @x if defined?(@x); @x = compute`, or `@x = T.let(@x, T.nilable(String))` plus `defined?` in Sorbet strict code. Not thread-safe without a Mutex.

  </details>

- [ ] **37.** `Object#then`/`yield_self`, `tap`, safe navigation `&.`.

  <details><summary>Answer</summary>

  `x.then { |v| f(v) }` pipes a value; `tap` yields and returns the receiver (debugging, builders). `a&.b` returns nil when `a` is nil, but `a&.b.c` still fails if `b` is nil: chain every link or use `dig`.

  </details>

- [ ] **38.** Symbols vs strings: when do symbols leak memory?

  <details><summary>Answer</summary>

  Symbols are interned, fast to compare, ideal for fixed keys and enum-like values. Dynamic symbols (`str.to_sym`) have been GC-able since 2.2, so the classic leak is gone, but converting user input to symbols still invites `NoMethodError` surprises; keep external data as strings or validate against a whitelist.

  </details>

- [ ] **39.** `ObjectSpace`, `binding.irb`, `pp`, `caller`: debugging tools you actually use.

  <details><summary>Answer</summary>

  `binding.irb` (or `debugger` with the debug gem) drops a REPL in place; `pp obj` pretty prints; `caller(1, 5)` shows the stack; `obj.method(:x).source_location` finds where a method lives; `Klass.instance_method(:x).owner` says which module won the lookup. `ObjectSpace.each_object(Klass).count` for leaks, rarely.

  </details>

- [ ] **40.** Numeric gotchas: integer division, `Float` equality, `BigDecimal`, `Rational`. Ranges and endless ranges, `step`, `cover?` vs `include?`.

  <details><summary>Answer</summary>

  `7 / 2 == 3`; use `fdiv` or `7.0 / 2`. Never compare floats with `==` for money; use integers in minor units or `BigDecimal("0.1")` (string, never float, constructor). `Integer` is arbitrary precision. `round(half: :even)` exists. `Comparable#clamp` for ranges.

  `(1..)` endless, `(..5)` beginless (3.0 syntax in 2.7+). `cover?` compares endpoints (fast, works on Version objects); `include?` iterates for non-numeric ranges. `1.step(10, 3)`, `(1..10) % 3` produce arithmetic sequences. `Range#===` is what `case` uses, so `when 200..299` works for status codes.

  </details>

### Part B: RSpec and testing the dependabot-core way

- [ ] `let` vs `let!` vs `subject` vs `before`.

  <details><summary>Answer</summary>

  `let` is lazy and memoised per example; `let!` forces evaluation before each example (use when the side effect matters, e.g. a WebMock stub); `subject { described_class.new(...) }` names the object under test, `is_expected.to` reads from it; `before` for setup with side effects and no return value you need. Prefer `let` plus overrides in nested `context` blocks: that is the dependabot-core spec shape (`let(:dependency_files)`, `let(:credentials)`, overridden per context).

  </details>

- [ ] `described_class` and why.

  <details><summary>Answer</summary>

  Refers to the class passed to the outer `RSpec.describe`, so renames and copy-paste between ecosystems don't leave the wrong constant behind. Rubocop-rspec enforces it in dependabot-core.

  </details>

- [ ] `double` vs `instance_double` vs `spy`.

  <details><summary>Answer</summary>

  `double("name", method: value)` accepts anything you stub, so it drifts from the real interface. `instance_double(Klass, method: value)` verifies the method exists with that arity on Klass (verifying double): the default choice. `class_double` for class methods, `spy` for "assert it was called" after the fact (`have_received`). Keep real objects for value types (Version, Requirement).

  </details>

- [ ] Assert an error with class and message.

  <details><summary>Answer</summary>

  ```ruby
  expect { subject.run }.to raise_error(Dependabot::DependencyFileNotResolvable, /could not find compatible versions/)
  ```

  Add a block for attributes:

  ```ruby
  raise_error(HelperSubprocessFailed) { |e| expect(e.error_class).to eq("ETIMEDOUT") }
  ```

  Never `raise_error` with no class: it matches everything.

  </details>

- [ ] `change { }.by`, `.from.to`, and `aggregate_failures`.

  <details><summary>Answer</summary>

  `expect { store.apply(entry) }.to change { store.count }.by(1)`; `.from("1.0").to("1.1")` for before/after. `aggregate_failures do ... end` (or the `:aggregate_failures` metadata) reports all failed expectations in an example instead of stopping at the first: good for checking several fields of one updated file.

  </details>

- [ ] Shared examples and shared contexts.

  <details><summary>Answer</summary>

  `RSpec.shared_examples "a file fetcher" do |required|` ... `it_behaves_like "a file fetcher", %w[Gemfile]`: reuse behaviour specs across ecosystems. `shared_context "with a lockfile"` + `include_context` for shared `let`s. Keep them in `spec/support` and require from spec_helper.

  </details>

- [ ] A custom matcher in 5 lines.

  <details><summary>Answer</summary>

  ```ruby
  RSpec::Matchers.define :be_version do |expected|
    match { |actual| Gem::Version.new(actual.to_s) == Gem::Version.new(expected) }
    failure_message { |actual| "expected #{actual} to equal version #{expected}" }
  end
  expect(checker.latest_version).to be_version("2.0.0")
  ```

  </details>

- [ ] WebMock: stub a registry call and assert it happened.

  <details><summary>Answer</summary>

  ```ruby
  stub_request(:get, "https://rubygems.org/api/v1/versions/rails.json")
    .with(headers: { "Authorization" => "Bearer tok" })
    .to_return(status: 200, body: fixture("rubygems_responses", "versions-rails.json"), headers: { "Content-Type" => "application/json" })
  expect(WebMock).to have_requested(:get, %r{/versions/rails\.json}).once
  ```

  Unstubbed requests raise, so tests cannot leak to the network. Stub a 403 or a timeout (`.to_timeout`) for error paths.

  </details>

- [ ] VCR as dependabot-core uses it.

  <details><summary>Answer</summary>

  `common/spec/spec_helper.rb:90-91`: `VCR.configure` with `cassette_library_dir = "spec/fixtures/vcr_cassettes"`; auth headers and tokens are filtered before writing (`spec_helper.rb:110`); record mode is `:none` by default and `VCR=all` re-records (`spec_helper.rb:117-122`). An example wraps real HTTP in `VCR.use_cassette("name") { ... }`; the cassette is a YAML of request/response pairs. When an API changes, re-record with a real token and review the diff for leaked secrets.

  </details>

- [ ] Fixtures: how specs get Gemfiles.

  <details><summary>Answer</summary>

  `bundler/spec/fixtures/projects/<name>/Gemfile{,.lock}` plus `rubygems_responses/`; a helper builds `Dependabot::DependencyFile.new(name:, content:)` from them. Add a fixture per bug report, named after the issue, and keep it minimal: the smallest Gemfile that reproduces.

  </details>

- [ ] Running one spec, one example, and seeing why it is slow.

  <details><summary>Answer</summary>

  `bundle exec rspec path/spec.rb:42`; `-e "latest_version"` by description; `--only-failures` after a run with `example_status_persistence_file_path`; `--profile 10` lists the slowest examples; `--seed 1234` reproduces order-dependent failures; `--fail-fast`. In dependabot-core: `bin/test bundler spec/dependabot/bundler/file_updater_spec.rb` inside Docker.

  </details>

### Part C: 20 katas

Prompt first, then the answer. Time box 5-10 minutes each; type it, don't read it.

- [ ] **1.** Sort version strings with pre-releases: `%w[1.0.0.rc1 1.0.0 0.9 1.10 1.2]`.

  <details><summary>Answer</summary>

  ```ruby
  versions.sort_by { Gem::Version.new(_1) }
  # or by hand:
  key = ->(s) { s.split(".").map { |p| p.match?(/\A\d+\z/) ? [1, p.to_i] : [0, p] } }
  versions.sort_by(&key)   # [0, "rc1"] sorts before [1, n]; pad shorter with [1, 0] if you need "1.0" == "1.0.0"
  ```

  Expected: 0.9, 1.0.0.rc1, 1.0.0, 1.2, 1.10.

  </details>

- [ ] **2.** Parse `"~> 2.3, >= 2.3.1"` into `[[op, Version], ...]` and check a version.

  <details><summary>Answer</summary>

  ```ruby
  OPS = %w[~> >= <= != = > <].freeze
  def parse(req)
    req.split(",").map do |part|
      op, ver = part.strip.match(/\A(#{OPS.map { Regexp.escape(_1) }.join("|")})?\s*(.+)\z/).captures
      [op || "=", Gem::Version.new(ver)]
    end
  end
  def satisfied?(reqs, v)
    reqs.all? do |op, r|
      case op
      when "~>" then v >= r && v.release < r.bump
      when "=" then v == r
      when "!=" then v != r
      else v.public_send(op, r)
      end
    end
  end
  ```

  </details>

- [ ] **3.** Topological sort of `{a: [:b, :c], b: [:c], c: []}` with cycle detection.

  <details><summary>Answer</summary>

  ```ruby
  def topo(graph)
    state = Hash.new(:new)   # :new, :visiting, :done
    order = []
    visit = lambda do |n|
      case state[n]
      when :done then return
      when :visiting then raise ArgumentError, "cycle at #{n}"
      end
      state[n] = :visiting
      graph.fetch(n, []).each { visit.(_1) }
      state[n] = :done
      order << n
    end
    graph.each_key { visit.(_1) }
    order   # dependencies first: [:c, :b, :a]
  end
  ```

  </details>

- [ ] **4.** LRU cache with capacity, O(1), using Hash insertion order.

  <details><summary>Answer</summary>

  ```ruby
  class LRU
    def initialize(cap) = (@cap, @h = cap, {})
    def get(k)
      return nil unless @h.key?(k)
      @h[k] = @h.delete(k)   # move to end
    end
    def put(k, v)
      @h.delete(k)
      @h[k] = v
      @h.shift if @h.size > @cap   # evicts oldest (first inserted)
    end
  end
  ```

  Ruby Hash preserves insertion order; delete+reinsert moves to the end; `shift` pops the head.

  </details>

- [ ] **5.** Group anagrams.

  <details><summary>Answer</summary>

  ```ruby
  words.group_by { _1.chars.sort.join }.values
  ```

  Or `group_by { _1.chars.tally }` to avoid the sort; Hash keys with equal `tally` hashes are equal.

  </details>

- [ ] **6.** Merge overlapping intervals `[[1,3],[2,6],[8,10],[9,12]]`.

  <details><summary>Answer</summary>

  ```ruby
  def merge(iv)
    iv.sort_by(&:first).each_with_object([]) do |(s, e), out|
      if out.any? && s <= out.last[1]
        out.last[1] = [out.last[1], e].max
      else
        out << [s, e]
      end
    end
  end  # [[1,6],[8,12]]
  ```

  </details>

- [ ] **7.** Flatten a nested hash to dotted keys.

  <details><summary>Answer</summary>

  ```ruby
  def flatten_keys(h, prefix = nil, out = {})
    h.each do |k, v|
      key = [prefix, k].compact.join(".")
      v.is_a?(Hash) ? flatten_keys(v, key, out) : out[key] = v
    end
    out
  end
  flatten_keys({ a: { b: 1, c: { d: 2 } }, e: 3 })  # {"a.b"=>1, "a.c.d"=>2, "e"=>3}
  ```

  </details>

- [ ] **8.** Parse a `KEY=VALUE` env file: comments, blank lines, quoted values, `export` prefix.

  <details><summary>Answer</summary>

  ```ruby
  def parse_env(text)
    text.each_line.filter_map do |line|
      line = line.strip
      next if line.empty? || line.start_with?("#")
      m = line.match(/\A(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)=(.*)\z/) or next
      k, v = m.captures
      v = v.strip
      v = v[1..-2] if v.length >= 2 && (v.start_with?('"') && v.end_with?('"') || v.start_with?("'") && v.end_with?("'"))
      [k, v]
    end.to_h
  end
  ```

  </details>

- [ ] **9.** `with_retries(attempts: 3, base: 0.1, only: [IOError])` taking a block, with jittered exponential backoff and an injected sleeper.

  <details><summary>Answer</summary>

  ```ruby
  def with_retries(attempts: 3, base: 0.1, cap: 5.0, only: [StandardError], sleeper: method(:sleep), rng: Random.new)
    tries = 0
    loop do
      tries += 1
      return yield(tries)
    rescue *only => e
      raise if tries >= attempts
      sleeper.call(rng.rand * [cap, base * 2**(tries - 1)].min)   # full jitter
    end
  end
  ```

  Points to say: retry only listed errors; cap; jitter; never sleep in a job, re-enqueue with a delay instead.

  </details>

- [ ] **10.** Fix this memoization so it caches `false`: `def admin? = @admin ||= compute_admin`.

  <details><summary>Answer</summary>

  ```ruby
  def admin?
    return @admin if defined?(@admin)
    @admin = compute_admin
  end
  ```

  Sorbet strict version: declare `@admin = T.let(nil, T.nilable(T::Boolean))` in `initialize` and keep the `defined?` guard or use `@admin.nil?` as the sentinel.

  </details>

- [ ] **11.** `deep_merge(a, b)` where b wins and nested hashes merge.

  <details><summary>Answer</summary>

  ```ruby
  def deep_merge(a, b)
    a.merge(b) { |_k, x, y| x.is_a?(Hash) && y.is_a?(Hash) ? deep_merge(x, y) : y }
  end
  ```

  `Hash#merge` with a block receives (key, old, new) on conflicts only.

  </details>

- [ ] **12.** Top-k word frequency from text, ties by word.

  <details><summary>Answer</summary>

  ```ruby
  text.downcase.scan(/[a-z']+/).tally.sort_by { |w, c| [-c, w] }.first(k)
  ```

  Or `.max_by(k) { |w, c| [c, w.each_byte.map { -_1 }] }`; sort_by with a composite key reads better.

  </details>

- [ ] **13.** Parse the `specs:` block of a `Gemfile.lock` into `{name => version}` (top level only, ignore indented transitive requirements).

  <details><summary>Answer</summary>

  ```ruby
  def lock_specs(text)
    in_specs = false
    text.each_line.each_with_object({}) do |line, h|
      if line.strip == "specs:" then in_specs = true; next end
      next unless in_specs
      break h if line.strip.empty? || line.match?(/\A\S/)   # next section (PLATFORMS, DEPENDENCIES)
      if (m = line.match(/\A {4}(\S+) \(([^)]+)\)/))   # exactly 4 spaces = a spec; 6 = its dependency
        h[m[1]] = m[2]
      end
    end
  end
  ```

  Format:

  ```
  GEM
    remote:
    specs:
      rails (7.1.3)
        actionpack (= 7.1.3)
  ```

  Platform suffixes like `nokogiri (1.16.0-arm64-darwin)` need a split on `-` if you want the bare version.

  </details>

- [ ] **14.** Integer to Roman and back.

  <details><summary>Answer</summary>

  ```ruby
  ROMAN = { 1000=>"M", 900=>"CM", 500=>"D", 400=>"CD", 100=>"C", 90=>"XC", 50=>"L", 40=>"XL", 10=>"X", 9=>"IX", 5=>"V", 4=>"IV", 1=>"I" }.freeze
  def to_roman(n) = ROMAN.each_with_object(+"") { |(v, s), out| (q, n = n.divmod(v)); out << s * q }
  def from_roman(s)
    vals = ROMAN.invert
    s.chars.map { vals.fetch(_1) }.each_cons(2).sum { |a, b| a < b ? -a : a } + vals.fetch(s[-1])
  end
  ```

  </details>

- [ ] **15.** Balanced brackets `"{[()]}"`.

  <details><summary>Answer</summary>

  ```ruby
  PAIRS = { ")" => "(", "]" => "[", "}" => "{" }.freeze
  def balanced?(s)
    stack = []
    s.each_char do |c|
      if PAIRS.value?(c) then stack << c
      elsif PAIRS.key?(c) then return false unless stack.pop == PAIRS[c]
      end
    end
    stack.empty?
  end
  ```

  </details>

- [ ] **16.** Run-length encode `"aaabccdddd"` into `"a3bc2d4"`, and decode.

  <details><summary>Answer</summary>

  ```ruby
  def rle(s) = s.chars.chunk_while { _1 == _2 }.map { |run| run.size > 1 ? "#{run[0]}#{run.size}" : run[0] }.join
  def unrle(s) = s.scan(/(\D)(\d*)/).map { |c, n| c * (n.empty? ? 1 : n.to_i) }.join
  ```

  </details>

- [ ] **17.** Binary search for the highest version `<= target` in a sorted array of `Gem::Version`.

  <details><summary>Answer</summary>

  ```ruby
  def highest_at_most(sorted, target)
    i = sorted.bsearch_index { |v| v > target }   # first element above target (find-minimum mode)
    i.nil? ? sorted.last : (i.zero? ? nil : sorted[i - 1])
  end
  ```

  `bsearch` find-minimum mode wants a block that is false then true across the array.

  </details>

- [ ] **18.** Chunk log lines by minute: `"2026-11-05T14:03:17Z msg"` into `{ "2026-11-05T14:03" => [lines] }`.

  <details><summary>Answer</summary>

  ```ruby
  lines.group_by { _1[0, 16] }   # when the timestamp is a fixed-width prefix
  # or robustly:
  lines.group_by { |l| Time.iso8601(l.split(" ", 2).first).strftime("%Y-%m-%dT%H:%M") }   # require "time"
  ```

  `chunk_while` instead of `group_by` if input is already ordered and you want consecutive runs only.

  </details>

- [ ] **19.** Dedupe preserving first occurrence, by a key.

  <details><summary>Answer</summary>

  ```ruby
  deps.uniq { |d| d.name.downcase }   # uniq keeps the first, in order
  # manual: seen = Set.new; deps.select { seen.add?(_1.name.downcase) }
  ```

  </details>

- [ ] **20.** A `Money` value object: integer minor units + currency, `Comparable`, `+`, hashable, refuses mixed currencies.

  <details><summary>Answer</summary>

  ```ruby
  class Money
    include Comparable
    attr_reader :cents, :currency
    def initialize(cents, currency)
      raise ArgumentError, "integer cents" unless cents.is_a?(Integer)
      @cents, @currency = cents, currency.to_s.upcase.freeze
      freeze
    end
    def <=>(o) = same?(o) ? cents <=> o.cents : nil
    def +(o) = (same!(o); Money.new(cents + o.cents, currency))
    def eql?(o) = o.is_a?(Money) && o.cents == cents && o.currency == currency
    def hash = [cents, currency].hash
    def to_s = format("%.2f %s", cents / 100.0, currency)
    private
    def same?(o) = o.is_a?(Money) && o.currency == currency
    def same!(o) = same?(o) || raise(ArgumentError, "currency mismatch")
  end
  ```

  Comparable's `==` comes from `<=>`; `eql?`/`hash` make it a Hash key. `Data.define(:cents, :currency)` gives most of this for free; the hand version shows you know what it generates.

  </details>

### Part D: Ruby 3.3 / 3.4 notes

- [ ] What changed that you might type live?

  <details><summary>Answer</summary>

  - **3.4: `it`** as the implicit single block parameter: `arr.map { it.name }`, alongside numbered `_1`. Don't mix them in one block.
  - **3.4: Prism** is the default parser (the clone's dry-run.rb and your `ruby -v` show `+PRISM`). Error messages are better; behaviour is the same for normal code.
  - **3.4: chilled string literals**: mutating a literal in a file without `frozen_string_literal` emits a deprecation warning (visible with `-W:deprecated`), on the way to frozen-by-default.
  - **3.4: `**nil`** in a parameter list means "no keywords accepted"; `Hash#inspect` now prints `{name: "x"}` and `{"k" => 1}` with spaces around `=>`, so fixture diffs may change (checked on 3.4.10: `{a: 1, "k" => 2}`).
  - **3.3**: performance release: YJIT more mature (still opt-in with `--yjit` or `RUBY_YJIT_ENABLE=1`, unverified whether any distro enables it by default), M:N thread scheduler for Ractors, `Range#reverse_each`, `Array#pack` buffer keyword.
  - **3.2**: `Data.define`, `Set` autoloaded, anonymous rest/kwrest forwarding (`def f(*, **) = g(*, **)`), WASI build.
  - **Bundler**: Bundler jumped from 2.x to 4.0 to align with RubyGems; there is no Bundler 3. dependabot-core keeps a `v2` and a `v4` helper tree for that reason (`bundler/lib/dependabot/bundler/helpers.rb:12-17`).

  Say "I'd check the NEWS file" for anything beyond these; guessing version numbers out loud is worse than not knowing.

  </details>
