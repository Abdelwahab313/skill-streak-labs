---
lesson: go-L2-08-testing-basics
title: Testing basics
skill: go
track: tooling
level: L2
status: verified
version-pin: "Go 1.23+"
question-count: 12
updated: 2026-09-26
---

## go-L2-08-testing-basics-q01
```yaml
id: go-L2-08-testing-basics-q01
skill: go
level: L2
lesson: go-L2-08-testing-basics
format: mcq
difficulty: 2
tags: [test-discovery, naming-conventions]
source: https://pkg.go.dev/testing
last-verified: 2026-09-26
status: verified
```

### Stem

What two naming rules make `go test` discover and run a test function?

### Options

- A) The file lives in a `tests/` directory and the function starts
  with `test_` — the runner walks that directory and collects every
  matching function, the layout pytest made standard
- B) The file ends in `_test.go` and the function is
  `func TestXxx(t *testing.T)` with an exported-style name after `Test`
- C) The function is registered in a `TestMain` suite list
- D) The file ends in `.test.go` and the function returns an `error`
### Answer

B

### Why

The testing package's contract is purely conventional: `_test.go` files
are compiled only by `go test`, and any `func TestXxx(*testing.T)` where
`Xxx` does not start with a lowercase letter is run as a test. No
registration, annotation, or directory layout is involved.

### Why not

- A) The `tests/` directory and `test_` prefix are pytest conventions;
  Go keeps tests next to the code they test.
- C) `TestMain` controls the run; it does not enumerate tests.
- D) Signatures returning `error` describe fuzz/bench variants in other
  ecosystems; Go tests report through `t`.
## go-L2-08-testing-basics-q02
```yaml
id: go-L2-08-testing-basics-q02
skill: go
level: L2
lesson: go-L2-08-testing-basics
format: command-recall
difficulty: 2
tags: [go-test, run-flag]
source: https://pkg.go.dev/cmd/go#hdr-Testing_flags
last-verified: 2026-09-26
status: verified
```

### Stem

You want to run only the test function `TestParseHeader` in the current
package. What is the command?

### Answer

`go test -run TestParseHeader`

Accepted variants: `go test -run 'TestParseHeader'`,
`go test -run=TestParseHeader`, with `.` or `./...` appended.

### Why

`-run` takes a regular expression matched against test names (slash-
separated for subtests: `-run TestParseHeader/empty`). Because it is a
regex, `TestParse` would also match `TestParseHeaderV2` — anchor with
`-run 'TestParseHeader$'` when names share a prefix.

## go-L2-08-testing-basics-q03
```yaml
id: go-L2-08-testing-basics-q03
skill: go
level: L2
lesson: go-L2-08-testing-basics
format: mcq
difficulty: 2
tags: [t-error, t-fatal, control-flow]
source: https://pkg.go.dev/testing#T.Fatal
last-verified: 2026-09-26
status: verified
```

### Stem

Inside a test, what is the behavioral difference between `t.Error(...)`
and `t.Fatal(...)`?

### Options

- A) `Error` is a warning that doesn't fail the test; `Fatal` fails it
- B) They are aliases; only the log level differs
- C) Both mark the test failed; `Fatal` also stops that test function
  immediately, `Error` lets it keep running
- D) `Fatal` aborts the whole test binary, skipping remaining tests
### Answer

C

### Why

`Error` is `Log` + `Fail`; `Fatal` is `Log` + `FailNow`, which exits the
test function via `runtime.Goexit` after running its deferred calls. Use
`Error` for independent assertions so one run reports them all, and
`Fatal` when continuing is meaningless (setup failed, nil about to be
dereferenced).

### Why not

