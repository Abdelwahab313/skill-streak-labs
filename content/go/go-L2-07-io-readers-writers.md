---
lesson: go-L2-07-io-readers-writers
title: io.Reader / io.Writer
skill: go
track: stdlib
level: L2
status: verified
version-pin: "Go 1.23+"
question-count: 12
updated: 2026-09-26
---

## go-L2-07-io-readers-writers-q01
```yaml
id: go-L2-07-io-readers-writers-q01
skill: go
level: L2
lesson: go-L2-07-io-readers-writers
format: mcq
difficulty: 3
tags: [reader-contract, eof]
source: https://pkg.go.dev/io#Reader
last-verified: 2026-09-26
status: verified
```

### Stem

A `Read` call returns `n = 20, err = io.EOF`. What must the caller do with
the 20 bytes?

### Options

- A) Discard them — a non-nil error invalidates the buffer contents
- B) Process them — a Reader may return data and EOF from the same call
- C) Treat it as a bug in the Reader and fail
- D) Retry the read to confirm the bytes before using them
### Answer

B

### Why

The `io.Reader` doc is explicit: callers must handle the `n > 0` bytes
before considering the error, because a Reader reaching end of input may
return the final bytes together with `io.EOF` rather than saving the EOF
for an extra call. Checking `err` first and bailing silently drops the tail
of the stream.

### Why not

- A) The "error invalidates output" rule is from other APIs; io promises
  the first `n` bytes are valid regardless of `err`.
- C) Returning `(n, io.EOF)` together is explicitly permitted — even
  encouraged for the final read.
- D) Reads are not idempotent; the data is consumed.
## go-L2-07-io-readers-writers-q02
```yaml
id: go-L2-07-io-readers-writers-q02
skill: go
level: L2
lesson: go-L2-07-io-readers-writers
format: predict-output
difficulty: 2
tags: [partial-reads, strings-reader]
source: https://pkg.go.dev/io#Reader
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```go
package main

import (
	"fmt"
	"strings"
)

func main() {
	r := strings.NewReader("gopher")
	buf := make([]byte, 4)
	n, err := r.Read(buf)
	fmt.Println(n, err, string(buf[:n]))
}
```

### Answer

`4 <nil> goph`

### Why

`Read` fills at most `len(buf)` bytes: it copies the first four bytes,
reports `n = 4`, and returns nil error because the stream isn't exhausted
yet — the remaining "er" waits for the next call. Partial delivery is the
norm, not an edge case.

## go-L2-07-io-readers-writers-q03
```yaml
id: go-L2-07-io-readers-writers-q03
skill: go
level: L2
lesson: go-L2-07-io-readers-writers
format: debug-snippet
difficulty: 3
tags: [partial-reads, buffer-slicing, data-corruption]
source: https://pkg.go.dev/io#Reader
last-verified: 2026-09-26
status: verified
```

### Stem

This copy loop corrupts output: short final reads append stale bytes from
the previous iteration. What is the fix?

### Code

```go
buf := make([]byte, 4096)
for {
	n, err := src.Read(buf)
	if n > 0 {
		dst.Write(buf)
	}
	if err != nil {
		break
	}
}
```

### Options

- A) Allocate a fresh buffer inside the loop
- B) Zero the buffer at the top of each iteration
- C) Write only what was read: `dst.Write(buf[:n])`
- D) Check `err` before `n` so EOF stops the loop earlier
### Answer

C

### Why

`Read` fills `buf[:n]` and leaves the rest untouched, so writing the whole
buffer emits `4096 - n` leftover bytes from earlier iterations on every
short read. Slicing to `buf[:n]` is the contract; it is also exactly what
`io.Copy` does internally — reaching for `io.Copy` outright is the
idiomatic version of this fix.

### Why not

- A) Fresh allocations write trailing zeros too, plus GC pressure.
- B) Zeroing hides the stale data but still writes `4096 - n` zero bytes —
  different corruption.
- D) Checking err first *loses* final bytes delivered alongside EOF; the
  order shown is the correct one.
## go-L2-07-io-readers-writers-q04
```yaml
id: go-L2-07-io-readers-writers-q04
skill: go
level: L2
lesson: go-L2-07-io-readers-writers
format: mcq
difficulty: 2
tags: [eof, sentinel-errors]
source: https://pkg.go.dev/io#EOF
last-verified: 2026-09-26
status: verified
```

### Stem

How does an `io.Reader` signal a clean end of the stream?

### Options

- A) By returning `n = -1`
- B) By returning the sentinel error `io.EOF`
- C) By closing itself, which makes further Reads panic
- D) By returning `n = 0` with a nil error
### Answer

B

### Why

`io.EOF` is the designated sentinel for "no more input"; callers compare
with `err == io.EOF` (it is a fixed sentinel value; wrapped EOFs from
custom readers need `errors.Is`). Structured this way, EOF is an expected
outcome — code that logs it as a failure misreads the contract.

### Why not

- A) The C `read(2)` convention; Go's `n` is never negative.
- C) Readers need not be closable at all; `Close` belongs to `io.Closer`.
- D) `(0, nil)` is legal and means "nothing this time, try again" — the doc
  warns it does *not* mean EOF.
## go-L2-07-io-readers-writers-q05
```yaml
id: go-L2-07-io-readers-writers-q05
skill: go
level: L2
lesson: go-L2-07-io-readers-writers
format: fill-blank
difficulty: 2
tags: [io-copy, streaming]
source: https://pkg.go.dev/io#Copy
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank to stream the whole request body to the file without loading
it into memory.

