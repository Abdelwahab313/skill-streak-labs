# Running the 45-Minute Design Interview

_Field Note · Interview, Fundamentals · ~12 min_

## Mental model

A system design round is not a knowledge quiz; it is a 45-minute simulation of you leading a design review. The interviewer is grading whether you can turn an ambiguous prompt into a defensible design while making your reasoning visible. The winning move is a fixed sequence you run every time, so your working memory goes to the problem instead of to "what do I do next". Each phase produces an artifact that the next phase consumes: requirements constrain the numbers, numbers constrain the architecture, and the architecture tells you which component deserves the deep dive.

```
 0-5 min        5-10 min       10-15 min        15-25 min           25-40 min        40-45
+-----------+  +-----------+  +-------------+  +---------------+  +--------------+  +--------+
|Requirements|->| Estimation|->| API + data  |->| High-level    |->| ONE deep dive|->| Wrap-up|
|func / NFR |  | QPS, store|  | model       |  | boxes+arrows  |  | + failure    |  | risks, |
|scope cuts |  | peak, BW  |  | (contracts) |  | happy path    |  |   modes      |  | next   |
+-----------+  +-----------+  +-------------+  +---------------+  +--------------+  +--------+
       ^                                                                  |
       +-------------- numbers and requirements get cited here -----------+
```

## Mechanics

**1. Requirements (about 5 minutes).** Split into functional ("users create short links, links redirect") and non-functional ("redirect p99 under 50 ms, 99.9% availability, links never change target"). Ask questions that change the design, not trivia: read/write ratio, consistency needs, multi-region or not, expected scale, retention. Then state scope cuts out loud: "I'll skip analytics and custom domains unless you want them." Write the list where the interviewer can see it.

**2. Estimation (about 5 minutes).** Turn the scale into four numbers: average QPS, peak QPS (usually 2-10x the average), storage over the retention period, and bandwidth. Use round numbers: 1 day ≈ 10^5 seconds (86,400), so 100M requests/day ≈ 1,000-1,200 QPS average. Each number must lead to a decision: "1,200 writes/s fits one Postgres primary; 100k reads/s does not, so reads need a cache."

**3. API and data model (about 5 minutes).** Write two to five endpoints with method, path, request and response, and the important status codes. Then write the tables or documents with their primary key and access pattern. The access pattern picks the store: point lookups by key fit KV or relational, range scans need ordered keys, and relationship-heavy queries need relational.

**4. High-level design (about 10 minutes).** Draw the happy path end to end: client → LB → stateless service → cache → DB, plus any async path (queue → worker). Narrate one request through the diagram. Keep it boring; the interviewer is checking that the pieces connect, not that you know exotic components.

**5. Deep dive (about 15 minutes).** Pick the component where the hard requirement lives, or let the interviewer pick it. Go two levels down: data layout, concurrency control, failure behaviour, and how it scales. For a URL shortener that is ID generation and the hot-key cache; for ticket booking it is seat locking. Name the failure modes and what the system does when each one happens.

**6. Wrap-up (about 5 minutes).** List bottlenecks, what you would monitor (the SLO metrics), and what you would build next. That shows ownership.

**Signals interviewers score** (paraphrasing common rubrics): problem navigation, solution design, technical depth, trade-off communication, and handling of new constraints. Notice that "knew the most components" is not on the list.

## Trade-offs

| Choice in the round | Upside | Risk | When to choose it |
|---|---|---|---|
| Ask many clarifying questions | Precise scope | Burns 10+ minutes | Only questions whose answers change the design |
| Skip estimation | More time to draw | Design is not anchored; the interviewer asks "how big?" anyway | Never fully; at least compute QPS and storage |
| Breadth-first design | Shows the full system | Shallow; no proof of depth | Mid-level rounds |
| Early deep dive | Shows depth | Missing pieces; may pick the wrong one | When the interviewer explicitly steers you |
| Let the interviewer pick the deep dive | Aligns with their rubric | Can land on your weak area | Offer two options, then let them choose |

