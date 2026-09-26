---
lesson: go-L3-02-context
title: context.Context
skill: go
track: concurrency
level: L3
status: verified
version-pin: "Go 1.23+"
question-count: 12
updated: 2026-09-26
---

## go-L3-02-context-q01
```yaml
id: go-L3-02-context-q01
format: mcq
difficulty: 3
tags: [context-err, deadline, cancellation]
source: https://pkg.go.dev/context#Context
last-verified: 2026-09-26
status: verified
```

### Stem

A context created with `WithTimeout` expires. What does `ctx.Err()` return?

### Options

- A) `context.DeadlineExceeded`
- B) A wrapped `*net.OpError` timeout error
- C) `context.Canceled`
- D) `nil`, because no one called the cancel function
### Answer

A

### Why

`Err` returns "DeadlineExceeded if the context's deadline passed, or
Canceled if the context was canceled for some other reason" —
timeout expiry is the deadline case. After the first non-nil return, `Err`
keeps returning the same error.

### Why not

- B) Network packages may *check* `ctx.Err()`, but the context itself never
  returns transport errors.
- C) `Canceled` is what you get when the `CancelFunc` fires first; a common
  confusion when both a timeout and a manual cancel exist.
- D) Deadline expiry closes `Done` and sets `Err` without anyone calling
  cancel; cancel is for early release.
## go-L3-02-context-q02
```yaml
id: go-L3-02-context-q02
format: predict-output
difficulty: 4
tags: [context-cause, cancellation]
source: https://pkg.go.dev/context#Cause
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```go
package main

import (
	"context"
	"fmt"
)

