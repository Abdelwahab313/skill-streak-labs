---
title: SkillStreak authoring guide
status: canonical
created: 2026-09-18
updated: 2026-10-01
---

# Authoring guide

How to write questions that clear SkillStreak's quality bar. Format mechanics
live in `SCHEMA.md`; this file is the *judgment* layer. The bank (Postgres) is
the source of every question, and `bank.py put` is the gate: a question that
breaks a rule below never reaches a change set. The product's entire
quality claim is "verified correctness" — AI-generated competitor banks are
subtly wrong, ours are not. Every rule here exists to keep that claim true.

Item-writing rules below are adapted from the NBME Item-Writing Guide
(nbme.org, "Constructing Written Test Questions"), Haladyna/Downing/Rodriguez
(2002), and SuperMemo's Twenty Rules of Formulating Knowledge
(supermemo.com/en/blog/twenty-rules-of-formulating-knowledge). Blueprint
weights come from the sources cited in `TRACKS.md`.

## Quality rules (non-negotiable)

1. **Every fact traces to a primary source URL.** Language spec, official
   docs, exam guide, RFC — not blogs, not tutorials, not training-data recall.
   The question's `source` field is that URL; `last_verified` is the date you
   actually opened it. A question without both cannot reach `verified`
   status.
2. **Code must be plausibly runnable.** Correct syntax for the pinned version,
   real flags, real API fields/versions, real function signatures. For
   `predict-output` the stated output must be what the pinned toolchain
   actually prints — run it if there is any doubt. In schema-2 lessons,
   running is mandatory: every item with runnable code carries
   `reveal.verified_output` pasted from a real run, and compiler errors,
   panics, race reports and profiler output are captured, never hand-written.
   A Kubernetes manifest must pass `kubectl apply --dry-run` mentally: real
   `apiVersion`, real field names.
3. **Distractors are real misconceptions, not noise.** Each distractor is
   something a competent-but-wrong engineer actually believes: the adjacent
   command, the pre-deprecation flag, the behavior of the *other* similar
   type, the off-by-one everyone makes. `reveal.why_not` must name the
   misconception. If you cannot name it, the distractor is filler — replace it.
4. **One defensible key.** The correct answer is the *only* correct answer
   given the stem. Homogeneous options: same category, similar length and
   grammar as the key (length/specificity mismatches cue test-wise guessers).
5. **Stem-first ("cover the options" rule).** A knowledgeable user must be
   able to answer from the stem alone before seeing options. Banned stems:
   "Which of the following is true/correct?", "All of the following EXCEPT…".
6. **Banned options:** "All of the above", "None of the above", combination
   options ("Both A and B"), True/False pairs. Partial knowledge defeats all
   of them.
7. **Positive phrasing.** No negative stems (`NOT`, `EXCEPT`), no absolute
   determiners (`always`, `never`) in options — they cue elimination.
8. **Atomic items (minimum-information principle).** One fact or one decision
   per question. A card testing a flag's name *and* its default *and* its unit
   is three cards. Atomic items let FSRS schedule each fact at its own
   interval and make wrong answers diagnostic.
9. **Test what matters.** No trivia (release dates, header order,
   who-wrote-it). If forgetting the fact would never bite in an incident,
   an interview, or a review — cut it.
10. **`reveal.why` teaches the mechanism.** 1–4 sentences explaining *why*, not
    restating *what*. The explanation is the product's teaching moment; a
    lazy Why wastes the user's wrong answer.

## Difficulty tagging

`difficulty` 1–5 is the XP a right answer earns; the scheduler does not use it.
Tag by *who gets it wrong on first sight*, not by how obscure the fact feels:

| d | First-sight failure profile |
| :---: | --- |
| 1 | Only someone who never used the skill misses it |
| 2 | Rusty practitioners miss it (typical L1–L2) |
| 3 | Active practitioners miss it ~half the time (L2–L3) |
| 4 | Cert-holders miss it; edge cases, defaults, limits (L3–L4) |
| 5 | Specialists argue about it before agreeing (L4–BR) |

Keep difficulty within the lesson's level band (see ladder in `SCHEMA.md`).
One deliberate stretch question per lesson (band max +0) is fine; two is a
mislevelled lesson.

## Format variety quotas (per 12-question lesson)

A daily loop dies of monotony. Per lesson:

- **≤5 plain `mcq`** — MCQ is the fallback, not the default.
- **≥4 code/config-grounded items** (`predict-output`, `fill-blank`,
  `debug-snippet`, `cloze-config`) for any skill that has code or config.
  For `system-design`, substitute `what-breaks` and `order-steps`.
