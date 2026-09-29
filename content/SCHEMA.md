---
title: SkillStreak content schema
status: canonical
created: 2026-09-18
updated: 2026-09-18
---

# Content schema

Canonical format for every question in SkillStreak. Content is markdown-as-data:
no app exists yet, so these files ARE the database. Authoring agents follow this
schema mechanically; anything not expressible in this schema goes back to schema
review, not into a lesson file.

Companion docs:
- `AUTHORING.md` — quality rules, format quotas, bar-raiser rubric, content-rot policy.
- `TRACKS.md` — the skill map and per-lesson tracking backbone.

## File layout

```
content/
  SCHEMA.md            # this file
  AUTHORING.md
  TRACKS.md
  go/                  # one directory per skill, owned by one authoring agent
    go-L1-01-syntax-basics.md     # one file per lesson
    go-L1-02-...
  kubernetes/
  postgres/
  system-design/
  algorithms/
  aws-cloud/
  linux/
  rust/
  nestjs/
  data-intensive/
  agentic-engineering/
  ai-fundamentals/
  backend-engineering/  # scenario tracks, see "Tradeoffs"
  frontend-engineering/
  sre/
  sql/                  # tool tracks, held out of the bundle (ADR-0009)
  appsec/
```

Skill slugs (fixed set): `go`, `kubernetes`, `postgres`, `system-design`,
`algorithms`, `aws-cloud`, `linux`, `rust`, `nestjs`, `data-intensive`,
`agentic-engineering`, `ai-fundamentals`, `backend-engineering`,
`frontend-engineering`, `sre`, `sql`, `appsec`.

The three scenario tracks, `sql` and `appsec` are held out of the launch
bundle until the MVP checkpoint (ADR-0003, ADR-0009).

## Level ladder

| Level | Name | Who passes it comfortably | Difficulty band |
| --- | --- | --- | :---: |
| `L1` | Foundations | Anyone who has completed a tutorial in the skill | 1–2 |
| `L2` | Practitioner | Engineer using the skill weekly on the job | 2–3 |
| `L3` | Professional | Cert-holder grade (CKA / CLF-C02 / EDB Associate level); owns the skill in production | 3–4 |
| `L4` | Expert | Staff/senior specialist; internals, failure modes, performance edges | 4–5 |
| `BR` | Bar-Raiser | Senior-interview panel grade; tradeoff defense, "what breaks", depth probes that survive three follow-up layers | 4–5 |

`BR` is not "harder L4". L4 tests deep *knowledge*; BR tests *judgment* —
tradeoff reasoning, failure-mode prediction, defending a choice against a
plausible alternative. See the bar-raiser rubric in `AUTHORING.md`.

## Lesson

A lesson is a named topic containing **8–15 questions** (target 12);
a `schema: 2` lesson contains **16–24** (target 20), because its quotas
cannot be met in fewer. One
markdown file per lesson, named exactly after the lesson id.

### Lesson id (stable slug — never renamed once created)

```
<skill>-<level>-<nn>-<topic-slug>
```

Examples: `go-L1-01-syntax-basics`, `kubernetes-L3-04-network-policies`,
`system-design-BR-02-caching-tradeoffs`.

- `<nn>` is a two-digit ordinal, unique within (skill, level), assigned in
  `TRACKS.md` — agents take ids from there, never invent them.
- `<topic-slug>` is kebab-case, ≤4 words.
- Question ids append `-q<nn>`: `go-L1-01-syntax-basics-q07`. Question numbers
  are append-only: never renumber; a retired question keeps its id with
  `status: retired`.

### Lesson file frontmatter

```yaml
---
lesson: go-L1-01-syntax-basics     # = filename, = id in TRACKS.md
title: Syntax basics
skill: go                          # one of the skill slugs below
track: language-core               # domain within the skill, from TRACKS.md
level: L1                          # L1 | L2 | L3 | L4 | BR
status: planned                    # planned | drafted | verified | published
version-pin: "Go 1.23"             # per AUTHORING.md content-rot policy
question-count: 12                 # actual count of non-retired questions
schema: 2                          # optional; omit for schema 1 (see "Schema 2")
updated: 2026-09-18
---
```

`track` is the domain used for exam-blueprint weighting (e.g. Kubernetes tracks
mirror CKA domains: `troubleshooting`, `cluster-architecture`, `networking`,
`workloads-scheduling`, `storage`). Valid tracks per skill are enumerated in
`TRACKS.md`.

## Question block

Each question is a `##` section headed by its full id, opening with a fenced
`yaml` metadata block, followed by fixed `###` subsections.