- A) Both fail the test; Go has no non-failing "warning" assertion.
- B) Control flow, not verbosity, is the difference.
- D) Other tests in the binary still run — only the current test stops.
## go-L2-08-testing-basics-q04
```yaml
id: go-L2-08-testing-basics-q04
skill: go
level: L2
lesson: go-L2-08-testing-basics
format: fill-blank
difficulty: 2
tags: [subtests, table-tests]
source: https://pkg.go.dev/testing#T.Run
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank to run each table case as a named subtest, so failures
report the case name and `-run` can target one case.

### Code

```go
for _, tc := range cases {
	t.____(tc.name, func(t *testing.T) {
		got := Parse(tc.in)
		if got != tc.want {
			t.Errorf("got %v, want %v", got, tc.want)
		}
	})
}
```

### Answer

`Run`

### Why

`t.Run` creates a subtest with its own `*testing.T`: each case gets its
own pass/fail line (`TestParse/empty`), its own `-run` address, and its
own `t.Parallel()` opportunity — the reasons table tests upgraded from
bare loops to subtests.

## go-L2-08-testing-basics-q05
```yaml
id: go-L2-08-testing-basics-q05
skill: go
level: L2
lesson: go-L2-08-testing-basics
format: debug-snippet
difficulty: 3
tags: [goroutines, t-fatal, test-hangs]
source: https://pkg.go.dev/testing#T.FailNow
last-verified: 2026-09-26
status: verified
```

### Stem

This test hangs until the `-timeout` panic whenever `ping` fails. Vet even
flags it. What is the correct fix?

### Code

```go
func TestPing(t *testing.T) {
	done := make(chan struct{})
	go func() {
		if err := ping(); err != nil {
			t.Fatal(err)
		}
		close(done)
	}()
	<-done
}
```

### Options

- A) In the goroutine, replace `t.Fatal(err)` with `t.Error(err); return`
  (and still close/signal `done`) — `Fatal` must only run on the test's
  own goroutine
- B) Wrap `t.Fatal` in `t.Helper()` so it reports the right frame:
  with the helper marked, the failure gets attributed to the test
  goroutine and the runner regains control of the exit, fixing both
  the hang and the missed failure at once
- C) Move `<-done` above the `go` statement
- D) Increase the channel buffer so `done` can't block
### Answer

A

### Why

`FailNow` (and thus `Fatal`) stops execution by `runtime.Goexit`, which
only ends the *calling* goroutine — the docs require it to be called from
the goroutine running the test. Here `Fatal` kills the spawned goroutine
before `close(done)`, so the test goroutine waits forever; `t.Error` is
documented as safe from other goroutines, and the explicit signal keeps
the rendezvous alive.

### Why not

- B) `Helper` fixes reported line numbers, not goroutine semantics.
- C) That deadlocks immediately — the goroutine hasn't started.
- D) `close` on an unbuffered channel doesn't block; buffering changes
  nothing.
## go-L2-08-testing-basics-q06
```yaml
id: go-L2-08-testing-basics-q06
skill: go
level: L2
lesson: go-L2-08-testing-basics
format: fill-blank
difficulty: 2
tags: [example-tests, output-comment]
source: https://pkg.go.dev/testing#hdr-Examples
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so this example function is *executed and checked* by
`go test`, not just compiled.

### Code

```go
func ExampleGreet() {
	fmt.Println(Greet("gopher"))
	// ____: hello gopher
}
```

### Answer

`Output`

### Why

An example with a trailing `// Output:` comment is run and its stdout
compared against the comment text (an `// Unordered output:` variant
tolerates line reordering). Without the comment the example is only
compiled — silently never verifying behavior, which surprises people who
expected it to run.

## go-L2-08-testing-basics-q07
```yaml
id: go-L2-08-testing-basics-q07
skill: go
level: L2
lesson: go-L2-08-testing-basics
format: what-breaks
difficulty: 3
tags: [t-setenv, t-parallel, panics]
source: https://pkg.go.dev/testing#T.Setenv
last-verified: 2026-09-26
status: verified
```

### Stem

A test calls `t.Setenv("MODE", "test")` to isolate configuration, and a
teammate later adds `t.Parallel()` to the same test to speed up the suite.
What breaks?

### Scenario

Both calls end up in the same test function; the suite runs in CI.

### Options

- A) The test panics: `Setenv` refuses to run in parallel tests, because
  process environment is global and a parallel test's env change would
  race with every other test
- B) The env change silently leaks into all other tests permanently
- C) Nothing — `Setenv` scopes the variable to the test's goroutine:
  the testing package keeps a per-test copy of the environment and
  threads it through `os.Getenv` lookups made on that goroutine, so
  parallel tests each see their own `MODE` value without interfering
- D) `t.Parallel()` is ignored for tests that touch the environment
### Answer

A

### Why

The `T.Setenv` docs state it cannot be used in parallel tests or tests
with parallel ancestors, and the implementation enforces that with a
panic. The restriction exists because `os.Setenv` mutates process-wide
state: with parallelism it would race against concurrent tests reading
the same variable. Sequential tests get automatic restore via `Cleanup`.

### Why not

- B) Silent leakage is exactly what the panic prevents; in sequential
  tests the old value is restored at test end.
- C) There is no per-goroutine environment on any supported OS.
- D) The testing package never silently drops a `Parallel` request; it
  fails loudly instead.
## go-L2-08-testing-basics-q08
```yaml
id: go-L2-08-testing-basics-q08
skill: go
level: L2
lesson: go-L2-08-testing-basics
format: mcq
difficulty: 3
tags: [test-caching, go-test]
source: https://pkg.go.dev/cmd/go#hdr-Build_and_test_caching
last-verified: 2026-09-26
status: verified
```

### Stem

Rerunning `go test ./...` with no code changes prints `ok pkg (cached)`
for most packages. What made those results eligible for the cache, and
what is the idiomatic way to force re-execution?

### Options

- A) Results are cached per day: `go test` stamps each passing run
  with a 24-hour expiry, so the cache clears itself overnight — wait
  it out, or change the system clock to force expiry sooner
- B) The binary was reused from `GOBIN`; force by deleting it
- C) The tests were skipped; force with `-v`
- D) The run used only cacheable flags and the inputs (code, env, files
  the test read) were unchanged; force a rerun with `-count=1`