### Code

```go
written, err := io.____(f, req.Body)
```

### Answer

`Copy`

### Why

`io.Copy(dst, src)` pumps from Reader to Writer through a fixed-size
internal buffer until EOF, returning the byte count — constant memory for
any body size. Destination comes first, matching assignment order, which
is the argument-order slip everyone makes once.

## go-L2-07-io-readers-writers-q06
```yaml
id: go-L2-07-io-readers-writers-q06
skill: go
level: L2
lesson: go-L2-07-io-readers-writers
format: predict-output
difficulty: 2
tags: [bytes-buffer, fprintf, writer-interface]
source: https://pkg.go.dev/bytes#Buffer
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```go
package main

import (
	"bytes"
	"fmt"
)

func main() {
	var b bytes.Buffer
	b.WriteString("go")
	fmt.Fprintf(&b, "pher")
	fmt.Println(b.String())
}
```

### Answer

`gopher`

### Why

`bytes.Buffer`'s zero value is a ready-to-use buffer, and `*bytes.Buffer`
implements `io.Writer`, so `fmt.Fprintf` can format straight into it after
the plain `WriteString`. The `&` matters: the `Write` method has a pointer
receiver.

## go-L2-07-io-readers-writers-q07
```yaml
id: go-L2-07-io-readers-writers-q07
skill: go
level: L2
lesson: go-L2-07-io-readers-writers
format: what-breaks
difficulty: 3
tags: [bufio, flush, data-loss]
source: https://pkg.go.dev/bufio#Writer
last-verified: 2026-09-26
status: verified
```

### Stem

A batch job wraps its output file in `w := bufio.NewWriter(f)`, writes a
few hundred small records through `w`, then calls `f.Close()` and exits
successfully. What breaks?

### Scenario

Records total ~3 KB; `bufio.NewWriter`'s default buffer is 4096 bytes.

### Options

- A) The file is empty (or truncated): everything still sitting in the
  bufio buffer is lost because `w.Flush()` was never called
- B) The final Write returns an error the job ignored
- C) The records appear, but in a scrambled order
- D) Nothing — Close on the underlying file flushes wrappers
  automatically: the runtime tracks which buffered writers wrap each
  file and drains them before the descriptor is released, exactly so
  that short jobs cannot lose buffered data
### Answer

A

### Why

`bufio.Writer` accumulates small writes in memory and only forwards them
when the buffer fills or `Flush` is called. Three kilobytes never fills the
4 KB buffer, so not one byte reaches the file; the underlying `*os.File`
knows nothing about the wrapper, so closing it can't help. The doc says it
directly: "After all data has been written, the client should call the
Writer.Flush method to guarantee all data has been forwarded to the
underlying io.Writer."

### Why not

- B) Each buffered Write succeeded — into memory. No error was available
  to ignore.
- C) bufio preserves order strictly; loss, not reordering, is the failure
  mode.
- D) Go composes writers without back-references; no auto-flush chain
  exists.
## go-L2-07-io-readers-writers-q08
```yaml
id: go-L2-07-io-readers-writers-q08
skill: go
level: L2
lesson: go-L2-07-io-readers-writers
format: predict-output
difficulty: 2
tags: [multireader, composition]
source: https://pkg.go.dev/io#MultiReader
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```go
package main

import (
	"fmt"
	"io"
	"strings"
)

func main() {
	r := io.MultiReader(
		strings.NewReader("go"),
		strings.NewReader("pher"),
	)
	b, _ := io.ReadAll(r)
	fmt.Println(string(b))
}
```