```markdown
## go-L1-01-syntax-basics-q03

```yaml
id: go-L1-01-syntax-basics-q03
format: mcq            # see format enum below
difficulty: 2          # 1–5, FSRS initial-difficulty prior (see AUTHORING.md)
tags: [zero-values, variables]
source: https://go.dev/ref/spec#The_zero_value
last-verified: 2026-09-18
status: draft          # draft | verified | retired
```

### Stem

What is the zero value of a declared but uninitialized `string` in Go?

### Options

- A) `nil`
- B) `""`
- C) undefined until first assignment
- D) `" "` (a single space)

### Answer

B

### Why

Every Go type has a defined zero value; for `string` it is the empty string
`""` (Go spec, "The zero value"). Strings are value types, so they can never
be `nil`.

### Why not

- A) `nil` is the zero value of pointers, slices, maps, channels, funcs and
  interfaces — a real confusion carried over from those types.
- C) Imports the C/undefined-behavior mental model; Go guarantees
  initialization to the zero value.
- D) Confuses "empty" with "blank"; plausible to someone pattern-matching on
  whitespace-trimming bugs.
```

### Metadata fields

| Field | Required | Values |
| --- | :---: | --- |
| `id` | yes | `<lesson-id>-q<nn>` |
| `format` | yes | see format enum |
| `difficulty` | yes | integer 1–5; the FSRS scheduler seeds initial difficulty from it |
| `tags` | yes | 1–4 kebab-case concept tags; used for cross-lesson interference checks |
| `source` | yes | primary-source URL the key fact traces to (docs/spec/exam guide) |
| `last-verified` | yes | ISO date the source was last checked against the claim |
| `status` | yes | `draft` → `verified` → (`retired`) |
| `title` | schema 2 | 2–6 words, specific and a little wry ("Counting into nothing", not "Map question") |
| `intent` | schema 2 | non-empty subset of `[learn, refresh, polish]` — which goal sessions surface the item |
| `trap` | no | `true` when the intuitive answer is wrong; the app pairs it with a confidence prompt |
| `variant-of` | no | id of the parent item; same concept, different values/code, own verified answer |
| `min-version` | when behavior is version-dependent | earliest version the answer holds for, e.g. `"Go 1.22"` |
| `also` | no | lesson ids of other tracks that cross-list the question, e.g. `[postgres-L3-04-locking-migrations]`; the card slots into each at that lesson's level and position, keeps one id and one memory state, and counts toward progress only in its home track |

### Format enum and required subsections

Every format uses `### Stem`, `### Answer`, `### Why`. Additional subsections
per format:

| `format` | Extra subsections | Answer contents |
| --- | --- | --- |
| `mcq` | `### Options` (exactly 4: A–D), `### Why not` | single key letter |
| `predict-output` | `### Code` (fenced, runnable), `### Options` (4) or free-recall, `### Why not` if options | exact output string or key |
| `fill-blank` | `### Code` with exactly one `____` blank | exact token(s); list accepted variants |
| `debug-snippet` | `### Code` (broken), `### Options` (4 candidate diagnoses/fixes), `### Why not` | key letter |
| `order-steps` | `### Steps` (4–6 labelled items, presented shuffled by the app) | correct sequence, e.g. `C, A, D, B` |
| `cloze-config` | `### Config` (fenced YAML/HCL/conf/SQL with exactly one `____`) | exact token; accepted variants |
| `what-breaks` | `### Scenario` (change or failure injected), `### Options` (4) , `### Why not` | key letter |
| `command-recall` | none (stem asks for the command) | exact command; accepted flag-order variants |
| `predict-run` | `### Code` (runnable), `### Options` (4, only when `intent` is exactly `[learn]`) else typed, `### Why not` if options, `### Verified-output` | exact output string or key letter |
| `tap-line` | `### Code` (full snippet; app numbers lines from 1), `### Bug` (defect name), `### Why not` (tempting wrong lines) | line number |
| `parsons` | `### Lines` (correct order; app shuffles), `### Decoys` (1–3 lines, each `- <line> — <misconception>`) | `in order` (the Lines list is the key) |
| `compiler-says` | `### Code`, `### Output` (verbatim compiler/vet output from a real run), `### Options` (4) or tap, `### Why not` | key letter or line number |
| `read-the-output` | `### Output` (verbatim panic / race report / test failure / profiler / escape-analysis output from a real run), optional `### Code`, `### Options` (4), `### Why not` | key letter |
| `trace-state` | `### Code`, `### Frames` (table, one row per step; asked cell shown as `?`) | exact cell value |
| `scheduler` | `### Goroutines` (per-goroutine op list, see ops below), `### Goal` | one valid interleaving + acceptance rule |
| `make-it-break` | `### Code` (function under attack), `### Goal` (panic / wrong result) | acceptance predicate + 2–3 example inputs |
| `min-edit` | `### Code` (broken), `### Expected` (verified output after the fix), `### Verified-output` | accepted edits (one token or one line) |
| `review-diff` | `### Diff` (unified diff), `### Comments` (4 review comments A–D), `### Why not` | `line <n>, <letter>` — the line to block and the comment naming the real risk |
| `same-or-not` | `### Code A`, `### Code B`, `### Verified-output` (both) | `same`, or `different` + the line in A where behavior diverges (both parts graded) |
| `version-shift` | `### Code` or `### Scenario`, `### Options` (4), `### Why not`; `min-version` required | key letter |
| `critique` | `### Explanations` (3 colleague explanations A–C; exactly one conceptually wrong) | key letter of the wrong one |
| `case-file` | `### Scenario`, then `### Step 1` … `### Step n` (3–5), each step a `####`-level copy of another format's subsections | per-step answers under `### Answer` as `1: … 2: …` |

