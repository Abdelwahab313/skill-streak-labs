# Surviving a Region Outage
_Field Note · Infrastructure, Distributed Systems · ~24 min_

## Mental model

Disaster recovery is a business contract expressed as two numbers:
- **RPO**: how much recent data you may lose, measured in time.
- **RTO**: how long you may be down.

Every architecture choice buys a point on that curve with money and complexity. You lower RPO by getting writes to another failure domain sooner (synchronous replication, then async, then periodic backups). You lower RTO by keeping more pre-built, pre-warmed capacity in that domain (backups only, then pilot light, warm standby, hot standby, active-active). Nothing counts until it has been rehearsed. An untested restore is a hope, not a recovery plan.

```
  RPO (data lost)   hours ---------- minutes ---------- seconds -------- ~0
                    nightly backup   WAL archive/PITR   async replica    sync replica (in-region)

  RTO (downtime)    days/hours ----- hours ----------- minutes -------- seconds
                    restore from     pilot light       warm standby     active-active
                    backup           (data only)       (scaled-down)    (serving now)

  Region A (primary)                         Region B (standby)
  [LB]->[app x N]->[DB primary]==async WAL==>[DB replica]<-[app x 2 (warm)]
                       |  sync (AZ)                ^
                       v                           |  promote + fence A on failover
                   [DB standby AZ2]          [global DNS / anycast LB shifts traffic]
```

## Mechanics

1. **Failure domains.** Process → host → rack → AZ → region → provider/account. Multi-AZ inside a region handles most hardware and datacenter failures: AZs are a few ms apart, so sync replication is affordable. Multi-region handles regional control-plane outages, natural disasters and regulatory isolation. Cross-region RTT runs from about 10 ms between neighbouring regions to 150+ ms between continents; measure it for your region pair.
2. **Replication choice decides RPO.**
   - Sync to another AZ: zero RPO for an AZ loss, a few ms of latency per commit.
   - Sync cross-region: zero RPO for a region loss, but every commit pays cross-region RTT. If the remote region is unreachable, writes block unless you degrade.
   - Async cross-region: RPO = replication lag at failure time. Usually sub-second, but it grows under load, which is exactly when failures happen.
3. **DR tiers.**
   - *Backup & restore*: data copied to another region (object storage, cross-region snapshot copy). RTO = provision + restore + replay.
   - *Pilot light*: data replicated continuously, minimal infra (DB replica) running, app tier off. Spin up on demand.
   - *Warm standby*: full stack running scaled down; scale out on failover.
   - *Active-passive hot*: full capacity standing by.
   - *Active-active*: both regions serve traffic.
4. **Active-active data strategies.**
   - **Home-region partitioning.** Each user/tenant/account is owned by one region, so writes for that key only happen there and there are no conflicts. Other regions read async copies or forward writes.
   - **Conflict resolution.** Last-writer-wins (loses data under clock skew), CRDTs (counters, sets), or application merge.
   - **Global uniqueness** (usernames, idempotency keys) needs a single authority or a consensus-backed global store (Spanner, CockroachDB), costing cross-region latency.
5. **Failover steps.**
   1. Detect the failure: health checks from several vantage points, sustained over a window to avoid flapping.
   2. Decide: automatic for stateless tiers; often a human-approved runbook for the primary database.
   3. **Fence** the old primary so it can't accept writes if it comes back. Revoke its credentials, stop its writers, use an epoch/term number that clients check, or STONITH.
   4. Promote the replica (`pg_promote()` in Postgres; managed services have APIs).
   5. Shift traffic: DNS (bounded by TTL and resolvers that ignore it), global anycast LB or Global Accelerator (faster), or client-side region lists.
   6. Re-point dependents: caches, queues, CDC consumers.