## Failure modes in production (of the interview)

- **Symptom:** you have a beautiful diagram at minute 40 and no depth. **Cause:** you never time-boxed the high-level design. **Fix:** check the clock at the phase boundaries; say "I'll stop here and go deep on X."
- **Symptom:** "Why Cassandra?" and you have no answer. **Cause:** you picked a technology before naming the access pattern. **Fix:** say the pattern first ("write-heavy, key-based, no joins"), then the store.
- **Symptom:** the interviewer adds "now make it multi-region" and you redraw everything. **Cause:** no separation between stateless and stateful parts. **Fix:** say which parts are stateless (just replicate them) and which are stateful (pick a replication strategy for those).
- **Symptom:** the numbers are never used again. **Cause:** you estimated as a ritual. **Fix:** after each number, finish the sentence "...therefore we need/don't need ...".
- **Symptom:** long silence while you think. **Cause:** thinking privately. **Fix:** narrate the options: "Two choices here: A gives X, B gives Y; given our read-heavy requirement I'll take B."

## Worked interview answer

*Prompt: "Walk me through how you approach a design question."*

"I run the same sequence every time so I can spend my attention on the problem. First, five minutes of requirements. I separate what the system does from how well it must do it: latency, availability, consistency, durability. I ask only questions that change the design, like the read/write ratio or whether stale reads are acceptable, and I state what I'm cutting.

Then a quick estimate: average and peak QPS, storage over the retention period, and bandwidth. I keep the numbers round and tie each one to a decision, for example 'peak writes are 5k/s, which is borderline for one Postgres primary, so I'll keep the write path simple and partition by tenant if needed.'

Next I pin the contract: a few endpoints with status codes, and the data model with primary keys and access patterns, because the access pattern decides the store.

Then the high-level diagram: I trace one request through it so we agree the happy path works.

Most of the time goes to one deep dive, the component carrying the hardest requirement. There I talk about data layout, concurrency, what happens when each dependency fails, and how it scales. I usually offer two candidates and ask which one you'd like.

I finish with the bottlenecks, the SLO metrics I'd alert on, and what I'd build next. Throughout, when I make a choice I say what I'm giving up."

## Hands-on lab

1. Pick `03-blueprints/01-short-links-service`. Set a 45-minute timer. Record audio on your phone.
2. Use one sheet with six boxes labelled with the phases. Fill them in order.
3. Stop at each boundary: minute 5, 10, 15, 25, 40. Note how far off you were.
4. Afterwards, listen back and count:
   - how many design decisions cited a number from your estimate (target: 2 or more);
   - silences longer than 10 seconds (target: 0, narrate instead);
   - whether you named at least 3 failure modes in the deep dive.
5. Expected result on the first try: you overrun the high-level design by about 5 minutes. Re-run with `02-gateway-throttling` and compare.

## Node.js angle

- When you sketch the service, say where the event loop forces a choice: CPU-heavy steps (image resize, PDF rendering, large JSON transforms, bcrypt) go to `worker_threads` or a separate worker service, never the request path.
- Size capacity per process, not per box: one Node process uses one core for JavaScript, so a 16-core host is 16 processes (`node:cluster`, PM2, or one container per core).
- In the deep dive, name concrete limits: `pg.Pool` `max` (default 10 — verified, node-postgres docs, 2026-10-27) × processes × pods must stay below Postgres `max_connections`.
- Pick event-loop delay (`perf_hooks.monitorEventLoopDelay`) as the saturation signal in the observability part; CPU% hides a single blocked loop.

## Further reading

- Martin Kleppmann, *Designing Data-Intensive Applications*, chapter 1 (reliability, scalability, maintainability vocabulary).
- Alex Xu, *System Design Interview*, volume 1, chapter 3 ("A framework for system design interviews").
- Google SRE Book, chapter 4 "Service Level Objectives": https://sre.google/sre-book/service-level-objectives/
- Jeff Dean, "Numbers Everyone Should Know" (LADIS 2009 talk), for estimation anchors.
