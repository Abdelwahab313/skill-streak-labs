# Running the 45-Minute Design Interview

Full notes: [NOTES.md](NOTES.md)

_Field Note · Interview, Fundamentals · ~12 min_

## What it covers
How to run a 45-minute open-ended design interview as a fixed sequence (requirements, estimation, API and data model, high-level design, one deep dive, wrap-up) instead of improvising.

## Core ideas to own
- Time-box each phase: ~5 min requirements, ~5 min estimation, ~5 min API and data model, ~10 min high level, ~15 min deep dive, ~5 min wrap-up.
- Split requirements into functional (what it does) and non-functional (latency, availability, consistency, scale). Write them down where the interviewer can see them.
- Estimation exists to justify decisions (one box vs sharded, cache size, queue throughput), not to show arithmetic.
- API first, then data model: the access patterns from the API choose the storage and keys.
- High-level diagram should be boring and complete before any optimisation.
- Pick one deep dive where the system is hardest (hot keys, contention, consistency, fan-out) and go deep; offer the choice to the interviewer.
- Always close with failure modes and what you would monitor.

## Classic traps interviewers probe
- Jumping into Kafka/Cassandra before stating requirements.
- Estimating numbers and never using them.
- Spreading thin over five deep dives instead of finishing one.
- Not asking about read/write ratio, consistency needs, or multi-region.
- Ignoring the interviewer's hints that redirect the deep dive.

## How to test your understanding here
1. Self-quiz:
   1. What are the six phases, in order, and roughly how long each?
   2. Why does the API come before the data model?
   3. Name three non-functional requirements you should always ask about.
   4. What makes a good deep-dive choice?
   5. What should the wrap-up contain?
   <details><summary>Answers</summary>

   1. Requirements, estimation, API and data model, high level, deep dive, wrap-up; ~5/5/5/10/15/5.
   2. Access patterns from the API decide keys, indexes and storage engine.
   3. Latency target (p99), availability target, consistency model, scale (QPS, data size), durability.
   4. The part with the biggest risk or contention, the one the interviewer signals interest in.
   5. Failure modes, monitoring/alerts, and what you would do with more time.
   </details>
2. Hands-on: set a 45-minute timer and run the sequence aloud on "Short Links Service" (03-blueprints). Record yourself. Expected: every phase visible on a single page of notes, with the estimation numbers referenced in at least two later decisions.

## Links to practice items
- Short Links Service, Gateway Throttling Service (all 03-blueprints items)
- Napkin Math for Capacity