6. **Failback** is a second migration. The old primary has diverged (unreplicated writes), so it must be rebuilt from the new primary, not simply reattached. Decide what happens to the lost transactions: reconcile them or record them as lost.
7. **Backups vs replication.** Replication copies `DELETE FROM users` and corrupt writes within milliseconds. Backups + WAL archives (PITR) let you restore to "1 minute before the bad migration". Keep backups in a separate account with immutability (object lock) so one compromised credential can't delete both.
8. **Hidden single-region dependencies** decide the real RTO: identity provider, secrets manager, container registry, DNS provider, CI/CD, feature-flag service, the observability stack you need in order to see the outage, and the people (on-call access, runbooks stored in the dead region).
9. **Rehearsal.** Game days where you actually evacuate a region. Restore drills that time the full path to a serving system. Chaos experiments with injected replication lag. Measured RPO/RTO replace the numbers on the slide.

## Trade-offs

| Strategy | RPO | RTO | Cost | Complexity | Typical use |
|---|---|---|---|---|---|
| Backup & restore (cross-region copies) | Hours (backup interval) | Hours–day | $ | Low | Internal tools |
| PITR (base backup + WAL archive) | Minutes | Hours | $ | Low-med | Most databases, also protects against bad deletes |
| Pilot light | Seconds (async lag) | 30 min – hours | $$ | Medium | Cost-sensitive production |
| Warm standby | Seconds | Minutes | $$$ | Medium | Customer-facing SaaS |
| Active-passive hot | Seconds | Minutes (DB promote) | $$$$ | Med-high | Payments, critical APIs |
| Active-active, home-region partitioned | Replication lag for the failed region's own writes (seconds) | Seconds to minutes: traffic shifts at once, but the failed region's users can write only after they are re-homed and the old region is fenced | $$$$ | High | Global consumer apps |
| Active-active, globally consistent DB | 0 | Seconds | $$$$$ | High + latency | Global ledgers, inventory |

## Failure modes in production

- **Failover "worked" but writes were lost** → async replica promoted with lag; the RPO was never measured → monitor replication lag as an SLO; sync replication for the subset that needs zero RPO.
- **Split brain: both regions accepted writes** → old primary came back and clients still pointed at it; no fencing → epoch-based fencing, revoke credentials on failover, block writes on stale term.
- **Region B is up but nothing works** → secrets, IdP, or image registry only exist in region A → dependency inventory; replicate them; test with region A blackholed.
- **Restore took 14 hours instead of the documented 2** → never rehearsed; data grew 10×; WAL replay is slow → scheduled restore drills with timing; incremental backups; parallel restore.
- **Flapping failovers** → automatic DB failover on a 30-second network blip → require sustained failure from multiple vantage points; human approval for stateful tiers.
- **Backups deleted along with production** → same account and credentials → separate backup account, object lock / immutability, restricted delete permissions.

## Worked interview answer

*"Our payments API runs in one AWS region. Leadership wants it to survive a region outage. What do you propose?"*

"First I'd pin down the numbers with the business, because they drive cost. For payments a typical ask is an RPO of seconds and an RTO under 30 minutes. They also need to understand that zero RPO across regions means paying cross-region latency on every commit.

I'd build it in layers:
1. Make sure we're solid against AZ failure: multi-AZ database with synchronous standby, app spread across three AZs. That covers most real incidents.
2. For the region: a warm standby in a second region, with async database replication, a scaled-down app tier, and replicated secrets, images and config. DNS or a global load balancer can shift traffic.
3. Make our idempotency keys and the ledger's unique constraints survive the failover. If a client retries a charge after we fail over, async lag must not let it double-charge. So the PSP call carries our idempotency key, and the PSP dedupes even if our replica missed the original record.
4. Failover is a runbook with automation: detect across vantage points, fence the old primary by revoking its DB credentials, promote, shift traffic, then reconcile anything in the lag window against the PSP's records.
5. Separately, PITR backups in another account, because replication won't save us from a bad migration.

Finally, I'd only claim the RPO and RTO after a game day where we actually evacuated the region and timed it."

## Hands-on lab

Primary plus an async streaming replica on the official `postgres:18` image. The replica clones the primary with `pg_basebackup -R`, which writes `standby.signal` and `primary_conninfo` for you.

