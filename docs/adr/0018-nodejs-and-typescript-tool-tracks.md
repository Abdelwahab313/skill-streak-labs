---
status: accepted
---

# Add `nodejs` and `typescript` as two schema-1 tool tracks, held out of the launch bundle

No track tests the Node.js runtime: `nestjs` tests the framework (and is frozen, ADR-0003), and `backend-engineering` holds strategy, not tool facts. The skill-gap research ranked TypeScript / JavaScript third among uncovered skills (docs/skill-gap-research-2026-09-28.md). After a grill on 2026-10-01 we add two tracks, one skill each: `nodejs` (the runtime) and `typescript` (the type system and compiler, plus a `js-semantics` domain for the JavaScript underneath, so plain-JS learners are served too). Both are tool tracks like `sql` and `appsec` (ADR-0009): schema 1, plain `### Why not`, launch formats only, 30 lessons each (L1 6 · L2 8 · L3 8 · L4 4 · BR 4), held out until the MVP checkpoint.

Pins: **Node 26** and **TypeScript 7.0.2**. On 2026-10-01 Node 24 is Active LTS but enters maintenance on 2026-10-20, and Node 26 becomes LTS on 2026-10-28 (nodejs/Release schedule.json); the tracks ship after the checkpoint, so pinning 24 would ship a maintenance line. Items using a feature newer than Node 22 carry `min_version`, and the pilots are re-run on the Node 26 LTS build after 2026-10-28. TS 7.0.2 is npm `latest` (the Go-native compiler); config items follow 7.0, where removed options are wrong answers.

## Considered Options

- **One combined "Node.js & TypeScript" track.** One slug, but a track is one skill (CONTEXT.md); weights would mix runtime and type-system material, and a learner refreshing one half gets cards from both.
- **A JavaScript-only language track, TypeScript later.** Wider audience, but skips the type-system knowledge teams use daily; the `js-semantics` domain covers JS inside `typescript` instead.
- **Separate `javascript` and `typescript` tracks (three new tracks).** Cleanest boundaries, triple the pilot and re-verification cost for tracks held out anyway.
- **Scenario tracks or schema 2.** Node and TS items are behaviour and defect facts with one answer verifiable by running; verdict reveals invite invented `wins when` cases, and schema 2 adds formats the MVP renderer cannot show.
- **Pin Node 22 + TS 6.0** to match the `nestjs` pin. Aligned cross-lists, but the tracks would be born on a maintenance line and a pre-Go compiler.

## Consequences

- A fact's home is where its mechanism lives: Promise and microtask ordering in `typescript`; `nextTick`, `setImmediate`, libuv, streams, modules, npm mechanics in `nodejs`; supply-chain attacks in `appsec`; scaling strategy (cluster vs workers vs processes) in `backend-engineering`; Nest usage in `nestjs`. Others reach a fact by `also`, never by restating it. Existing event-loop items in other tracks are cross-listed into `nodejs`, not rewritten; they do not count toward `nodejs` progress.
- Rollout follows ADR-0009: three pilot lessons per track, cold re-key, owner review, then fan-out.
- Two more tracks join the recurring re-verification cost, and Node's yearly LTS cadence means a repin each October.