Rules that hold across formats:

- **One blank per cloze.** A config with two facts becomes two questions
  (minimum-information principle — atomic items schedule independently).
- **One defensible key.** `### Answer` is unambiguous given the stem alone;
  no "best of several arguable" keys outside BR level.
- **`### Why` is mandatory everywhere** — 1–4 sentences, citing the mechanism,
  not restating the answer.
- **`### Why not` is mandatory wherever there are options** — one line per
  distractor naming the *misconception* it represents.
- **Code must be plausibly runnable** (see AUTHORING.md): correct syntax,
  real flags, real API fields for the pinned version.

### BR-format addendum

BR questions use the same formats (usually `mcq`, `what-breaks`,
`order-steps`) plus one extra subsection:

```
### Probe
```

— one follow-up question a panel interviewer would ask next ("What if reads
outnumber writes 100:1?"). The app shows it after answering, as a
think-prompt; it has no graded answer, but `### Why` must address it.

## Tradeoffs (scenario tracks)

`mcq` and `what-breaks` items in `backend-engineering`, `frontend-engineering`
and `sre` carry `### Tradeoffs` in place of `### Why not`. Every option is a real strategy,
and each gets exactly one verdict:

```
### Tradeoffs

- A) fits — accept: one extra table and 24h key retention. A retried request replays the stored response.
- B) breaks at retry after lock TTL expiry — the second request finds no lock and charges again.
- C) wins when charges already flow through a multi-consumer event pipeline — here it is a new broker to run by Friday.
- D) breaks at app kill mid-request — the OS-level retry sits below the disabled button.
```

- **`fits`** — the key, and only the key. It must name the price paid after
  `accept:`.
- **`wins when <constraint change>`** — a viable strategy the scenario rules
  out, plus the one constraint that would make it the key.
- **`breaks at <failure point>`** — where it fails, named concretely ("retry
  after lock TTL expiry"), never "slower" or "less reliable".
- At least one `wins when` per item; at least two at L3, L4 and BR.

The app shows `### Tradeoffs` in the Why not slot until the reveal screen
renders it natively.

## Schema 2 (enriched lessons)

A lesson opts in with `schema: 2` in its frontmatter. Schema-1 lessons stay
valid until they are enriched. Schema 2 adds the fields and formats marked
above, plus:

### Subsections any schema-2 item may carry

| Subsection | Required | Contents |
| --- | :---: | --- |
| `### Handle` | yes | one sentence, ≤12 words, the mechanism to carry away ("Capacity decides whether append shares the array.") |
| `### Deeper` | no | one follow-up question + its one-line answer, shown after a correct answer as a bonus beat (BR keeps `### Probe`) |
| `### Verified-output` | on every item with runnable code | a fenced block with the exact stdout/stderr from a real run, then — after the closing fence, as a plain line — the toolchain or environment it ran on (`go version go1.27.1 darwin/arm64`, `docker ubuntu:24.04`) |

Reveal order in the app: verdict → `### Why` → `### Why not` → `### Handle`
→ `### Deeper`.

### Format notes

- **`tap-line`** numbers every line of `### Code`, blanks included, starting at 1.
- **`scheduler` ops** are exactly: `send <ch> <v>`, `recv <ch>`, `close <ch>`,
  `lock <m>`, `unlock <m>`, `print <x>`, and `set <var> <v>`/`read <var>` for
  shared-memory goals. Channels are declared in `### Goroutines` with their
  capacity (`ch: cap 0`). Goals are either a target output or adversarial
  ("find an interleaving that deadlocks / prints the stale value"). The
  acceptance rule must be checkable by simulating the submitted sequence.
  Layout inside the `### Goroutines` fence: declarations first (`ready: cap 1`,
  `cfg = "old"`), then one block per goroutine (`G1 (reloader):`) with
  numbered ops. Interleavings are written as `G<n>.<op>` steps:
  `G1.1, G2.1, G2.2, G1.2`.
- **`make-it-break`** predicates are written so any correct input is accepted
  ("any slice with `len(s) == 0`, `nil` included"), never a single magic value.
- **`same-or-not`** is two-part on purpose. A bare yes/no is a banned
  true/false pair (AUTHORING rule 6); requiring the divergence line removes the
  50% guess.
- **`case-file`** steps share one scenario and must use at least 3 different
  formats. The case counts as one item for quotas and one card for FSRS.
  Inside each `### Step n`, the step's own subsections sit one level down
  (`#### Stem`, `#### Options`, `#### Why not`, `#### Code`, …), and `#### Format`
  names the step's format. The case keeps a single top-level `### Answer`
  (`1: … 2: …`), plus `### Why` covering the whole case and `### Handle`.
- **`predict-output`** stays valid; new items use `predict-run`.

### Launch rendition

The MVP app renders only the 8 launch formats (`mcq`, `what-breaks`,
`debug-snippet`, `fill-blank`, `cloze-config`, `predict-output`,
`order-steps`, `command-recall`). An item in any other format may carry a
`### Launch` section, last in the item: the same card, same id, asked in a
launch format until the app renders the native one. FSRS state carries over
when it does.

```
### Launch

#### Format

debug-snippet

#### Stem
#### Code
#### Options
#### Answer
#### Why not
```

- `#### Format` is a launch format; the rendition carries that format's
  subsections at `####` level, plus `#### Stem` and `#### Answer`, and
  `#### Why not` whenever it has `#### Options`.
- `### Why`, `### Handle`, `### Deeper`, `### Probe` and
  `### Verified-output` are reused from the item; a `#### Why` overrides
  the item's Why when the rendition needs different wording.
- It tests the same mechanism as the item and keeps its facts: every new
  option or distractor claim is backed by the item's source or a real run.
- Launch renditions count toward the lesson's key-letter and
  longest-option limits as the app shows them (native launch items plus
  renditions); the schema-2 format quotas count the native format.

## JSON export

Markdown stays the source of truth. `scripts/export_questions.py` writes every
lesson and question, in all formats and all tracks (held ones included), to
`exports/lessons.json` and `exports/questions.json`. Each file is a JSON array
with one row per line. `--check` exits 1 when the committed exports are stale.
Text fields use the Block shape from the bundle contract
(`specs/1-mvp/001-daily-loop/contracts/content-bundle.md`), plus
`{"table": {"header": [spans], "rows": [[spans]]}}` for pipe tables.

Lesson row: `id`, `track` (skill slug), `domain`, `level`, `lesson` (ordinal),
`title`, `status`, `schema`, `version_pin`, `question_count`, `updated`.

Question row. `id` is the card id that `review.card_id` stores.

| Column | Contents |
| --- | --- |
| `id`, `lesson_id`, `track`, `domain`, `level`, `lesson`, `q` | identity; `track` is the skill slug |
| `format`, `input`, `grading` | `input` is the MVP input for launch formats, else null; `grading` is one of `key`, `sequence`, `typed`, `self`, `line`, `diff-line`, `same-or-not`, `lines-in-order`, `per-step` |
| `status`, `difficulty`, `tags`, `intent`, `title`, `trap`, `variant_of`, `min_version`, `also`, `source`, `last_verified` | metadata fields |
| `stem` | Blocks |
| `body` | pre-answer sections by snake_case name: `code`, `config`, `scenario`, `output`, `diff`, `lines`, `decoys`, `frames`, `goroutines`, `goal`, `expected`, `code_a`, `code_b`, `bug` |
| `choices` | lettered lists `options`, `steps`, `comments` and `explanations`, each item `{key, text}` |
| `answer` | `raw` Blocks, plus as graded: `key`, `accepted`, `line`, `same`, or `steps` (case-file, `{n, answer}`) |
| `reveal` | `why`, `why_not`, `handle`, `deeper`, `probe`, `verified_output`, and `tradeoffs` (`{key, verdict, text}`) |
| `case_steps` | case-file only: `{n, title, format, <snake_case sub-sections>}` |

Scalars map to columns; `stem`, `body`, `choices`, `answer`, `reveal` and
`case_steps` map to `jsonb`.

## Per-lesson tracking table

`TRACKS.md` carries one table per skill; this is the format (agents update
their own rows only):

```markdown
| Lesson id | Title | Level | Track | Target Q | Status |
| --- | --- | :---: | --- | :---: | --- |
| go-L1-01-syntax-basics | Syntax basics | L1 | language-core | 12 | planned |
```

`Status` lifecycle: `planned` (row exists, no file) → `drafted` (file complete,
all questions `draft`) → `verified` (every question source-checked, statuses
flipped to `verified`) → `published` (frozen for app ingestion). A lesson may
not move to `verified` while any question lacks `source` or `last-verified`.
