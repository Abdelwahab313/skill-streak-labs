---
title: SkillStreak content schema
status: canonical
created: 2026-09-18
updated: 2026-10-01
---

# Content schema

The question document: what `bank.py put` accepts (YAML or JSON) and what the
bank stores. The per-format JSON Schemas in `content/schema/<format>.json`
(with `defs.json` for the shared shapes) are the source of truth for keys and
types; this file explains them and adds the rules that live in
`scripts/bank_rules.py` because they need more than one field or the whole
lesson. Anything not expressible here goes back to schema review, not into a
question.

Companion docs:
- `AUTHORING.md` — quality rules, format quotas, bar-raiser rubric, content-rot policy.
- `TRACKS.md` — the skill map: charters, domains and blueprint weights.

## Skills and levels

Skill slugs (fixed set): `go`, `kubernetes`, `postgres`, `system-design`,
`algorithms`, `aws-cloud`, `linux`, `rust`, `nestjs`, `data-intensive`,
`agentic-engineering`, `ai-fundamentals`, `backend-engineering`,
`frontend-engineering`, `sre`, `sql`, `appsec`, `nodejs`, `typescript`. Each
is a track row in the bank (`bank.py track`: `slug`, `held`, `version_pin`,
`domain_weights`).

The three scenario tracks, `sql`, `appsec`, `nodejs` and `typescript` are held
out of the launch bundle until the MVP checkpoint (ADR-0003, ADR-0009,
ADR-0018).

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

A lesson is a named topic containing **8–15** live questions (target 12); a
`schema_version: 2` lesson contains **16–24** (target 20), because its quotas
cannot be met in fewer. Lessons are rows in the bank; `bank.py lesson-status`
lists every lesson with status, target and live count, and
`bank.py lesson --cs <id> <file>` adds or changes one. Fields:

| Field | Values |
| --- | --- |
| `id` | `<skill>-<level>-<nn>-<topic-slug>` |
| `track` | skill slug; must match the id |
| `domain` | the domain within the skill, from `TRACKS.md`; drives blueprint weighting |
| `level` | `L1` \| `L2` \| `L3` \| `L4` \| `BR`; must match the id |
| `title` | non-empty |
| `status` | `planned` \| `drafted` \| `verified` \| `retired` |
| `target_q` | positive integer |
| `schema_version` | `1` (default) or `2`, see "Schema 2" |
| `version_pin` | quoted string such as `"Go 1.27"`, or omitted; per the AUTHORING.md content-rot policy |

Lesson ids are stable slugs, never renamed once created. `<nn>` is a
two-digit ordinal, unique within (skill, level); the lesson row assigns it and
authors take ids from `bank.py lesson-status`, never invent them.
`<topic-slug>` is kebab-case, ≤4 words. Examples: `go-L1-01-syntax-basics`,
`kubernetes-L3-04-network-policies`, `system-design-BR-02-caching-tradeoffs`.

Question ids append `-q<nn>`: `go-L1-01-syntax-basics-q07`. Question numbers
are append-only: never renumber; a retired question keeps its id with
`status: retired` (`bank.py retire`).

Status lifecycle: `planned` (row exists, questions arrive one `put` at a
time) → `drafted` (the lesson is complete; quotas apply from here) →
`verified` (every question source-checked and `verified`) → `retired`. A
`planned` lesson accepts only `draft` questions, never `verified`. Moving a
lesson's status runs the lesson quotas against its live questions.

## Question document

A question is one mapping. `put` takes a file with one document or a list of
them (`-` for stdin), YAML or JSON. Key order in the canonical YAML that
`bank.py get --yaml` and change-set files show:

```yaml
id: go-L1-01-syntax-basics-q01
lesson_id: go-L1-01-syntax-basics
format: predict-output
status: draft
difficulty: 2
tags:
  - zero-values
source: https://go.dev/ref/spec#The_zero_value
last_verified: '2026-09-29'
stem: What does this print?
body:
  code:
    - type: code
      lang: go
      text: |-
        package main

        func main() {
        	var s string
        	println(s == "")
        }
choices:
  options:
    A: '`true`'
    B: '`false`'
    C: a compile error
    D: '`nil`'
answer:
  key: A
reveal:
  why: Every type has a zero value; for `string` it is `""`.
  why_not:
    - type: ul
      items:
        - B) confuses empty with unset
        - C) it compiles
        - D) strings are never `nil`
  verified_output:
    - type: code
      lang:
      text: |
        true
    - type: p
      text: go version go1.27.1 darwin/arm64
```

### Shape

```
id, lesson_id, format, status, title, difficulty, intent, tags, trap,
variant_of, min_version, also, source, last_verified, schema_version
stem:        Blocks
body:        {code|config|scenario|output|diff|lines|decoys|frames|goroutines|goal|expected|code_a|code_b|bug: Blocks}
choices:     {options|comments|explanations|steps: {A: Blocks, B: Blocks, ...}}
answer:      {key?, sequence?, accepted?[], line?, same?, text?: Blocks}
reveal:      {why?, why_not?, handle?, deeper?, probe?, verified_output?: Blocks,
              tradeoffs?: {A: {verdict, text: Blocks}, ...}}
case_steps?: [{n, title, format, stem, options?, answer, why, ...: Blocks}]
launch?:     {format, stem, body, choices, answer, reveal}

Blocks = [ {type: p, text} | {type: ul, items: [text]} |
           {type: code, lang: string|null, text} |
           {type: table, header: [text], rows: [[text]]} ]
```

Each format's schema says which `body`, `choices` and `answer` keys it
requires or allows and rejects every other key. Optional column fields default
to `title: null`, `intent: []`, `trap: false`, `variant_of: null`,
`min_version: null`, `also: []`, `schema_version: 1`; `body`, `choices`,
`answer` and `reveal` default to `{}`. The canonical YAML omits defaults
(except `answer` and `reveal`) and sorts `also`. Not stored, derived on
read: track, domain, level and lesson number (from the lesson row and the
id), `q` (from the id), and the app's `input` and `grading` (from the format
and the answer keys).

### Prose

Every `p` text, `ul` item and table cell is a prose string. Inline code is a
CommonMark code span: a run of backticks one longer than the longest run
inside the code (a span holding one backtick is fenced with two), padded with
one space when the code starts or ends with a backtick. Nothing else in prose
is markup. An unmatched
backtick is an error, so a literal backtick in prose must sit inside a code
span. Code block `text` is not prose and carries no markup.

### Shorthand

Wherever Blocks is expected, a plain string means one `p`; a list may mix
strings and block dicts. Output uses the string exactly when the value is a
single `p`, so it reads well and still round-trips.

### YAML

- Multi-line strings are `|` literal blocks; tabs and trailing spaces inside
  them survive the round trip. The loader is YAML 1.2, so `no`, `yes` and
  `on` stay strings.
- Quote what YAML would otherwise coerce; the schema rejects the coerced
  value and names the path: `accepted: ['48']`, `min_version: '1.20'`,
  `last_verified: '2026-09-29'`, numeric table cells, and any prose that
  starts with a backtick (`A: '`true`'`).
- `lang: null` (or an empty `lang:`) means no language.

### Characters

Every string rejects CR, control characters other than tab and newline, DEL,
U+0085, U+2028, U+2029 and U+FEFF. `put` names the JSON path of the offender.

### Metadata fields

