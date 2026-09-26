---
lesson: go-L3-04-json-marshaling
title: JSON marshaling
skill: go
track: stdlib
level: L3
status: verified
version-pin: "Go 1.23+"
question-count: 12
updated: 2026-09-26
---

## go-L3-04-json-marshaling-q01
```yaml
id: go-L3-04-json-marshaling-q01
format: predict-output
difficulty: 3
tags: [unmarshal, interface-values, float64]
source: https://pkg.go.dev/encoding/json#Unmarshal
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```go
package main

import (
	"encoding/json"
	"fmt"
)

func main() {
	var v any
	json.Unmarshal([]byte(`{"id": 42}`), &v)
	m := v.(map[string]any)
	fmt.Printf("%T\n", m["id"])
}
```

### Options

- A) `int64`
- B) `json.Number`
- C) `float64`
- D) `int`
### Answer

C

### Why

When the destination is an interface value, Unmarshal stores JSON numbers as
`float64` — always, regardless of whether the literal looks integral. This is
why `m["id"].(int)` panics in naive code, and why IDs above 2^53 silently lose
precision unless you switch the decoder to `UseNumber` or unmarshal into a
typed struct.

### Why not

- A) The package picks one universal number type for untyped destinations and
  it is `float64`, not any integer type.
- B) `json.Number` requires opting in via `Decoder.UseNumber()`.
- D) `int` is what a typed struct field would give you; interface destinations
  never get it.
## go-L3-04-json-marshaling-q02
```yaml
id: go-L3-04-json-marshaling-q02
format: what-breaks
difficulty: 4
tags: [omitempty, zero-structs, time]
source: https://pkg.go.dev/encoding/json#Marshal
last-verified: 2026-09-26
status: verified
```

### Stem

An API response struct hides unset optional fields with `omitempty`.

### Scenario

```go
type Event struct {
	Name      string    `json:"name,omitempty"`
	StartedAt time.Time `json:"started_at,omitempty"`
	Count     int       `json:"count,omitempty"`
}
b, _ := json.Marshal(Event{Name: "deploy"})
```

Which field behaves differently from what the author expects?

### Options

- A) `StartedAt`: a zero `time.Time` is a struct, which `omitempty` never
  treats as empty, so `"started_at":"0001-01-01T00:00:00Z"` is emitted
- B) All three are omitted; the output is `{}`
- C) `Name`: non-empty strings are still omitted unless the field also
  carries the `string` option — `omitempty` alone drops every string
  field, and the extra option is what turns emission back on
- D) `Count`: zero ints are emitted because numbers cannot be empty
### Answer

A

### Why

`omitempty`'s empty set is exactly: false, 0, nil pointer, nil interface, and
zero-length array/slice/map/string. Struct values are not on the list, so a
zero `time.Time` marshals in full. Standard fixes: use `*time.Time`, or (Go
1.24+) the `omitzero` option which respects `IsZero()`.

### Why not

- B) Two fields are omitted; the struct-typed one is not — that asymmetry is
  the trap.
- C) `Name` is non-empty and is emitted; the `string` option is about quoting
  numbers/bools, unrelated.
- D) Backwards: 0 *is* in the documented empty set, so `Count` is omitted.
## go-L3-04-json-marshaling-q03
```yaml
id: go-L3-04-json-marshaling-q03
format: debug-snippet
difficulty: 3
tags: [unexported-fields, marshal, visibility]
source: https://pkg.go.dev/encoding/json#Marshal
last-verified: 2026-09-26
status: verified
```

### Stem

`json.Marshal(cfg)` returns `{}` instead of the populated config. Why?

### Code

```go
type config struct {
	host string `json:"host"`
	port int    `json:"port"`
}