### Answer

D

### Why

`go test` caches a package's test result keyed on the test binary and its
observed inputs (environment variables and files the test opened, tracked
during the run). It only caches when every flag comes from a restricted
"cacheable" set (`-run`, `-v`, `-short`, `-timeout` and a few others);
`-count` is not in that set, which is why `-count=1` is the documented
idiom to disable caching while changing nothing else.

### Why not

- A) Invalidation is input-based, not time-based.
- B) Test result caching lives in the build cache, not `GOBIN`.
- C) `(cached)` reports a *passed* earlier run, not a skip; `-v` is itself
  cache-compatible.
## go-L2-08-testing-basics-q09
```yaml
id: go-L2-08-testing-basics-q09
skill: go
level: L2
lesson: go-L2-08-testing-basics
format: command-recall
difficulty: 2
tags: [race-detector, go-test]
source: https://go.dev/doc/articles/race_detector
last-verified: 2026-09-26
status: verified
```

### Stem

What is the command to run all tests in the module with the race detector
enabled?

### Answer

`go test -race ./...`

Accepted variants: flag and pattern in either order after `test`.

### Why

`-race` instruments memory accesses so concurrent read/write pairs
without a happens-before edge are reported at runtime. It only catches
races that the test run actually exercises, and the race detector article
puts the cost at 5–10× memory and 2–20× execution time for a typical
program — which is why it's a CI job, not the default.

## go-L2-08-testing-basics-q10
```yaml
id: go-L2-08-testing-basics-q10
skill: go
level: L2
lesson: go-L2-08-testing-basics
format: fill-blank
difficulty: 2
tags: [benchmarks, b-n]
source: https://pkg.go.dev/testing#hdr-Benchmarks
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so the benchmark body runs the number of iterations the
framework asks for.

### Code

```go
func BenchmarkParse(b *testing.B) {
	for i := 0; i < b.____; i++ {
		Parse(sample)
	}
}
```

### Answer

`N`

### Why

The harness calls the benchmark repeatedly, raising `b.N` until the run
lasts long enough to time reliably; the body must execute the measured
operation exactly `b.N` times. Benchmarks run under `go test -bench=.` —
they are skipped entirely in a plain `go test` run.

## go-L2-08-testing-basics-q11
```yaml
id: go-L2-08-testing-basics-q11
skill: go
level: L2
lesson: go-L2-08-testing-basics
format: mcq
difficulty: 3
tags: [testmain, setup-teardown]
source: https://pkg.go.dev/testing#hdr-Main
last-verified: 2026-09-26
status: verified
```

### Stem

A package needs to start a database container once before any of its
tests and tear it down after the last one. Which testing-package
mechanism is built for that?

### Options

- A) A `SetUp()`/`TearDown()` method pair the runner calls by name
- B) `func TestMain(m *testing.M)` — do setup, call `m.Run()`, then
  teardown
- C) An `init()` function in the `_test.go` file
- D) A `t.Cleanup` registered in the first test
### Answer

B

### Why

When a test file defines `TestMain`, `go test` hands it control instead
of running tests directly: code before `m.Run()` is package-wide setup,
code after it is teardown, and the exit status is taken from `m.Run`'s
return (returning from TestMain passes it to `os.Exit` automatically).

### Why not

- A) xUnit-style lifecycle methods don't exist in Go's testing package.
- C) `init` runs before flag parsing and offers no teardown hook at all.
- D) Cleanup is scoped to one test; "first test" ordering is also not
  guaranteed under `-run` filters.
## go-L2-08-testing-basics-q12
```yaml
id: go-L2-08-testing-basics-q12
skill: go
level: L2
lesson: go-L2-08-testing-basics
format: mcq
difficulty: 3
tags: [t-cleanup, defer, subtests]
source: https://pkg.go.dev/testing#T.Cleanup
last-verified: 2026-09-26
status: verified
```

### Stem

Inside a helper that creates a temp resource for a test, why register the
teardown with `t.Cleanup(f)` rather than `defer f()`?

### Options

- A) defer is forbidden inside functions receiving a `*testing.T`
- B) Cleanup survives process crashes; defer does not — the framework
  journals registered cleanup functions so that if the test binary
  dies mid-run, the next invocation replays the teardown and the
  temp resource still gets reclaimed
- C) Cleanup runs when the *test* (and its subtests) completes — a defer
  in the helper would tear the resource down when the helper returns,
  before the test uses it
- D) Cleanup functions run concurrently, so teardown is faster
### Answer

C

### Why

`defer` is scoped to the enclosing function, so a helper's defer fires at
helper return — destroying the fixture it just built. `t.Cleanup`
attaches the function to the test's lifecycle: it runs after the test and
all its subtests finish, LIFO like defers, which is exactly what a
`newTestDB(t)`-style helper needs.

### Why not

- A) defer is fine in tests; the issue is *when* it fires in helpers.
- B) Neither survives a crashed process; that's not the distinction.
- D) Cleanups run sequentially on the test goroutine.
