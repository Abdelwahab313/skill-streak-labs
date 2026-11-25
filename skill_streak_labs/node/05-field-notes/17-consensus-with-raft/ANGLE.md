# Consensus with Raft: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Hands-on lab

`docker-compose.yml`: three etcd nodes (as in `10-consistency-spectrum`), image `quay.io/coreos/etcd:v3.7.3`.

```bash
docker compose up -d
E="docker compose exec e1 etcdctl --endpoints=e1:2379,e2:2379,e3:2379"
$E endpoint status -w table               # IS LEADER column, RAFT TERM
$E put foo bar
docker compose pause e2                   # if e2 is the leader; else pause the leader you found
sleep 3; docker compose exec e1 etcdctl --endpoints=e1:2379,e3:2379 endpoint status -w table
# expected: a new leader, RAFT TERM incremented by >=1, election in about 1-2 s (default 1000 ms timeout + vote round)
docker compose exec e1 etcdctl --endpoints=e1:2379,e3:2379 put foo baz   # works: 2 of 3
docker compose pause e3
docker compose exec e1 etcdctl --endpoints=e1:2379 --command-timeout=3s put foo qux
# expected: Error: context deadline exceeded  (no quorum)
docker compose unpause e2 e3; $E endpoint status -w table   # converged; foo == baz
```

Measure election time: run `while true; do etcdctl put t $(date +%s%N) && date +%T.%N; sleep 0.05; done` while pausing the leader, and read the gap in timestamps.

Deeper: implement MIT 6.5840 Lab 3A/3B (Raft in Go) and run `go test -run 3A -race`. Expected: election tests pass only once you implement randomised timeouts and the up-to-date log vote check correctly. The lab's test harness is Go-only; a Node alternative is to implement Raft leader election in TypeScript with each node as a `worker_threads` worker talking over `MessagePort`, a test harness that drops/delays messages, and `node --test` assertions that at most one leader exists per term.

## Node.js angle

- Node services usually consume consensus rather than implement it: leader election via an etcd lease (the `etcd3` client's `client.election(name)` / `client.lock(key)`) or Consul sessions, not a home-made Redis lock.
- A long synchronous task or GC pause stalls the event loop, so lease renewals fire late and the node may still act as leader after its lease expired; every write it makes must carry a fencing token the storage checks.
- Timers are not real-time: `setTimeout` fires late when the loop is busy, which skews election and heartbeat timeouts; keep the loop free on nodes that hold leases.
- For practice in TypeScript, run each Raft node as a `worker_threads` worker talking over `MessagePort`, with a harness that drops and delays messages (see the lab note).