### Answer

`gopher`

### Why

`MultiReader` returns the logical concatenation of its inputs: it drains
each reader to EOF before moving to the next, and only the final EOF is
reported. `ReadAll` therefore sees one continuous six-byte stream.

## go-L2-07-io-readers-writers-q09
```yaml
id: go-L2-07-io-readers-writers-q09
skill: go
level: L2
lesson: go-L2-07-io-readers-writers
format: mcq
difficulty: 3
tags: [writer-contract, short-writes]
source: https://pkg.go.dev/io#Writer
last-verified: 2026-09-26
status: verified
```

### Stem

You are implementing `Write(p []byte) (n int, err error)` for a custom
sink that could only deliver part of `p`. What does the `io.Writer`
contract require?

### Options

- A) Block until all of `p` is delivered — partial writes are forbidden
- B) Return `n < len(p)` with a nil error; the caller notices the
  short count and retries the remainder, just as it would for a
  short read
- C) Return `n = len(p)` and keep the remainder in an internal queue
- D) Return the bytes actually written and a non-nil error, since
  `n < len(p)`
### Answer

D

### Why

The contract states: Write returns the number of bytes written, and *must*
return a non-nil error if it returns `n < len(p)`. Callers like `io.Copy`
rely on this — they don't loop on short writes the way they loop on short
reads, so a silent short write becomes silent data loss.

### Why not

- A) Blocking is allowed but not required; erroring out is the sanctioned
  path.
- B) Nil-error short writes are exactly what the contract forbids —
  Reader and Writer are asymmetric here.
- C) Claiming bytes you haven't durably accepted breaks error reporting on
  later failure (that's what `bufio.Writer` does *visibly*, with Flush).
## go-L2-07-io-readers-writers-q10
```yaml
id: go-L2-07-io-readers-writers-q10
skill: go
level: L2
lesson: go-L2-07-io-readers-writers
format: predict-output
difficulty: 3
tags: [stream-consumption, readall]
source: https://pkg.go.dev/io#ReadAll
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```go
package main

import (
	"fmt"
	"io"
	"strings"
)

func main() {
	r := strings.NewReader("hi")
	a, _ := io.ReadAll(r)
	b, _ := io.ReadAll(r)
	fmt.Println(len(a), len(b))
}
```

### Answer

`2 0`

### Why

Readers are cursors over a stream, not repeatable views: the first
`ReadAll` consumes everything up to EOF, so the second call starts at EOF
and returns an empty (non-error) result. The same trap bites with
`req.Body` read twice in HTTP middleware.

## go-L2-07-io-readers-writers-q11
```yaml
id: go-L2-07-io-readers-writers-q11
skill: go
level: L2
lesson: go-L2-07-io-readers-writers
format: fill-blank
difficulty: 2
tags: [bufio-scanner, line-reading]
source: https://pkg.go.dev/bufio#Scanner
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank to advance the scanner through the input line by line.

### Code

```go
sc := bufio.NewScanner(f)
for sc.____() {
	fmt.Println(sc.Text())
}
if err := sc.Err(); err != nil {
	log.Fatal(err)
}
```

### Answer

`Scan`

### Why

`Scan` advances to the next token (lines, by default split function) and
reports `false` at EOF or on error — which is why the loop condition is the
call itself and the error check comes after the loop via `Err()`, which
returns nil on clean EOF.

## go-L2-07-io-readers-writers-q12
```yaml
id: go-L2-07-io-readers-writers-q12
skill: go
level: L2
lesson: go-L2-07-io-readers-writers
format: mcq
difficulty: 3
tags: [teereader, composition]
source: https://pkg.go.dev/io#TeeReader
last-verified: 2026-09-26
status: verified
```

### Stem

What does `tr := io.TeeReader(r, w)` give you?

### Options

- A) A Writer that duplicates writes into both `r` and `w`
- B) A Reader that alternates reads between `r` and `w`
- C) A pipe: bytes written to `w` become readable from `tr`, the two
  ends connected through an internal buffer
- D) A Reader that, on every Read from `r`, also writes the same bytes
  to `w`
### Answer

D

### Why

TeeReader mirrors consumed data to a side Writer — hashing a file while
uploading it, or capturing a request body while decoding it — with no
internal buffering: the write happens inline before Read returns, and a
write error is reported as the read error.

### Why not

- A) Write-side duplication is `io.MultiWriter(w1, w2)`.
- B) No alternation primitive exists; sequential concatenation is
  `io.MultiReader`.
- C) The in-memory pipe is `io.Pipe`, a different tool.