| Field | Required | Values |
| --- | :---: | --- |
| `id` | yes | `<lesson-id>-q<nn>` |
| `lesson_id` | yes | the lesson row the question belongs to; must exist in the draft |
| `format` | yes | see the format table |
| `status` | yes | `draft` → `verified` → (`retired`) |
| `title` | schema 2 | 2–6 words, specific and a little wry ("Counting into nothing", not "Map question") |
| `difficulty` | yes | integer 1–5; the XP a right answer earns (ADR-0023). The scheduler does not use it |
| `intent` | schema 2 | non-empty subset of `[learn, refresh, polish]` — which goal sessions surface the item |
| `tags` | yes | 1–4 kebab-case concept tags, no whitespace; used for cross-lesson interference checks |
| `trap` | no | `true` when the intuitive answer is wrong; the app pairs it with a confidence prompt |
| `variant_of` | no | id of the parent item in the same lesson; same concept, different values/code, own verified answer |
| `min_version` | `version-shift`; else when behavior is version-dependent | quoted string, the earliest version the answer holds for, e.g. `'Go 1.22'` |
| `also` | no | lesson ids of other tracks that cross-list the question; the card slots into each at that lesson's level and position, keeps one id and one memory state, and counts toward progress only in its home track |
| `source` | yes | `http(s)` URL of the primary source the key fact traces to (docs/spec/exam guide) |
| `last_verified` | yes | quoted ISO date the source was last checked against the claim |
| `schema_version` | no | `1` (default) or `2` |

### Formats

Every format requires `stem` and `reveal.why`. Keys below are required
unless marked `?`; a format allows nothing else in that group.

| `format` | `body` | `choices` | `answer` | `reveal` beyond `why` |
| --- | --- | --- | --- | --- |
| `mcq` | — | `options` (A–D) | `key` | `why_not`, or `tradeoffs` on scenario tracks |
| `predict-output` | `code` | `options?` | `key` with options, else `text` | `why_not` with options |
| `fill-blank` | `code` (exactly one `____`) | — | `accepted` + `text` | |
| `debug-snippet` | `code` (broken) | `options` | `key` | `why_not` |
| `order-steps` | — | `steps` (4–10, A–J; app shuffles) | `sequence` (`C, A, D, B`) + `text` | |
| `cloze-config` | `config` (exactly one `____`) | — | `accepted` + `text` | |
| `what-breaks` | `scenario` | `options` | `key` | `why_not`, or `tradeoffs` on scenario tracks |
| `command-recall` | — | — | `text` (the command; name accepted flag-order variants) | |
| `predict-run` | `code` | `options?` (only when `intent` is exactly `[learn]`) | `key` with options, else `accepted` + `text` | `verified_output`; `why_not` with options |
| `tap-line` | `code` (app numbers lines from 1), `bug` | — | `line` + `text` | `why_not?` (tempting wrong lines) |
| `parsons` | `lines` (correct order; app shuffles), `decoys` (1–3, each `<line> — <misconception>`) | — | `text` (`in order`; `lines` is the key) | |
| `compiler-says` | `code`, `output` (verbatim compiler/vet output) | `options?` | `key` with options, else `line` or `text` | `why_not` with options |
| `read-the-output` | `output` (verbatim run output), `code?` | `options` | `key` | `why_not` |
| `trace-state` | `code`, `frames` (table; asked cell `?`) | — | `accepted` + `text` | |
| `scheduler` | `goroutines`, `goal` | — | `text` (one valid interleaving + acceptance rule) | |
| `make-it-break` | `code`, `goal` | — | `text` (acceptance predicate + 2–3 example inputs) | |
| `min-edit` | `code` (broken), `expected` | — | `text` (accepted edits: one token or one line) | `verified_output` |
| `review-diff` | `diff` (unified) | `comments` (A–D) | `line` + `key` + `text` | `why_not` |
| `same-or-not` | `code_a`, `code_b` | — | `same` (bool) + `text`, `line?` (where A diverges) | `verified_output` |
| `version-shift` | `code?` or `scenario?` | `options` | `key` | `why_not`; `min_version` required |
| `critique` | `code?` | `explanations` (A–C; exactly one wrong) | `key` (A–C) | |
| `case-file` | `scenario` | — | `text` (per-step summary) | `case_steps` required, 3–5 |

`handle`, `deeper`, `probe` and `verified_output` are allowed in every
format's `reveal`; `tradeoffs` only in `mcq` and `what-breaks`.

### Answers by grading

- **Key**: `answer.key` alone, for every option item. `key` next to `text`
  is an error except in the fixed-grading formats `order-steps`, `parsons`,
  `review-diff`, `same-or-not`, `tap-line` and `case-file`, where `text` is
  what the app shows.