func main() {
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	fmt.Println(ctx.Err() == context.Canceled)
	fmt.Println(context.Cause(ctx) == context.Canceled)
}
```

### Options

- A) `false` then `true`
- B) `true` then `false`
- C) `true` then `true`
- D) `false` then `false`
### Answer

C

### Why

A plain `WithCancel` cancel sets `Err` to `context.Canceled`, and when no
explicit cause was recorded, `Cause(ctx)` returns the same error as
`ctx.Err()`. Distinct causes only appear with the `*Cause` constructors
(`WithCancelCause`, `WithDeadlineCause`, `WithTimeoutCause`).

### Why not

- A) `cancel()` before `Err()` guarantees the canceled state is visible; there
  is no asynchrony here.
- B) Assumes `Cause` returns nil or something different without an explicit
  cause; it deliberately falls back to `Err`.
- D) Both would be false only if the context were never canceled.
## go-L3-02-context-q03
```yaml
id: go-L3-02-context-q03
format: mcq
difficulty: 4
tags: [context-cause, error-reporting]
source: https://pkg.go.dev/context#WithCancelCause
last-verified: 2026-09-26
status: verified
```

### Stem

Using `ctx, cancel := context.WithCancelCause(parent)`, you call
`cancel(errPaymentDeclined)`. Afterwards, what do `ctx.Err()` and
`context.Cause(ctx)` return, respectively?

### Options

- A) `errPaymentDeclined` and `errPaymentDeclined`
- B) `context.Canceled` and `errPaymentDeclined`
- C) `context.Canceled` and `context.Canceled`
- D) `errPaymentDeclined` and `context.Canceled`
### Answer

B

### Why

`Err()` keeps its fixed vocabulary — `Canceled` or `DeadlineExceeded` — so
existing `errors.Is(err, context.Canceled)` checks keep working. The custom
cause travels on the side and is retrieved with `context.Cause`; it explains
*why* the cancellation happened.

### Why not

- A) If `Err` returned arbitrary errors, every select-on-Done error check in
  existing code would break; the API deliberately avoids that.
- C) Would be true only for a plain `WithCancel`, or if `cancel(nil)` — with a
  cause recorded, `Cause` surfaces it.
- D) Reverses the two channels of information.
## go-L3-02-context-q04
```yaml
id: go-L3-02-context-q04
format: fill-blank
difficulty: 4
tags: [without-cancel, detached-context]
source: https://pkg.go.dev/context#WithoutCancel
last-verified: 2026-09-26
status: verified
```

### Stem

A request handler must fire an audit-log write that keeps the request's trace
values but must survive the request being canceled. Complete the line
(Go 1.21+):

### Code

```go
auditCtx := context.____(reqCtx)
go writeAudit(auditCtx, entry)
```

### Answer

`WithoutCancel`

Accepted variants: `WithoutCancel` (the full expression is
`context.WithoutCancel(reqCtx)`).

### Why

`context.WithoutCancel` returns a context that "is not canceled when parent is
canceled" yet still reads the parent's values — exactly the detach-for-
background-work case. Before it existed, people wrongly used
`context.Background()` and lost trace/auth values, or hand-rolled value-only
wrappers.

## go-L3-02-context-q05
```yaml
id: go-L3-02-context-q05
format: mcq
difficulty: 3
tags: [context-values, key-collisions]
source: https://pkg.go.dev/context#WithValue
last-verified: 2026-09-26
status: verified
```

### Stem

Why should a `context.WithValue` key be an unexported custom type rather than
a plain `string`?

### Options

- A) Two packages using the same string key would silently read or overwrite
  each other's values; an unexported type makes collisions impossible
- B) String keys are not comparable, so lookups would fail at runtime
- C) String keys allocate on every `Value` call, hurting performance:
  each lookup boxes the string into an interface and re-hashes it at
  every level of the chain walk, while an unexported struct key stays
  allocation-free
- D) The API rejects built-in key types with a runtime panic
### Answer

A

### Why

`Value` lookups walk the context chain comparing keys with `==`. A key of an
unexported type can only be constructed inside its defining package, so no
other package can collide with it — the docs say keys "should not be of type
string or any other built-in type to avoid collisions between packages".

### Why not

- B) Strings are comparable; comparability is required and strings satisfy it —
  that is exactly why they *appear* to work.
- C) Boxing a key into `any` can allocate for any non-pointer key type (the
  docs suggest `struct{}` keys to avoid it), but cost is not why string keys
  are discouraged; collisions are.
- D) It is a documented convention, not an enforced rule; string keys run
  fine, which is what makes the collision bug latent.
## go-L3-02-context-q06
```yaml
id: go-L3-02-context-q06
format: what-breaks
difficulty: 4
tags: [request-context, goroutine-lifetime, http]
source: https://pkg.go.dev/net/http#Request.Context
last-verified: 2026-09-26
status: verified
```

### Stem

An HTTP handler kicks off asynchronous post-processing.

### Scenario

```go
func handle(w http.ResponseWriter, r *http.Request) {
	go enrichProfile(r.Context(), userID) // runs ~2s
	w.WriteHeader(http.StatusAccepted)
}
```

The handler returns immediately. What breaks in `enrichProfile`?

### Options

- A) It deadlocks waiting on the request body
- B) It panics: a request context may not cross goroutine boundaries
- C) Nothing — the context stays alive until the goroutine finishes
- D) Its context is canceled as soon as `handle` returns, so downstream calls
  that honor the context abort almost immediately
### Answer

D

### Why

The `net/http` server cancels the request's context when `ServeHTTP` returns
(or the client disconnects). Any DB query, RPC, or HTTP call inside
`enrichProfile` that respects cancellation will fail with `context.Canceled`.
The fix for deliberate background work is `context.WithoutCancel(r.Context())`
to keep values while detaching from the request lifetime.

### Why not

- A) The body is irrelevant here; nothing reads it.
- B) Contexts are explicitly safe for simultaneous use by multiple
  goroutines; nothing panics.
- C) Assumes context lifetime follows the goroutine; it follows the
  *request*, which is the whole point of request-scoped contexts.
## go-L3-02-context-q07
```yaml
id: go-L3-02-context-q07
format: predict-output
difficulty: 4
tags: [parent-child-cancellation, err-sticky]
source: https://pkg.go.dev/context#WithCancel
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```go
package main

import (
	"context"
	"fmt"
)

func main() {
	parent, cancelParent := context.WithCancel(context.Background())
	child, cancelChild := context.WithCancel(parent)
	cancelParent()
	<-child.Done()
	fmt.Println(child.Err())
	cancelChild()
	fmt.Println(child.Err())
}
```