cfg := config{host: "db.internal", port: 5432}
b, _ := json.Marshal(cfg)
fmt.Println(string(b)) // {}
```

### Options

- A) Tags must use capitalized keys (`JSON:"host"`) to activate
- B) The fields are unexported; encoding/json can only access exported
  fields, and tags on unexported fields are ignored
- C) `Marshal` requires a pointer: `json.Marshal(&cfg)`
- D) The struct type itself is unexported, so all its fields are
  skipped: reflection cannot see inside a lowercase type declared in
  another package, and the encoder gives up before reading any field
### Answer

B

### Why

Marshal/Unmarshal operate via reflection and only touch exported struct
fields; unexported fields are neither encoded nor decoded, tag or no tag.
`go vet` flags it: `struct field host has json tag but is not
exported`. Rename to `Host`/`Port` and keep the lowercase wire names in the
tags.

### Why not

- A) The tag key is the literal lowercase `json:`; capitalization would
  deactivate it.
- C) Value vs pointer changes addressability concerns for custom marshalers,
  not field visibility.
- D) Type visibility is irrelevant to the encoder; unexported *types* with
  exported fields marshal fine.
## go-L3-04-json-marshaling-q04
```yaml
id: go-L3-04-json-marshaling-q04
format: predict-output
difficulty: 4
tags: [nil-slice, empty-slice, null]
source: https://pkg.go.dev/encoding/json#Marshal
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```go
package main

import (
	"encoding/json"
	"fmt"
)

func main() {
	var a []int
	b := []int{}
	ja, _ := json.Marshal(a)
	jb, _ := json.Marshal(b)
	fmt.Println(string(ja), string(jb))
}
```

### Options

- A) `[] null`
- B) `null null`
- C) `[] []`
- D) `null []`
### Answer

D

### Why

"A nil slice encodes as the null JSON value"; an allocated empty slice encodes
as `[]`. The distinction leaks into API contracts constantly — a client
expecting an array gets `null` whenever the server never appended. Teams
either initialize slices deliberately or normalize at the boundary.

### Why not

- A) Reversed: nil is the null one.
- B) `[]int{}` is non-nil — length zero but a real, allocated slice header.
- C) Would require the encoder to conflate nil with empty; it deliberately
  does not.
## go-L3-04-json-marshaling-q05
```yaml
id: go-L3-04-json-marshaling-q05
format: predict-output
difficulty: 4
tags: [unmarshal, case-insensitive, field-matching]
source: https://pkg.go.dev/encoding/json#Unmarshal
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```go
package main

import (
	"encoding/json"
	"fmt"
)

type User struct {
	FullName string `json:"fullname"`
}