- **Sequence**: `order-steps` — `sequence` is a permutation of the `steps`
  letters, plus `text`.
- **Typed**: `accepted` (non-empty strings, exact tokens) plus `text`.
- **Fixed**: `line`, `same`, `text` as the format table lists. A
  `same-or-not` `text` starts with `same` or `different` and agrees with
  `same`.
- **Per step**: `case-file` keeps `answer.text` at the top and an `answer`
  (Blocks) in each `case_steps` item.

### Rules across formats

- **One blank per cloze.** A config with two facts becomes two questions
  (minimum-information principle — atomic items schedule independently).
- **One defensible key.** The answer is unambiguous given the stem alone;
  no "best of several arguable" keys outside BR level.
- **`why` is mandatory everywhere** — 1–4 sentences, citing the mechanism,
  not restating the answer.
- **`why_not` is mandatory wherever there are options** — one item per
  distractor naming the *misconception* it represents. It stays ordered
  Blocks (a `ul`), not a letter map.
- **Options are exactly A–D** and the key is one of them (`critique`: A–C).
  Schema-2 items warn when option lengths spread beyond ±30%.
- **Code must be plausibly runnable** (see AUTHORING.md): correct syntax,
  real flags, real API fields for the pinned version.
- **Lesson quotas** (`bank_rules.lesson_errors`): the question-count band;
  key-letter balance (no letter above 50% of option items, key strictly
  longest in at most 40%; schema 2: 40% and 35%), measured again on what the
  launch app shows when any item carries `launch`; scenario tracks: option
  items at most two thirds, at least 2 evidence items (`debug-snippet`,
  `cloze-config`, `predict-output`) and one `order-steps`; schema-2 quotas
  per level (`AUTHORING.md`). `put` runs the schema, every rule above and
  the quotas over the whole lesson; quotas apply once the lesson is
  `drafted`.
- **Bank-wide**: ids unique; `also` and `variant_of` targets exist; every
  question's lesson and track exist.

### BR probe

BR questions use the same formats (usually `mcq`, `what-breaks`,
`order-steps`) plus `reveal.probe`: one follow-up question a panel
interviewer would ask next ("What if reads outnumber writes 100:1?"). The
app shows it after answering, as a think-prompt; it has no graded answer,
but `why` must address it.

## Tradeoffs (scenario tracks)

`mcq` and `what-breaks` items in `backend-engineering`, `frontend-engineering`
and `sre` carry `reveal.tradeoffs` in place of `why_not`: a map `A`..`D`, each
`{verdict, text}`. Every option is a real strategy and gets exactly one
verdict:

```yaml
reveal:
  tradeoffs:
    A:
      verdict: fits
      text: 'accept: one extra table and 24h key retention. A retried request replays the stored response.'
    B:
      verdict: breaks at
      text: retry after lock TTL expiry — the second request finds no lock and charges again.
    C:
      verdict: wins when
      text: charges already flow through a multi-consumer event pipeline — here it is a new broker to run by Friday.
    D:
      verdict: breaks at
      text: app kill mid-request — the OS-level retry sits below the disabled button.
```

- **`fits`** — the key, and only the key. Its text names the price paid
  after `accept:`.
- **`wins when`** — a viable strategy the scenario rules out; the text
  starts with the one constraint change that would make it the key.
- **`breaks at`** — the text starts with where it fails, named concretely
  ("retry after lock TTL expiry"), never "slower" or "less reliable".
- At least one `wins when` per item; at least two at L3, L4 and BR.

The app shows `tradeoffs` in the Why not slot until the reveal screen renders
it natively.

## Schema 2 (enriched lessons)

A lesson opts in with `schema_version: 2` on its row. Schema-1 lessons stay
valid until they are enriched. Schema 2 requires `title` and `intent` on
every item, plus:

