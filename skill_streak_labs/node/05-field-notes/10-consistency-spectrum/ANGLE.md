# The Consistency Spectrum and CAP: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Hands-on lab

`docker-compose.yml` for 3-node etcd (image `quay.io/coreos/etcd:v3.7.3`), each node with `--name eN`, `--initial-advertise-peer-urls http://eN:2380`, `--listen-peer-urls http://0.0.0.0:2380`, `--initial-cluster e1=http://e1:2380,e2=http://e2:2380,e3=http://e3:2380`, `--initial-cluster-state new`, `--listen-client-urls http://0.0.0.0:2379`, `--advertise-client-urls http://eN:2379`.

```bash
docker compose up -d
docker compose exec e1 etcdctl --endpoints=e1:2379,e2:2379,e3:2379 endpoint status -w table   # find leader
docker network disconnect <project>_default <project>-e3-1          # isolate e3
docker compose exec e3 etcdctl --endpoints=e3:2379 put k v          # expect: context deadline exceeded
docker compose exec e3 etcdctl --endpoints=e3:2379 get k            # linearizable read also fails
docker compose exec e3 etcdctl --endpoints=e3:2379 get k --consistency=s   # serializable read: may return stale data
docker compose exec e1 etcdctl --endpoints=e1:2379 put k v2         # majority side: OK
docker network connect <project>_default <project>-e3-1             # heal; e3 catches up
```

Expected: the isolated node rejects writes and linearizable reads (CP), still answers `--consistency=s` reads with possibly stale data, and catches up after healing. Contrast with a Redis primary plus replica: disconnect the replica and `GET` on it still returns the old value (it keeps serving: AP-ish behaviour, because `replica-serve-stale-data yes` is the shipped default; set it to `no` and a disconnected replica answers most commands with a `MASTERDOWN` error instead).

## Node.js angle

- A single Node process with in-memory state looks linearizable because one thread mutates it; that illusion ends at the second process. Treat any shared state as living in a store whose consistency you can name.
- Redis replicates asynchronously: a write acknowledged by the primary can vanish on failover. `WAIT` narrows the window but does not make it linearizable; don't build locks or balances on that assumption.
- Session consistency in practice: after a write, keep the commit LSN (`pg_current_wal_lsn()`) in the session or `AsyncLocalStorage`, and only read from a replica whose `pg_last_wal_replay_lsn()` has reached it.
- Under a partition the client sees timeouts, not errors; pair every remote write with an idempotency key so the retry the client will inevitably make is safe.