func main() {
	var u User
	json.Unmarshal([]byte(`{"FULLNAME": "Ada"}`), &u)
	fmt.Printf("%q\n", u.FullName)
}
```

### Options

- A) It returns an error: unknown field `FULLNAME`
- B) `""`
- C) `"Ada"`
- D) `"ADA"`
### Answer

C

### Why

Unmarshal prefers an exact match on the field name or tag but *also accepts a
case-insensitive match* — so `FULLNAME` binds to the `fullname` tag. Handy
for sloppy producers, but it means two JSON keys differing only in case can
feed one field, and it costs extra matching work; the v2 json design makes
matching case-sensitive by default for exactly these reasons.

### Why not

- A) Unknown keys are ignored by default, and this one isn't even unknown —
  errors require `DisallowUnknownFields` and a genuinely non-matching key.
- B) Empty would mean no match; case-insensitive fallback prevents that here.
- D) Values are never case-transformed; only key *matching* is loose.
## go-L3-04-json-marshaling-q06
```yaml
id: go-L3-04-json-marshaling-q06
format: fill-blank
difficulty: 3
tags: [struct-tags, field-exclusion]
source: https://pkg.go.dev/encoding/json#Marshal
last-verified: 2026-09-26
status: verified
```

### Stem

The password hash must never appear in JSON output, even though the field is
exported. Complete the tag:

### Code

```go
type Account struct {
	Email        string `json:"email"`
	PasswordHash string `json:"____"`
}
```

### Answer

`-`

Accepted variants: `-` (the whole tag reads `json:"-"`). Note `json:"-,"` is
different: it names the field literally `-`.

### Why

A field tag of exactly `-` means "always omit" in both directions. The
trailing-comma form exists as the escape hatch for the rare wire field
actually named `-`. Mixing the two up ships credentials — the direction of
this mistake matters.

## go-L3-04-json-marshaling-q07
```yaml
id: go-L3-04-json-marshaling-q07
format: mcq
difficulty: 4
tags: [raw-message, deferred-decoding, polymorphism]
source: https://pkg.go.dev/encoding/json#RawMessage
last-verified: 2026-09-26
status: verified
```

### Stem

An event envelope carries a `type` discriminator and a payload whose schema
depends on it. Which field type lets you decode the envelope first and the
payload second, without re-parsing the whole input?

### Options

- A) `string` holding the payload JSON
- B) `json.RawMessage`
- C) `map[string]any`
- D) `any`
### Answer

B

### Why

`RawMessage` is a `[]byte` that implements `Marshaler`/`Unmarshaler` by
passing bytes through untouched — Unmarshal stores the payload's raw JSON in
it, and after switching on `type` you call `json.Unmarshal(raw, &concrete)`.
One parse per layer, no fidelity loss, and it works for delayed *encoding*
too (precomputed JSON fragments).

### Why not

- A) A JSON string field would need the payload to be *double-encoded* on the
  wire; a raw object won't unmarshal into `string`.
- C) Decodes eagerly into generic maps — numbers become float64, key order is
  lost, and you pay a decode-re-encode round trip to get a typed struct.
- D) Same eager-decode problem as the map, plus a type assertion maze.
## go-L3-04-json-marshaling-q08
```yaml
id: go-L3-04-json-marshaling-q08
format: mcq
difficulty: 3
tags: [decoder, unknown-fields, strictness]
source: https://pkg.go.dev/encoding/json#Decoder.DisallowUnknownFields
last-verified: 2026-09-26
status: verified
```

### Stem

By default, `json.Unmarshal` ignores object keys that match no struct field.
How do you make decoding fail on such keys instead?

### Options

- A) Use a `json.Decoder` and call `DisallowUnknownFields()` before `Decode`
- B) Pass `json.Strict` as a third argument to `Unmarshal`
- C) Wrap the target in `json.RawMessage` and diff the keys
- D) Add `json:",strict"` to every struct field
### Answer

A

### Why

Strictness lives on the streaming API: `DisallowUnknownFields` "causes the
Decoder to return an error when the destination is a struct and the input
contains object keys which do not match any non-ignored, exported fields".
Plain `Unmarshal` has no such switch — a common reason config loaders wrap a
Decoder around a bytes.Reader even for in-memory data.

### Why not

- B) `Unmarshal` takes exactly two arguments; no options variant exists in
  encoding/json v1.
- C) Technically implementable, but hand-rolled diffing is exactly what the
  Decoder flag replaces.
- D) No such tag option; tags configure names and encoding details, not
  strict mode.
## go-L3-04-json-marshaling-q09
```yaml
id: go-L3-04-json-marshaling-q09
format: mcq
difficulty: 4
tags: [encoder, newline, html-escaping]
source: https://pkg.go.dev/encoding/json#Encoder.Encode
last-verified: 2026-09-26
status: verified
```

### Stem

Compared to `json.Marshal` + `w.Write`, what two things does
`json.NewEncoder(w).Encode(v)` do differently by default?

### Options

- A) Pretty-prints with 4-space indentation
- B) Omits the trailing newline and disables HTML escaping — the
  Encoder targets machine-to-machine streams, so it skips both the
  cosmetic newline and the browser-oriented escaping Marshal applies
- C) Buffers the whole value and retries on short writes
- D) Appends a newline after each value, and (like Marshal) escapes `<`, `>`,
  `&` unless `SetEscapeHTML(false)` is called
### Answer

D

### Why

`Encode` "writes the JSON encoding of v to the stream, followed by a newline
character" — which is why NDJSON writers use it directly, and why byte-exact
golden tests against `Marshal` output mysteriously differ by one byte. HTML
escaping (`<` etc.) is on for both by default; only the Encoder exposes
`SetEscapeHTML(false)` to turn it off.

### Why not

- A) Indentation is opt-in via `SetIndent` (or `MarshalIndent`).
- B) Exactly inverted on both counts.
- C) Write semantics are the io.Writer's business; the Encoder adds no retry
  layer.
## go-L3-04-json-marshaling-q10
```yaml
id: go-L3-04-json-marshaling-q10
format: mcq
difficulty: 4
tags: [use-number, precision, int64]
source: https://pkg.go.dev/encoding/json#Decoder.UseNumber
last-verified: 2026-09-26
status: verified
```

### Stem

A webhook sends 64-bit IDs like `9007199254740993` into a handler that decodes
into `map[string]any`. IDs come out wrong by one. What is the fix?

### Options

- A) Convert the `float64` back with `int64(v)` — the value is still exact
- B) Enable `DisallowUnknownFields` to reject lossy numbers
- C) Decode into `map[string]int64` instead
- D) Call `Decoder.UseNumber()` so numbers arrive as `json.Number`, then
  `n.Int64()`
### Answer

D

### Why

`float64` has 53 bits of mantissa; 9007199254740993 = 2^53 + 1 is the first
integer it cannot represent, so default interface decoding corrupts it before
your code ever runs. `UseNumber` makes the Decoder store `json.Number` (the
raw digits as a string) in interface values, and `Int64()` parses exactly.
(A typed struct field of `int64` also works — but not a `map[string]int64`
for a heterogeneous payload.)

### Why not

- A) The damage is done at decode time; the float64 already holds 2^53, and
  converting cannot recover the lost bit.
- B) Unknown-field strictness is unrelated to number representation.
- C) Works only if *every* value in the object is an integer; real webhook
  payloads mix types, which is why the map is `any` to begin with.
## go-L3-04-json-marshaling-q11
```yaml
id: go-L3-04-json-marshaling-q11
format: mcq
difficulty: 4
tags: [unmarshal, absent-keys, partial-updates]
source: https://pkg.go.dev/encoding/json#Unmarshal
last-verified: 2026-09-26
status: verified
```

### Stem

You unmarshal a PATCH body into a struct that already holds the current
values. A key is absent from the JSON. What happens to the corresponding
field?

### Options

- A) It is reset to the type's zero value
- B) It is set to `nil` regardless of type
- C) It is left unmodified — Unmarshal only writes fields present in the input
- D) Unmarshal returns an error listing the missing keys
### Answer

C

### Why

Unmarshal walks the input, not the struct: keys drive writes, so absent keys
touch nothing. That makes the pre-populated-struct trick a cheap way to apply
defaults or partial updates — and it means "field absent" and "field present
with the zero value" are indistinguishable *after* decoding unless you use
pointer fields (nil = absent).

### Why not

- A) Zeroing would destroy the defaults pattern; only present keys assign.
- B) Non-pointer fields can't even hold nil; nothing is written at all.
- D) There is no required-fields mechanism in encoding/json; validation is
  your layer.
## go-L3-04-json-marshaling-q12
```yaml
id: go-L3-04-json-marshaling-q12
format: predict-output
difficulty: 4
tags: [custom-marshaler, method-sets, addressability]
source: https://pkg.go.dev/encoding/json#Marshaler
last-verified: 2026-09-26
status: verified
```

### Stem

What does this program print?

### Code

```go
package main

