# Surviving a Region Outage

Full notes: [NOTES.md](NOTES.md)

_Field Note · Infrastructure, Distributed Systems · ~24 min_

## What it covers
Every system eventually loses a datacenter, AZ or region. Multi-region design is about how much data you lose and how long you're down, expressed as RPO and RTO.

## Core ideas to own
- RPO = max acceptable data loss (time). RTO = max acceptable downtime.
- Tiers: backup & restore (hours/hours), pilot light, warm standby, active-passive (seconds-minutes RPO with async replication), active-active (low RTO and conflict handling; RPO is still the replication lag for the failed region's writes unless the database is globally consistent).
- Multi-AZ inside one region gives high availability with sync replication cheaply; multi-region adds roughly 10–150+ ms RTT depending on the region pair, so cross-region sync replication hurts write latency.
- Async cross-region replication → nonzero RPO on failover.
- Active-active needs data partitioning by home region or conflict resolution (CRDTs, LWW), plus global uniqueness strategy.
- Failover: health detection, DNS/anycast/global LB shift, promote replica, fence the old primary (avoid split brain).
- Backups aren't DR until restore is tested; replication copies deletes and corruption too, so keep PITR.
- Practice: game days, regional evacuation drills; dependencies (auth, secrets, control plane) must also be multi-region.

## Classic traps interviewers probe
- Promising zero RPO with async replication.
- Untested restores.
- Hidden single-region dependency (IAM, a config service, a CI system).
- Automatic failover flapping on a transient blip; no fencing.

## How to test your understanding here
1. Self-quiz:
   1. Define RPO and RTO with an example.
   2. Why not sync replication across regions for everything?
   3. What's the main extra problem of active-active?
   4. Why does replication not replace backups?
   5. What is fencing during failover?
   <details><summary>Answers</summary>

   1. RPO 5 min = can lose last 5 min of writes; RTO 30 min = back up within 30 min.
   2. Every write pays cross-region RTT; a region outage can block writes.
   3. Conflicting concurrent writes in different regions.
   4. Replication copies accidental deletes and corruption instantly.
   5. Preventing the old primary from accepting writes (STONITH, revoking credentials, epoch tokens).
   </details>
2. Hands-on: docker compose two Postgres (primary + async replica) on the official `postgres:18` image (replica cloned with `pg_basebackup -R`), with `tc qdisc add dev eth0 root netem delay 80ms` applied from a `nicolaka/netshoot` sidecar sharing the replica's network namespace (the postgres image has no `tc`). Write continuously, kill the primary, promote the replica (`pg_ctl promote` / `SELECT pg_promote()`), and count missing rows = your measured RPO. Time from kill to first successful write = RTO. Then do a `pg_dump` restore drill and time it.

## Links to practice items
- Copies vs Splits: Replication and Partitioning, Log Before You Write: WAL and Crash Safety
- One Platform, Many Tenants, Money Movement Ledger and Bank Matching (design it)