`primary-init.sh` (runs once, when the primary's data directory is first created):

```bash
#!/bin/bash
set -e
psql -v ON_ERROR_STOP=1 -U postgres <<'SQL'
CREATE ROLE repl WITH REPLICATION LOGIN PASSWORD 'repl';
CREATE TABLE beats(id bigint PRIMARY KEY, at timestamptz NOT NULL DEFAULT now());
SQL
echo "host replication repl all scram-sha-256" >> "$PGDATA/pg_hba.conf"
```

`docker-compose.yml`:

```yaml
services:
  pg-primary:
    image: postgres:18
    environment:
      POSTGRES_PASSWORD: pw
    volumes:
      - ./primary-init.sh:/docker-entrypoint-initdb.d/primary-init.sh:ro
    ports: ["5436:5432"]
  pg-replica:
    image: postgres:18
    depends_on: [pg-primary]
    user: postgres
    environment:
      PGPASSWORD: repl
    entrypoint: ["bash", "-c"]
    command:
      - |
        until pg_basebackup -h pg-primary -U repl -D /var/lib/postgresql/18/docker -R -X stream; do
          rm -rf /var/lib/postgresql/18/docker/*; sleep 1
        done
        chmod 700 /var/lib/postgresql/18/docker
        exec postgres -D /var/lib/postgresql/18/docker
    ports: ["5437:5432"]
```

Check replication: `docker compose exec pg-primary psql -U postgres -c "SELECT client_addr, state, replay_lag FROM pg_stat_replication"` shows one `streaming` row.

Steps:
1. Add 80 ms delay on the replica to simulate cross-region. The postgres image has no `tc`, so run it from a sidecar that shares the replica's network namespace:

```bash
docker run --rm --cap-add NET_ADMIN --network container:$(docker compose ps -q pg-replica) \
  nicolaka/netshoot tc qdisc add dev eth0 root netem delay 80ms
```

2. Writer (Node, `pg`):
   - Loop `INSERT INTO beats(id, at) VALUES ($1, now())` against the primary as fast as possible.
   - Print the last acknowledged id every 100 ms.
3. Disaster:
   - `docker compose kill -s KILL pg-primary`, and note the last acked id.
   - `docker compose exec pg-replica psql -U postgres -c "SELECT pg_promote()"`.
   - Point the writer at 5437. Measure kill → first successful write: that's your RTO.
   - `SELECT max(id) FROM beats` on the new primary. last_acked − max = rows lost: that's your RPO in rows. Convert to time via `at`.
4. Restore drill: `pg_dump -Fc` the new primary, `pg_restore` into a fresh container, and time it. Then scale the table 10× and time it again to see how RTO grows.

Expected: some lost rows with 80 ms delay under heavy writes, and fewer without delay. Record the actual numbers.

## Node.js angle

- node-postgres connects to one host; it does not implement libpq's multi-host connection strings or `target_session_attrs`. Fail over through an endpoint that moves (DNS name, cluster endpoint, proxy) and reconnect on errors.
- After a failover `pg.Pool` still holds dead clients. Handle `pool.on('error')`, set `connectionTimeoutMillis` and `idleTimeoutMillis`, and treat `ECONNRESET` / admin-shutdown errors as retryable for idempotent work.
- Retries across a failover must carry idempotency keys; the lost-ack window is exactly when a client resends a write that may already have committed.
- Read-your-writes across regions: after a write, pin that user's reads to the primary for a few seconds (cookie or session flag) instead of reading a lagging replica.

## Further reading

- AWS whitepaper, "Disaster Recovery of Workloads on AWS: Recovery in the Cloud": https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-workloads-on-aws.html
- PostgreSQL docs, "High Availability, Load Balancing, and Replication": https://www.postgresql.org/docs/current/high-availability.html
- Google SRE Book, ch. 26 "Data Integrity: What You Read Is What You Wrote"
- Kleppmann, *Designing Data-Intensive Applications*, ch. 5 (multi-leader, conflict resolution)
- Corbett et al., "Spanner: Google's Globally-Distributed Database" (OSDI 2012)
