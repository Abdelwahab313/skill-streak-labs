# Consensus with Raft: Go angle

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

Deeper: implement MIT 6.5840 Lab 3A/3B (Raft in Go) and run `go test -run 3A -race`. Expected: election tests pass only once you implement randomised timeouts and the up-to-date log vote check correctly.