### Options

- A) `<nil>` then `context canceled`
- B) It blocks forever on `<-child.Done()`
- C) `context canceled` twice
- D) `context canceled` then `context deadline exceeded`
### Answer

C

### Why

Canceling a parent cancels every context derived from it, so `child.Done()`
is already closed when we read it. `Err` is sticky: "after Err returns a
non-nil error, successive calls to Err return the same error" — the later
`cancelChild()` is a no-op on an already-canceled context.

### Why not

- A) `Err` is non-nil the moment `Done` is closed; the receive proves it is.
- B) Would require cancellation *not* to propagate downward; propagation
  parent→child is the core guarantee.
- D) No deadline exists anywhere in this program.
## go-L3-02-context-q08
```yaml
id: go-L3-02-context-q08
format: mcq
difficulty: 4
tags: [afterfunc, cancellation-hooks]
source: https://pkg.go.dev/context#AfterFunc
last-verified: 2026-09-26
status: verified
```

### Stem

What does `stop := context.AfterFunc(ctx, f)` arrange, and what does calling
`stop()` report?

### Options

- A) `f` runs immediately and again on every derived context's cancellation;
  `stop()` detaches the children
- B) `f` runs after a fixed delay regardless of `ctx`; `stop()` resets the
  delay
- C) `f` runs synchronously inside the goroutine that cancels `ctx`; `stop()`
  blocks until `f` returns
- D) `f` runs in its own goroutine after `ctx` is canceled; `stop()` returns
  true if it prevented `f` from running
### Answer

D

### Why

`AfterFunc` "arranges to call f in its own goroutine after ctx is canceled" —
including if `ctx` is already canceled at call time. `stop()` returns true
only when it wins the race and stops `f` from being invoked; it does not wait
for a running `f`. It is the building block for wiring cancellation into
things that have no context parameter (e.g. waking a `sync.Cond`).

### Why not

- A) It fires at most once, for the one context it was registered on.
- B) Confuses it with `time.AfterFunc`, its namesake — the trigger here is
  cancellation, not elapsed time.
- C) Cancellation must never block on user callbacks; `f` is deliberately
  asynchronous, and `stop()` does not wait.
## go-L3-02-context-q09
```yaml
id: go-L3-02-context-q09
format: debug-snippet
difficulty: 3
tags: [lost-cancel, resource-leak, timeout]
source: https://pkg.go.dev/context#WithTimeout
last-verified: 2026-09-26
status: verified
```

### Stem

`go vet` flags this function (lostcancel). What is actually wrong?

### Code

```go
func fetch(ctx context.Context, url string) (*http.Response, error) {
	ctx, _ = context.WithTimeout(ctx, 2*time.Second)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return nil, err
	}
	return http.DefaultClient.Do(req)
}
```

### Options

- A) The response body is not closed
- B) Discarding the cancel function makes `ctx.Done()` never close
- C) `WithTimeout` requires calling cancel once before the request goes
  out, or the timeout never arms: the returned `CancelFunc` doubles as
  the arming trigger, so discarding it leaves the derived context with
  no effective deadline and the request runs unbounded
- D) The discarded `CancelFunc` means the derived context and its timer are
  only released when the timeout fires or the parent is canceled — resources
  leak on the fast path
### Answer

D

### Why

The docs are explicit: failing to call the `CancelFunc` leaks the child
context (and its timer) until the parent is canceled or the timer fires. On a
50 ms success you still pay for the full 2 s of bookkeeping per call — under
load that is real memory. Idiom: `ctx, cancel := ...; defer cancel()`.