import (
	"encoding/json"
	"fmt"
)

type Temp struct {
	C float64
}

func (t *Temp) MarshalJSON() ([]byte, error) {
	return []byte(fmt.Sprintf(`"%.1f°C"`, t.C)), nil
}

func main() {
	v, _ := json.Marshal(Temp{C: 21.5})
	p, _ := json.Marshal(&Temp{C: 21.5})
	fmt.Println(string(v))
	fmt.Println(string(p))
}
```

### Options

- A) `"21.5°C"` twice
- B) `{"C":21.5}` then `"21.5°C"`
- C) `{"C":21.5}` twice
- D) `"21.5°C"` then `{"C":21.5}`
### Answer

B

### Why

`MarshalJSON` is declared on `*Temp`, so only the pointer type implements
`json.Marshaler`. A `Temp` value passed to Marshal sits in an `any` and is
not addressable, so the encoder cannot take its address to call the pointer
method — it falls back to default struct encoding. Passing `&Temp{...}`
implements the interface and the custom method runs. Declaring the method on
the value receiver (or always marshaling pointers) removes the trap.

### Why not

- A) Requires `Temp` (the value type) to implement Marshaler; it doesn't —
  the method set of `Temp` excludes pointer-receiver methods.
- C) The pointer case genuinely implements the interface; the custom output
  appears for `p`.
- D) Reversed: it is the value that falls back, not the pointer.
