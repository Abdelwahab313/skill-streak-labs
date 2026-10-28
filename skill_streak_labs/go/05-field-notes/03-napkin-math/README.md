# Napkin Math for Capacity

Full notes: [NOTES.md](NOTES.md)

_Field Note · Fundamentals, Interview · ~10 min_

## What it covers
Estimating QPS, storage and bandwidth so the numbers drive concrete decisions (cache size, number of shards, whether one box is enough).

## Core ideas to own
- 1 day ≈ 86,400 s ≈ 10^5 s. 1M requests/day ≈ 12 QPS average.
- Peak = 2-10x average; design for peak.
- Storage = items/day x size x retention x replication factor.
- Bandwidth = QPS x payload size.
- Latency numbers: memory ~100 ns, SSD random read ~100 µs, same-DC round trip ~0.5 ms, cross-continent ~100 ms.
- Rough capacities: one Postgres box handles low thousands of writes/s and tens of thousands of simple reads/s; one Redis node ~100k ops/s.
- Round aggressively; state assumptions; then say what the number implies.

## Classic traps interviewers probe
- Computing numbers and never using them in a decision.
- Forgetting peak factor and replication factor.
- Mixing bits and bytes in bandwidth.
- False precision ("1,157.4 QPS").

## How to test your understanding here
1. Self-quiz:
   1. 100M DAU, 10 writes each per day: average and peak write QPS?
   2. 500M new URLs/year at 500 bytes each, 5 years, RF 3: storage?
   3. Hot 20% of 1B items at 1 KB: cache size?
   4. 10k QPS returning 50 KB: egress bandwidth?
   5. Why does p99 matter more than the average for user-facing work?
   <details><summary>Answers</summary>

   1. 1B/day ≈ 10^9 / 10^5 ≈ 10k QPS average; peak ~30-50k.
   2. 2.5B x 500 B = 1.25 TB, x3 ≈ 3.75 TB.
   3. 200M x 1 KB = 200 GB, a small Redis cluster (or a few big nodes).
   4. 500 MB/s ≈ 4 Gbps.
   5. Requests fan out: a page that touches 100 backends sees at least one backend's p99 on 1 − 0.99^100 ≈ 63% of page loads, so the backend p99 becomes the page's typical latency.
   </details>
2. Hands-on: pick each 03-blueprints problem and write a 5-line estimate (QPS, peak, storage, bandwidth, cache) before designing. Then check one number empirically: `pgbench -c 20 -T 30` against docker Postgres and compare the TPS you get with the "low thousands of writes/s" rule of thumb.

## Links to practice items
- All 03-blueprints problems
- Running the 45-Minute Design Interview
