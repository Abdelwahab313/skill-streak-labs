# Messaging Apps at Scale: Go angle

Shared notes: [NOTES.md](NOTES.md)

## Hands-on lab
Go, in-memory, `go test -race`:

```go
type Server struct { mu sync.Mutex; seq map[string]int64; log map[string][]Msg; seen map[string]int64 }
func (s *Server) Send(conv, clientID, body string) int64 {
    s.mu.Lock(); defer s.mu.Unlock()
    if seq, ok := s.seen[conv+"/"+clientID]; ok { return seq }   // dedup
    s.seq[conv]++; m := Msg{Seq: s.seq[conv], Body: body}
    s.log[conv] = append(s.log[conv], m); s.seen[conv+"/"+clientID] = m.Seq; return m.Seq
}
func (s *Server) Since(conv string, after int64) []Msg { /* copy log[conv][after:] */ }
```

Simulation: 3 clients each send 1000 messages with random 0–5 ms delays; 10% of sends "lose the ack" and are retried with the same `clientID`. Each client keeps a cursor and periodically calls `Since(conv, cursor)`, randomly "disconnecting" (skipping polls).

Assertions after all sends:
- every client's local list equals `log[conv]` (same bodies, same order);
- `len(log[conv]) == 3000` (no duplicates);
- seqs are 1..3000 with no gaps.

Then remove the `seen` dedup → `len(log[conv]) > 3000` (≈ 3300), and the test fails on the duplicate check.

## How to test your understanding here

2. Hands-on: write a Go in-memory server that assigns per-conversation sequence numbers under a mutex.
   - 3 simulated clients send 1000 messages with random delays, drops and retries, each carrying a client message ID.
   - Assert all clients end with an identical ordered list and no duplicates.
   - Remove the dedup. Expect duplicates to appear.