- **≥1 `what-breaks`** at L2 and above.
- **≥1 `order-steps` or `command-recall`** where the skill has procedures
  (kubernetes, postgres, aws-cloud, go tooling).
- **≥3 distinct formats** in every lesson, ≥4 at L3+.

BR lessons: every question carries a `reveal.probe`; at most 2 plain `mcq`.

### Schema-2 quotas (enriched lessons, ~20 items)

These replace the quotas above for lessons whose row has `schema_version: 2`.
Variants count toward the item total but not toward format minimums.

| Rule | L1 | L2 | L3 | L4 | BR |
| --- | :---: | :---: | :---: | :---: | :---: |
| Plain `mcq`, maximum | 4 | 4 | 3 | 3 | 2 |
| Hands-on (`tap-line`, `parsons`, `trace-state`, `scheduler`, `make-it-break`, `min-edit`, typed `predict-run`), minimum | 6 | 6 | 6 | 5 | 3 |
| `trap: true`, minimum | 2 | 3 | 3 | 3 | 3 |
| Tool output (`compiler-says`, `read-the-output`), minimum | 1 | 1 | 2 | 3 | 1 |
| `review-diff`, minimum | 0 | 1 | 2 | 2 | 2 |
| `case-file`, exactly | 0 | 1 | 1 | 1 | 1 |
| Items with a `variant_of` sibling, minimum | 4 | 4 | 4 | 3 | 0 |
| Distinct formats, minimum | 5 | 6 | 7 | 7 | 4 |

- **Intent coverage:** at least 4 items tagged with each of `learn`, `refresh` and
  `polish`.
- **`version-shift`:** use it wherever the topic's behavior changed in a
  release the Refresh user may have missed.

## Key and distractor hygiene (all tracks)

Test-wise guessing must score like random guessing. The app shuffles options,
but shuffling hides the letter, not the length or the wording, so the gates
apply to the authored text. Measured on 2026-09-25 on the markdown bank: 6 of
7 tracks keyed `A` in 95–100% of option items, and the key was the strictly
longest option in 70–92% of option items in every track, linux included (77%)
despite its even letter spread.

**All lessons (hard gates):**

- Keys are spread across A–D. No single letter is the key in more than 50% of
  a lesson's option items.
- The key is not systematically the longest option. The key is the strictly
  longest option in at most 40% of a lesson's option items.

**Schema-2 lessons (stricter):**

- No letter is the key in more than 40% of a lesson's option items.
- The key is the strictly longest option in at most 35% of them.
- All options are within ±30% of each other's length.

**Every lesson:**

- Distractors are as specific and as carefully hedged as the key. Precision
  only in the key is a tell.
- No joke distractors.

## Stems and voice (schema 2)

- At L2 and above, at least half of the stems put the learner in a job moment:
  a failing CI line, a PR comment, an on-call page, a teammate's claim. At L1,
  playful concrete scenarios are fine.
- Stems are at most two sentences. Put the detail in code, not prose. Use
  concrete values.
- Wit lives in `title` and `reveal.handle` only. No emoji, no exclamation marks,
  no praise copy. Banned words: "delve", "crucial", "leverage", "robust",
  "seamless".
- Content is skin-neutral: no exit codes, pods or uptime vocabulary. The UI
  skin owns that.
- **Never invent an incident.** A real-world anchor needs a source URL
  (e.g. go.dev/blog/loopvar-preview → Let's Encrypt's loop-variable bug,
  bugzilla.mozilla.org/show_bug.cgi?id=1619047).

## Bar-raiser rubric

A question is BR-grade only if it scores yes on **all four**:

1. **Tradeoff, not lookup.** The stem forces a choice between defensible
   alternatives under stated constraints ("100:1 read/write, p99 < 50ms,
   3-person team") — and changing one constraint would change the key.
   If the answer is findable in one doc page, it is L3/L4, not BR.
2. **Failure-mode reasoning.** The wrong options fail *somewhere specific*
   (under load, during a partition, at scale-out, on failover), and
   `reveal.why_not` names where. "Slower" is not a failure mode; "thundering
   herd on cache expiry" is.
3. **Survives the three-layer probe.** The `reveal.probe` follow-up must be
   answerable *from the Why* — the explanation carries enough depth that a
   panel's "and what if…?" doesn't collapse it. (Bar-raiser interviews
   probe three layers deep; rehearsed answers run out at layer three.)
4. **Defend-your-choice framing.** Prefer stems shaped as "you chose X;
   which argument best defends it against Y" or "which constraint would flip
   this decision" over "which is best". Senior panels grade the defense,
   not the pick.

BR questions still have exactly one defensible key *given the stated
constraints* — the constraints are what make an opinion question gradeable.

## Scenario tracks (backend-engineering, frontend-engineering, sre)

These tracks test the choice of strategy for a job task on a running system.
A fact findable in one tool's docs belongs to that tool's track; cross-list
it with the question's `also` list of lesson ids instead of duplicating it.
Verdict mechanics are in `SCHEMA.md` → "Tradeoffs".

- **Lesson form and quotas.** Schema 1 (8–15 questions, target 12; BR 10).
  These replace the per-lesson quotas above: at most two thirds of the items
  are option items (`mcq`, `what-breaks`, each with `reveal.tradeoffs`); at
  least 2 evidence items (`debug-snippet`, `cloze-config`, `predict-output`)
  built on a real log line, config, query plan or trace; at least 1
  `order-steps`. BR items still carry `reveal.probe`.

- **Verify the mechanisms, and let the constraints gate the pick.** No doc
  states that a strategy "fits". Every `breaks at` and `wins when` must rest on
  a mechanism that is sourced or reproduced, and the key must then follow from
  the stated constraints plus those mechanisms.
- **Primary sources:** sre cites sre.google (SRE book, workbook); backend
  cites RFCs and IETF drafts, database and broker docs, and vendor API docs
  for a practice (e.g. Stripe on idempotency); frontend cites web.dev, MDN,
  the WAI-ARIA Authoring Practices and framework docs. Blogs stay banned.
- **Reproduce where cheap.** A failure point demonstrable in about 50 lines
  (lock expiry, retry double-write, hydration mismatch, migration lock wait)
  is run, and the item carries `reveal.verified_output`.
- **Scenarios are openly hypothetical** ("your team, 2 devs, ships Friday").
  A real incident still needs its postmortem URL.
- **Converts: `bank.py put` accepts it.** Prose blocks are paragraphs,
  bullets, fenced code and pipe tables only; headings, numbered lists, HTML,
  unpaired backticks and fences inside bullets are rejected.
- **Cold re-key.** In the verify pass, a second agent answers each item from
  the stem and constraints alone, working from the answer-free copy that
  `bank.py blind <lesson> <out.yaml> --draft` writes. A different pick means
  the constraints are underspecified: rewrite the item, don't argue for the
  key.

## Tool tracks added after the freeze (sql, appsec)

Schema 1 with plain `reveal.why_not`; the per-lesson quotas above apply, with only
launch formats (`mcq`, `what-breaks`, `debug-snippet`, `fill-blank`,
`cloze-config`, `predict-output`, `order-steps`, `command-recall`) so every
item renders in the MVP app. A diff under review is a `debug-snippet`; a log or
tool output is a `predict-output` or `debug-snippet`.

- **Job moments.** At L2 and above, at least half of the stems put the learner
  in a job moment (a wrong report, a PR diff, a failing port, an advisory, a
  pentest finding on your own app). A bare "what does this print?" is not one.
- **Leads, not sources.** modern-sql.com, use-the-index-luke.com and the
  PortSwigger Web Security Academy may be used to find material, never as the
  `source` URL. OWASP WSTG may be cited only for what a finding looks like; the
  mechanism cites a cheat sheet, RFC, spec or vendor doc.
- **Real incidents are named.** An advisory or CVE item names it and links its
  first-party page (GHSA, NVD, vendor advisory).
- **Defensive only (appsec).** Items teach detection and fixes. A payload
  appears only at the level needed to recognise the flaw in your own code; no
  exploit chains, no real third-party targets. Reproductions run on localhost
  in containers, with `--network none` where the item allows it.
- **Cold re-key** (see "Scenario tracks") applies to every lesson in both
  tracks.

## Content-rot policy

DevOps content rots fast; a wrong answer about a deprecated flag destroys the
quality claim faster than a missing lesson.

**Version pins (every lesson row declares one in `version_pin`):**

| Skill | Pin | Notes |
| --- | --- | --- |
| go | `Go 1.27` | re-pinned 2026-09-25 from 1.23 (go1.27.0 released 2026-08-19); each lesson moves to the new pin when it is enriched to schema 2; behavior that changed since 1.18 becomes `version-shift` items; spec-level facts may cite go.dev/ref/spec undated |
| kubernetes | `Kubernetes 1.31+` | CKA tracks additionally note curriculum version (v1.35 as of 2026) |
| postgres | `PostgreSQL 16/17` | note when 16 and 17 differ; key on the pinned major |
| system-design | none | pin only when citing a concrete system's limit (then name version/date) |
| algorithms | none | timeless; still cite a source (CLRS chapter, canonical writeup) |
| aws-cloud | `CLF-C02 exam guide` | pin to the exam version, not the console UI; re-pin when AWS retires the code |
| linux | `Linux kernel 6.x` | Ubuntu 24.04 / RHEL 9 userland; kernel-behavior facts cite docs.kernel.org, tool facts cite man7.org |
| rust | `Rust 1.98 (edition 2024)` | rustc 1.98.1 (2026-09-01); behavior that changed across editions names the edition in the stem and carries `min_version`; compiler errors and panic wording are quoted from real rustc output and re-checked on re-pin, because wording drifts between releases |
| nestjs | `NestJS 12.x (Node 22)` | 12.1.0 released 2026-09-23 (v11 is `legacy`); v12 ships ESM and defaults to Vitest; Express 5 route syntax; re-run code items on each minor, because routing and lifecycle behavior shifted across 11→12 |
| data-intensive | `DDIA 2nd ed. (2026)` | concept facts cite papers, jepsen.io or the book chapter by title (never by number); concrete system behavior names its version in the stem |
| agentic-engineering | `MCP 2026-07-28 / vendor docs 2026-09` | fastest-rotting skill: test mechanisms, never model names, prices or benchmark numbers; API field names copied from the docs page opened on `last_verified` |
| ai-fundamentals | none (concepts); code pins its libraries | concept facts cite the arXiv paper; code items pin what they ran on (Python 3.12, NumPy 2.5, PyTorch 2.14, tokenizers 0.23); a model may be named only as the artifact an item ran on (the `gpt2` tokenizer) or as a cited paper's subject, never with a capability, ranking, parameter-count or benchmark-score claim; method names (FlashAttention, QLoRA) are techniques, not models |
| backend-engineering | none (concepts); code pins what it ran on | e.g. PostgreSQL 17, Go 1.27, Node 22, named in `reveal.verified_output` |
| frontend-engineering | none (concepts); code pins what it ran on | framework version as reported by npm on the authoring date, never recalled |
| sre | none | practice facts cite sre.google (SRE book, workbook) |
| sql | `PostgreSQL 17, MySQL 8.4 LTS, SQLite 3.51` | every code item is run on each engine it names and pastes the real output with the version line; dialect facts cite postgresql.org/docs/17, dev.mysql.com/doc/refman/8.4 and sqlite.org; the ISO standard is paywalled, so cite each engine's conformance page instead; the app's own SQLite is 3.50.3 (`node_modules/expo-sqlite/vendor/sqlite3/sqlite3.c`, expo-sqlite 57.0.3), so a `sql-L2-07-sqlite-on-device` item runs on that build too |
| appsec | none (concepts); code pins what it ran on | e.g. Node 22, Express 5, Python 3.12, library versions from `npm view` / `pip index versions` on the authoring date; advisories cite their GHSA/CVE page and the fixed version |
| nodejs | `Node 26` | ADR-0018; on 2026-10-01 Node 26 is Current and becomes LTS on 2026-10-28, so pilots are re-run on the LTS build after that date; items using a feature newer than Node 22 carry `min_version`; every code item runs in `node:26` and pastes the `node --version` line; repin each October |
| typescript | `TypeScript 7.0.2` | ADR-0018; the Go-native compiler, npm `latest` on 2026-10-01; config items follow 7.0, where options removed in 7.0 are wrong answers; TypeScript code runs `tsc` 7.0.2 (and `node:26` when it executes); JavaScript-only `js-semantics` code runs in `node:26` (ADR-0020); each pastes its version line |

**Rules:**

- Any claim that can rot (flag, default, limit, API field, exam domain
  weight) states its pin implicitly via the lesson row's `version_pin`; a
  question that depends on a *different* version than the lesson pin gets its
  own note in the stem ("as of Go 1.22, …") — avoid needing this.
- `last_verified` is per-question and set only by actually re-opening the
  source. Re-verification is batched **quarterly**; anything older than 12
  months blocks `verified` status.
- When a fact changes upstream: `put` the question again in place, bump
  `last_verified`, and keep the id. If the concept itself is deprecated,
  `bank.py retire --cs <id> <qid>` it (never delete — ids are append-only)
  and `put` a replacement question with a new id.
- Never write "in the latest version". Name the version or drop the claim.

## Bank logins

Migration `api/db/migrations/00002_content.sql` creates the group roles
`content_reader` (usage and select on `content`) and `content_writer` (in
`content_reader`; insert and update everywhere, delete on `cross_listing`
only, so questions are retired, never deleted). Login roles are created by
hand per environment; passwords never enter git. `bank.py` reads them from
the environment (`DRAFT_URL`, `DRAFT_READ_URL`, `BANK_READ_URL`,
`BANK_PUBLISH_URL`; see `specs/1-mvp/010-question-bank/plan.md`
"Connections").

Local draft copy (`ss-pg`, defined in `api/docker-compose.yml`, data in the
named volume `ss-pgdata`). `make draft-rebuild` starts it, applies the
migrations, creates the two login roles from `api/db/dev-roles.sql` and runs
`refresh` then `bundle --draft`. While `content/changes/published.log` is empty
the bank is a migrated empty database `bank_empty` on the same container, so the
draft is every committed change set replayed in order; once a set is published,
set `BANK_READ_URL` to the bank first. `make db-backup` dumps the container to
`~/.skillstreak/backups/`; `make db-restore FILE=…` loads a dump into an empty
volume.

```bash
make draft-rebuild
export DRAFT_URL=postgres://bank_writer:writer@localhost:5432/postgres
export DRAFT_READ_URL=postgres://bank_agent:agent@localhost:5432/postgres
```

The bank (Supabase dev project, SQL editor, after the same migration ran
there; through the shared pooler the username is `<role>.<project-ref>`):

```sql
CREATE ROLE bank_agent LOGIN PASSWORD '<generated>' IN ROLE content_reader;
CREATE ROLE bank_publisher LOGIN PASSWORD '<generated>' IN ROLE content_writer;
```

`BANK_READ_URL` (as `bank_agent`) may be shared with agents; `BANK_PUBLISH_URL`
(as `bank_publisher`) is set only in the owner's shell. Neither role can reach
the learner tables in `public`.

## Workflow for an authoring agent

Every command is `.venv/bin/python scripts/bank.py <subcommand>`. Lesson
statuses are `planned`, `drafted`, `verified` and `retired`. Nobody edits
`content/changes/*.yaml` by hand; `put`, `lesson`, `track` and `retire` write
them.

1. Take your lesson ids from `bank.py lesson-status --track <slug>` (every
   lesson with status, target and live count). Never invent a lesson id; a
   new lesson is a row added with `bank.py lesson --cs <id> <file>`. A held
   track is the `held` flag on its row (`bank.py track`).
2. Open a change set: `bank.py changeset new --slug <x> --reason "<why>"`
   creates `content/changes/cs-<yyyymmdd>-<hhmm>-<slug>.yaml` and prints the
   id. Every write below names it with `--cs`.
3. Write questions as YAML per `SCHEMA.md` (schemas in
   `content/schema/<format>.json`). Prose strings carry inline code as
   backtick code spans; a plain string wherever blocks are expected is one
   paragraph; code goes in `|` literal blocks; quote what YAML would coerce
   (`accepted: ['48']`, `min_version: '1.20'`, `last_verified: '2026-09-29'`).
   Cross-list with the question's `also` list of lesson ids.
4. `bank.py put --cs <id> <file.yaml|->` with one question or a list. It
   validates the format's JSON Schema, every rule in this guide and the
   lesson quotas on the lesson as it would be, then records the entry and
   applies it to the draft copy; on failure nothing changes and each broken
   rule is named. A `planned` lesson accepts `draft` questions one at a time
   with the quotas skipped. Read back with `bank.py get <qid> --yaml --draft`
   and `bank.py list --draft --lesson <lesson>`.
5. When every question exists as `draft`, flip the lesson to `drafted` with
   `bank.py lesson --cs <id> <file>`; that run enforces the quotas.
6. Verify: open every `source` URL, confirm the claim, run/trace every code
   snippet, set `last_verified`, and `put` each question again with
   `status: verified` (allowed only once the lesson is not `planned`). Then
   flip the lesson row to `verified` with `bank.py lesson`.
7. Cold re-key: `bank.py blind <lesson> <out.yaml> --draft` writes the
   answer-free copy (order-steps shuffled and relabelled, mapping in
   `<out>.steps`); a second agent answers it, and `bank.py blind --keys
   <lesson> --draft` prints the keys to grade against.
8. Commit only the change set file. `bank.py refresh` rebuilds the draft as
   bank + unpublished change sets whenever it drifts.
9. The owner reviews with `bank.py changeset show <id> --diff` and alone runs
   `bank.py publish <id>`.