| Key | Required | Contents |
| --- | :---: | --- |
| `reveal.handle` | yes | one sentence, ≤12 words, the mechanism to carry away ("Capacity decides whether append shares the array.") |
| `reveal.deeper` | no | one follow-up question + its one-line answer, shown after a correct answer as a bonus beat (BR keeps `probe`) |
| `reveal.verified_output` | on every item with `body.code` or `body.code_a`, except `fill-blank`, `parsons`, `scheduler`, `tap-line`, `make-it-break`, `review-diff`, `critique`, `compiler-says`, `trace-state` | a `code` block with the exact stdout/stderr from a real run, then a `p` naming the toolchain or environment it ran on (`go version go1.27.1 darwin/arm64`, `docker ubuntu:24.04`); order matters |

Reveal order in the app: verdict → `why` → `why_not` → `handle` → `deeper`.

### Format notes

- **`tap-line`** numbers every line of `body.code`, blanks included, starting
  at 1.
- **`scheduler` ops** are exactly: `send <ch> <v>`, `recv <ch>`, `close <ch>`,
  `lock <m>`, `unlock <m>`, `print <x>`, and `set <var> <v>`/`read <var>` for
  shared-memory goals. Channels are declared in `goroutines` with their
  capacity (`ch: cap 0`). Goals are either a target output or adversarial
  ("find an interleaving that deadlocks / prints the stale value"). The
  acceptance rule must be checkable by simulating the submitted sequence.
  Layout inside the `goroutines` code block: declarations first
  (`ready: cap 1`, `cfg = "old"`), then one block per goroutine
  (`G1 (reloader):`) with numbered ops. Interleavings are written as
  `G<n>.<op>` steps: `G1.1, G2.1, G2.2, G1.2`.
- **`make-it-break`** predicates are written so any correct input is accepted
  ("any slice with `len(s) == 0`, `nil` included"), never a single magic value.
- **`same-or-not`** is two-part on purpose. A bare yes/no is a banned
  true/false pair (AUTHORING rule 6); requiring the divergence line removes the
  50% guess.
- **`case-file`** steps share one `body.scenario` and must use at least 3
  different formats. The case counts as one item for quotas and one card for
  FSRS. Each `case_steps` item carries `n`, `title`, `format`, `stem`, its
  own body and choice keys, `answer` (Blocks) and any reveal keys; the case
  keeps a single top-level `answer.text`, `why` covering the whole case and
  `handle`.
- **`predict-output`** stays valid; new items use `predict-run`.

### Launch rendition

The MVP app renders only the 8 launch formats (`mcq`, `what-breaks`,
`debug-snippet`, `fill-blank`, `cloze-config`, `predict-output`,
`order-steps`, `command-recall`). An item in any other format may carry
`launch`: the same card, same id, asked in a launch format until the app
renders the native one. FSRS state carries over when it does. A launch-format
item may not carry one.

```yaml
launch:
  format: debug-snippet
  stem: Which line breaks the build?
  body:
    code: ...
  choices:
    options: {A: ..., B: ..., C: ..., D: ...}
  answer:
    key: C
  reveal:
    why_not:
      - type: ul
        items: [...]
```

- `format` is a launch format; the rendition carries that format's `body`
  (`code`, `config` or `scenario`), `choices` (`options` or `steps`) and
  `answer` (`key`, `sequence`, `accepted`, `text`), plus `stem`, and
  `reveal.why_not` whenever it has `options`. Groups it does not use may be
  omitted in input; the bank stores them as `{}`.
- `reveal` allows only `why` and `why_not`. `why`, `handle`, `deeper`,
  `probe` and `verified_output` are reused from the item; a launch `why`
  overrides the item's when the rendition needs different wording.
- It tests the same mechanism as the item and keeps its facts: every new
  option or distractor claim is backed by the item's source or a real run.
- Launch renditions count toward the lesson's key-letter and
  longest-option limits as the app shows them (native launch items plus
  renditions); the schema-2 format quotas count the native format.

## Per-lesson tracking

`bank.py lesson-status [--track <slug>]` is the tracking table: one line per
lesson with status, `target_q`, live question count and schema version, read
from the bank (`--draft` for the unpublished draft). A status change through
`bank.py lesson` runs the lesson quotas against the live questions and is
rejected while they fail.