### Why not

- A) True in general but not what lostcancel flags, and the body is returned
  to the caller here, whose job closing it is.
- B) `Done` still closes at the deadline; the leak is about the window before
  that, not about cancellation never happening.
- C) The timeout arms at creation; cancel is for releasing early, not arming.
## go-L3-02-context-q10
```yaml
id: go-L3-02-context-q10
format: order-steps
difficulty: 3
tags: [cancellation-propagation, errgroup-style, cleanup]
source: https://pkg.go.dev/context
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps for a fan-out call that returns as soon as any worker fails,
without leaking the others.

### Steps

- A) On any worker error, call `cancel(err)` (a `CancelCauseFunc`)
- B) Derive `ctx, cancel := context.WithCancelCause(parent)` and
  `defer cancel(nil)`
- C) Wait for all workers to observe cancellation and return
- D) Start the workers, each honoring `ctx.Done()` in its blocking operations
- E) Report `context.Cause(ctx)` as the failure reason

### Answer

B, D, A, C, E

### Why

Derive before spawning so every worker shares the same cancelable context;
first error cancels with a cause; you still wait for the stragglers so no
goroutine outlives the call (structured concurrency); then `Cause` gives the
original error rather than a generic `context.Canceled`. The deferred
`cancel(nil)` covers the success path. This is the shape
`golang.org/x/sync/errgroup.WithContext` packages up.

## go-L3-02-context-q11
```yaml
id: go-L3-02-context-q11
format: mcq
difficulty: 3
tags: [background-todo, api-conventions]
source: https://pkg.go.dev/context#TODO
last-verified: 2026-09-26
status: verified
```

### Stem

When is `context.TODO()` the right choice over `context.Background()`?

### Options

- A) When the surrounding function should receive a context from its caller
  but hasn't been plumbed yet, marking the gap for later
- B) When the operation has no deadline
- C) When you need a context that is never canceled inside `main`
- D) When the callee documents that it accepts a nil context
### Answer

A

### Why

Both return the same kind of empty, never-canceled context; the difference is
intent. The docs reserve `TODO` for "when it's unclear which Context to use
or it is not yet available" — a breadcrumb that plumbing is unfinished, findable by static
analysis. `Background` asserts this genuinely is the top of the call tree.

### Why not

- B) Neither carries a deadline; deadlines come from `WithDeadline`/
  `WithTimeout`, orthogonal to this choice.
- C) That is precisely `Background`'s documented role (main, init, tests,
  top-level requests).
- D) You should never pass a nil context even if a function appears to
  tolerate it; TODO exists so you don't have to.
## go-L3-02-context-q12
```yaml
id: go-L3-02-context-q12
format: predict-output
difficulty: 4
tags: [deadline-in-past, done-channel]
source: https://pkg.go.dev/context#WithDeadline
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```go
package main

import (
	"context"
	"fmt"
	"time"
)

func main() {
	ctx, cancel := context.WithDeadline(context.Background(),
		time.Now().Add(-time.Hour))
	defer cancel()
	select {
	case <-ctx.Done():
		fmt.Println("done:", ctx.Err())
	default:
		fmt.Println("not done")
	}
}
```

### Options

- A) It panics: deadlines must be in the future
- B) `done: context deadline exceeded`
- C) `done: context canceled`
- D) `not done`
### Answer

B

### Why

A deadline already in the past means the returned context is expired on
arrival: `Done` is closed immediately and `Err` reports `DeadlineExceeded`.
This is why callers that compute deadlines from user input don't need a
special "already late" branch — the normal cancellation path just fires at
once.

### Why not

- A) Past deadlines are legal and useful (deadline arithmetic can go
  negative); nothing panics.
- C) `Canceled` is reserved for non-deadline cancellation; the deferred
  `cancel` hasn't run at select time anyway.
- D) Would require the deadline check to be lazy; expiry is applied at
  construction.
