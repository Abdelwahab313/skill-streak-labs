# Short Links Service: Go angle

Shared notes: [README.md](README.md)

## How to test the design here

- Go prototype: `codegen` package with range-leased counter + base62.
  - `TestNoDuplicateCodes`: 50 goroutines × 10 K creates, assert all codes unique (`go test -race`).
  - `TestRandomCodeCollisionRetry`: inject a forced collision and assert the retry path is taken and the insert succeeds.

- Stampede drill: expire one hot key under 2 K rps; count DB queries for that key (should be 1 with singleflight, not hundreds).
