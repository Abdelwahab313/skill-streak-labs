# Implementation Plan: Question bank in Postgres

**Branch**: `main` (no feature branches) | **Date**: 2026-09-29 | **Spec**: [spec.md](./spec.md)

**Status**: Approved 2026-09-29

**Input**: Feature specification from `specs/1-mvp/010-question-bank/spec.md` (approved 2026-09-29)

## Summary

010 moves the question bank from 419 markdown files into a `content` schema in
Postgres and adds one Python CLI, `scripts/bank.py`, as the only way to read
and change it. The schema ships as goose migration `00002_content.sql` beside
the learner tables. A question is one row: filter columns plus a `doc` jsonb
checked by a JSON Schema per format in `content/schema/`. Changes are change
set YAML files in `content/changes/`, written only by `bank.py`, merged, and
published by the owner in one transaction guarded by an advisory lock and a
SHA-256 base check. `publish` rebuilds `apps/mobile/assets/content.json` from
the bank and commits it with the change set's id as `bank_version`.

The import turns the frozen markdown into one change set with the existing
parsers, passes three checks (bundle `tracks` and `cards` equal, 5,238 export
rows equal, YAML round trip clean), is published, and then the markdown, its
scripts and `exports/` are deleted in one cutover commit.

The riskiest assumption was checked before designing around it: whether prose
can be a plain string with backtick code spans without losing anything. It can
for every span in the bank except 34 code spans that contain a backtick, which
take a longer delimiter (research.md section 2, "Inline markup").

## Technical Context

**Language**: Python 3.13.11 (asdf, as the current content scripts). The CLI
is plain `argparse`, no framework.

**Dependencies**: a new `scripts/requirements.txt`, installed into a
gitignored `.venv/` with `python3 -m venv .venv && .venv/bin/pip install -r
scripts/requirements.txt`:

| Package | Pin | Why |
| --- | --- | --- |
| `ruamel.yaml` | `0.19.1` | YAML 1.2, literal blocks for tabs and trailing spaces (research.md section 4) |
| `psycopg2-binary` | `2.9.11` | Same version as the working global psycopg2; the binary wheel needs no libpq (psycopg 3 fails without it, research.md section 5) |
| `jsonschema` | `4.25.1` | Per-format JSON Schema; same version as installed |

It runs as `.venv/bin/python scripts/bank.py …` from the repo root; if an
import fails it prints the install command.

**Storage**: Postgres 17. The bank is the 003 T001 Supabase dev project until
production exists; the draft copy is the `content` schema in 003's local
Docker container (`ss-pg`, `postgres:17-alpine`), next to the API tables.

**Connections** (env, never in git):

| Variable | Login role | Used by |
| --- | --- | --- |
| `BANK_READ_URL` | reader on the bank | `get`/`list` without `--draft`, `refresh`, `check`, `rebuild --verify` |
| `DRAFT_URL` | writer on the draft | `put`, `retire`, `lesson`, `refresh` (target) |
| `DRAFT_READ_URL` | reader on the draft | agents' raw `psql` |
| `BANK_PUBLISH_URL` | publisher on the bank | `publish` only; set only in the owner's shell |

The writer and reader split is a guard against accidents, not against an agent
that reads the writer's URL from the environment.

**Testing**: stdlib `unittest` (no pytest; Constitution IV), run as
`.venv/bin/python -m unittest discover -s scripts/tests`. Database tests
need `TEST_DATABASE_URL` pointing at the `ss-pg` container as a superuser;
each test class creates and drops its own database and applies the migration's
Up section. Without the variable those tests fail, not skip. Existing
Node tests (`pnpm --filter core test`, mobile `render-all`) stay the check that
`content.json` still works.

**Scale/Scope**: 1 migration; 5 tables; 22 JSON Schema files plus one shared
definitions file; 1 CLI (`bank.py`, 13 subcommands) over 4 modules
(`bank_doc`, `bank_rules`, `bank_db`, `bank_bundle`); 1 one-shot import
module deleted at cutover; 11 test files. Deleted at cutover: 419 lesson
files, 12 INDEX files, the lesson tables in TRACKS.md, `exports/`,
`build_content.py`, `validate_content.py`, `export_questions.py`,
`rekey_strip.py`, `exports.test.ts`.

## Constitution Check

| Principle | Status |
| --- | --- |
| I. FSRS only in TS core | Pass. Nothing schedules. |
| II. Thin Go API | Pass. The API gains a migration only; no route reads content. `bank.py` is content tooling in Python, like the scripts it replaces. |
| III. Content is versioned data | Pass after amendment 2.0.0 (2026-09-29, user-approved): the bank lives in Postgres and changes only through published change sets written by `bank.py` and checked by its validator. |
| IV. Minimal diffs | Pass. Flat modules in `scripts/`, no package, no ORM, stdlib `unittest`, three pinned dependencies. The import code is deleted after it runs once. Refresh copies rows with `COPY` instead of adding `pg_dump`. |
| V. Verified or assumed | Pass. Claims table below; research.md marks every measurement. |

## Design

### Question document

The canonical form is JSON. A question row is its columns plus `doc`:

```
doc: {
  stem:        Blocks
  body:        {code|config|scenario|output|diff|lines|decoys|frames|goroutines|goal|expected|code_a|code_b|bug: Blocks}
  choices:     {options|comments|explanations|steps: {A: Blocks, B: Blocks, ...}}
  answer:      {key?, sequence?, accepted?[], line?, same?, text?: Blocks}
  reveal:      {why?, why_not?, handle?, deeper?, probe?, verified_output?: Blocks,
                tradeoffs?: {A: {verdict, text: Blocks}, ...}}
  case_steps?: [{n, title, format, stem, options?, answer, why, ...: Blocks}]
  launch?:     {format, stem, body, choices, answer, reveal}   # own fields only
}
Blocks = [ {type: "p", text} | {type: "ul", items: [text]} |
           {type: "code", lang: string|null, text} |
           {type: "table", header: [text], rows: [[text]]} ]
```

- **Prose strings** carry inline code as CommonMark code spans: a backtick run
  one longer than the longest run inside, padded with one space when the span
  starts or ends with a backtick. Nothing else in prose is markup.
- **Shorthand**: wherever Blocks is expected, input may give a plain string,
  meaning one `p`. YAML output uses the shorthand exactly when the value is a
  single `p`, so it is readable and still round-trips.
- **Answer**: `key` for option grading (the raw letter is derived), `sequence`
  for order-steps, `accepted` for typed, `line`, `same` as the format needs.
  `text` holds the answer the app shows for every non-key grading.
- **Kept as ordered Blocks, not maps**: `why_not` (29 are keyed by line) and
  `verified_output` (paragraph and code order matters on 499 rows).
- **Tradeoffs** are a letter map of `{verdict, text}`; publish order is by
  letter, which reproduces the export's list.
- **Not stored, derived on read**: track, domain, level, lesson number (from
  the lesson row and id), `q` (from the id), `input` and `grading` (from format
  and fields, as today's `input_for` and `answer_for`).
- **Character rule**: every string rejects `\r`, C0 controls other than tab
  and newline, DEL, U+0085, U+2028, U+2029 and U+FEFF.
- **Hash**: `sha256` over the canonical JSON (sorted keys, no whitespace,
  `ensure_ascii=False`) of the column fields plus `doc`, excluding
  `change_set_id`, `updated_at` and `sha256`. Full 64 hex digits everywhere.

**Per-format JSON Schema**: `content/schema/<format>.json` (22 files) plus
`content/schema/defs.json` (Blocks, prose string, launch). Each says which
body, choices and answer keys the format requires or allows, requires strings
where hand-written YAML would load a number or date (`accepted`, `min_version`,
`source`, `last_verified`, table cells), and rejects extra keys. Rules that
need more than one field or the lesson (Tradeoffs verdicts, key-letter
balance, quotas) are Python in `bank_rules.py`, ported from VC with the same
thresholds.

### Migration `api/db/migrations/00002_content.sql`

The DDL verified in research.md section 3, with two changes: no `track.title`
(nothing uses it; the slug is the name), and the group roles created in the
migration:

- Tables: `change_set` (id, `file_sha256`, author, reason, publisher,
  `published_at`, `seq` identity), `track` (slug, held, `version_pin`,
  `domain_weights` jsonb, `sha256`, `change_set_id`, `updated_at`), `lesson`
  (id, track, domain, level, `lesson_no`, title, status incl. `planned` and
  `retired`, `target_q`, `schema_version`, `version_pin`, `sha256`,
  `change_set_id`, `updated_at`; id pattern check; unique `(track, level,
  lesson_no)`), `question` (spec FR-002 columns, `q_no`, `doc`, `sha256`,
  `change_set_id`, `updated_at`; format and status checks; id pattern
  `<lesson id>-qNN` with `q_no` equal to the suffix, but the lesson prefix is
  not tied to `lesson_id`, so a question keeps its id when it moves lesson
  (spec edge case); `variant_of` self-FK `DEFERRABLE INITIALLY DEFERRED`),
  `cross_listing` (question, lesson). Every row kind carries `sha256` so a
  `lesson` or `track` entry has a base like a question and `rebuild --verify`
  compares `(id, sha256)` on all three. `change_set_id` is null on draft rows
  that came from an unpublished change set.
- Indexes: GIN on `question.tags`; `(format, status)`.
- No `ON DELETE` anywhere; `cross_listing` is the only table rows leave.
- Roles: `content_reader` (usage, select, default select) and
  `content_writer` (in reader; insert and update on all tables, delete on
  `cross_listing` only). No delete on questions, so retire-never-delete is
  enforced by grants. Guarded with `IF NOT EXISTS` checks in a `DO` block.
- A `DO` block revokes everything on `content` from `anon` and
  `authenticated` when those roles exist.
- Login roles are made by hand per environment (passwords stay out of git):
  locally `bank_agent` (reader) and `bank_writer` (writer); on the bank
  `bank_agent` and a `bank_publisher` in `content_writer`, so publishing
  cannot touch learner tables. The setup task in tasks.md records the commands
in `content/AUTHORING.md`.

**Numbering**: 005's plan names its migration `00002_instrumentation.sql`, but
005 is not built and goose refuses a lower-numbered migration after a higher
one has run. 010 is built first, so it takes 00002, and the 010 migration task
also renames 005's to `00003_instrumentation.sql` in 005 plan.md and
data-model.md.

### Change set files, `content/changes/<id>.yaml`

```yaml
id: cs-20260929-1432-numa-q23-handle
author: owner
reason: Handle line names Rsvd so the reveal matches the Why.
created: '2026-09-29T14:32:00Z'
entries:
  - op: put              # put | retire | lesson | track
    id: linux-L4-02-numa-hugepages-q23
    base: 3667e1a6…      # 64 hex of the published row, or `new`
    question: {…columns except derived, then doc…}
```

- Id `cs-<UTC yyyymmdd-hhmm>-<slug>`; `created` quoted. Keys in fixed order
  (top: id, author, reason, created, entries; entry: op, id, base, payload;
  question: the order of `docs/examples/*.json`). Dumped by ruamel with the
  research.md section 4 settings, so rewriting a file is byte-stable.
- One entry per id per change set; a second `put` of the same id replaces its
  entry and keeps the first base.
- `content/changes/published.log`: one line per publish (`seq`, id,
  `file_sha256`, UTC time), appended by `publish` in its commit. It is the
  publish order when the bank itself is gone.

### `bank.py` subcommands

| Command | Does |
| --- | --- |
| `get <id> [--yaml] [--draft]` | One question as JSON or YAML, from the bank or the draft |
| `list [--draft] --track/--lesson/--level/--format/--status/--tag/--launch yes\|no` | JSON lines of matching questions (US4) |
| `lesson-status [--track]` | Lessons with status, target and live count (replaces TRACKS.md tables) |
| `changeset new --slug --reason` | Creates the file, prints its id |
| `put --cs <id> <file\|->` | Validates one or more questions (JSON or YAML), then the lesson rules on the lesson as it would be (skipped while the lesson is `planned`, spec FR-004); on success writes the entry and applies it to the draft. Records `base` = the draft row's `sha256` or `new`; refuses an id that another unpublished change set already added to the draft (rows with `change_set_id` null not in this set) |
| `retire --cs <id> <qid>` / `lesson --cs <id> <file>` / `track --cs <id> <file>` | The other entry kinds, same validate-then-write path |
| `changeset show <id> [--diff]` | Entries; `--diff` prints a unified diff of base YAML against new YAML per entry |
| `blind <lesson> <out.yaml>` | Answer-free copy for a cold re-key, order-steps relabelled with the mapping in `<out>.steps` (replaces `rekey_strip.py`); `blind --keys <lesson>` prints keys |
| `refresh` | Draft := bank rows copied with `COPY`, then every change set not in `published.log` applied in id order; reports base conflicts |
| `publish <id>` | See below |
| `check` | Bank vs committed `content.json` `bank_version`; every row against its schema and rules; bank count vs bundle count |
| `rebuild --verify` | Replays `published.log` into a scratch database and compares `(id, sha256)` per table with the bank |

`put` is explicit about its change set (`--cs`), so parallel agents each own a
file and no hidden "current" state exists.

### Publish

1. Refuse unless on `main`, the tree is clean, `BANK_PUBLISH_URL` is set, and
   the change set file is committed.
2. `BEGIN`; `pg_advisory_xact_lock(hashtext('content.publish'))`.
3. Refuse if the change set id exists in `content.change_set`.
4. For each entry: `SELECT sha256 … FOR UPDATE`; refuse on a base mismatch or
   on `new` for an existing id.
5. Apply entries (upserts; retire = status update), recompute each `sha256`.
6. Run per-question and per-lesson rules on every touched lesson inside the
   transaction.
7. Insert the `change_set` row with the file's SHA-256 and the publisher.
8. Build the bundle from the transaction's view; if its invariants fail, roll
   back.
9. `COMMIT`; write `content.json` (with `bank_version` = change set id),
   append `published.log`, and `git commit` both with message
   `Publish <id>: <reason>`.

A failure before step 9 changes nothing. If the git commit in step 9 fails,
the bank is ahead of git; `check` reports the `bank_version` mismatch and
`publish --recommit <id>` rewrites and commits the two files.

### Bundle: `bank_bundle.py` (replaces `build_content.py`)

Reads live questions of non-held tracks, takes the native doc when the format
is a launch format, else the launch rendition merged over the parent (reveal
keys inherited unless overridden, as VC:43), else skips. `card_for` is
rewritten over a doc; `input_for` moves unchanged. Output keeps the 001
contract plus top-level `bank_version`; `version` stays date plus git sha.
001's `contracts/content-bundle.md` gains the field (FR-013).

### Import (one shot, `bank_import.py`, deleted at cutover)

1. Tag the freeze commit `bank-freeze`. Nothing under `content/*/` changes
   after it. Tagged 2026-09-29: `fbeeab67bfcf4e3b0e323e2d42d427aec12011f7`
   (`validate_content.py` 419/419, `export_questions.py --check` up to date,
   a fresh `build_content.py` bundle equal to the committed one, 4,417 cards).
2. `bank.py import` builds `content/changes/cs-<date>-import.yaml` from the
   markdown at the tag, reusing `parse_questions`, `split_sections`,
   `launch_view` and export's `question_row`, then maps each row to a doc:
   - tracks from TRACKS.md headings, `Tracks:` weights and version pin lines,
     held flag from BC's hardcoded set;
   - lessons from frontmatter, plus planned lessons from the TRACKS.md tables
     that have no file. Where a file and TRACKS.md disagree on status, the
     file wins and the import prints the mismatch.
3. Load it into a scratch database and run the three checks, each a
   subcommand so it can be rerun:
   - `import --check-bundle`: `tracks` and `cards` of a bundle built from the
     bank equal those from `build_content.py` at the tag (4,417 cards).
   - `import --check-rows`: every doc rendered back to an export row equals
     `exports/questions.json` at the tag (5,238); per-track, per-lesson and
     per-status counts equal, lessons 471 including planned.
   - `import --check-yaml`: every question JSON → YAML → JSON is identical.
4. Cutover commit, once the three checks pass (spec US3 scenario 4): delete
   the files listed in Technical Context, rewrite the docs below, remove
   `bank_import.py`. The commit message names the tag. The import change set
   stays in `content/changes/`, so git still holds the whole bank.
5. Owner publishes the import change set to the bank when 003 T001 exists.

### Docs rewritten at cutover (FR-012)

| File | Change |
| --- | --- |
| `CLAUDE.md` | Content section: `bank.py` workflow, change sets, owner-only publish; drop `validate_content.py` and `exports/` instructions |
| `.specify/memory/constitution.md` | Principle III reworded (2.0.0, 2026-09-29) |
| `content/SCHEMA.md` | Question format guide over `content/schema/*.json`; drop markdown syntax sections |
| `content/AUTHORING.md` | Authoring through `put`, YAML shorthand, `blind` for cold re-key |
| `content/TRACKS.md` | Charters and rationale only; lesson tables removed; points at `bank.py lesson-status` |
| `docs/scenario-tracks-authoring-prompt.md`, `docs/go-question-enrichment-prompt.md` | Output YAML for `put`, not markdown |
| 001 `contracts/content-bundle.md`, `quickstart.md` | `bank_version`; build command is `publish` |

Specs and research docs of finished features keep their history.

## Verification

| Spec item | How |
| --- | --- |
| US1 1–3 | `test_put.py` against a test database: valid YAML put, byte-identical code on `get --yaml`, broken rule and broken quota leave file and draft unchanged |
| US1 4 | `test_roles.py`: `UPDATE` as the reader login raises permission denied |
| US2 1–5 | `test_publish.py`: publish, base conflict, rule failure rollback, republish refused, dirty tree and non-main refused (git in a temp repo) |
| US3 1–3, SC-001 | The three `import --check-*` subcommands at the tag |
| US4 | `test_list.py`: filters vs the same SQL |
| US5, SC-004 | `test_refresh.py`; `rebuild --verify` after the import and 3 later change sets |
| SC-002 | grep after the cutover commit |
| SC-003 | First real content change set after cutover (a pending item from the freeze list) authored by an agent through `put` only |
| SC-005 | `test_publish.py` conflict case |
| SC-006 | `pnpm --filter core test` and mobile `render-all` with no database env set |
| Edge cases | `test_doc.py`: code span with backticks, tabs, trailing spaces, backslashes, forbidden characters, YAML `48` / `1.20` / date rejected with the path |
| Migration | `api migrate` against `ss-pg` applies 00002; `goose status` lists it |

## Project Structure

```
api/db/migrations/00002_content.sql      new
content/schema/defs.json, <format>.json  new (23 files)
content/changes/                         new: change set YAML, published.log
scripts/requirements.txt                 new
scripts/bank.py                          new: CLI
scripts/bank_doc.py                      new: doc shape, prose codec, shorthand, YAML, hash
scripts/bank_rules.py                    new: schema check + rules ported from VC
scripts/bank_db.py                       new: reads, apply entries, publish txn, COPY refresh
scripts/bank_bundle.py                   new: content.json from rows (replaces build_content.py)
scripts/bank_import.py                   new, deleted at cutover
scripts/tests/                           new: unittest files
.gitignore                               + .venv/
docs/examples/                           deleted at cutover (superseded by content/schema)
```

## Conflicts found

- **Migration 00002** is named in 005's plan; 010 takes it and renames 005's
  to 00003 (above).
- **SCHEMA.md l.101** lists lesson status `published`, which no lesson uses; the
  bank's lesson statuses are `planned | drafted | verified | retired`.

## Claims

| Claim | Status |
| --- | --- |
| DDL loads 419 lessons and 5,238 questions with every constraint holding | Verified 2026-09-29, research.md section 3 |
| Reader login cannot update or delete; writer cannot delete questions | Verified 2026-09-29, research.md section 3 |
| Advisory lock serialises publishers | Verified 2026-09-29, research.md section 3 |
| SHA-256 over sorted-key JSON survives jsonb | Verified 2026-09-29, 5,238 of 5,238, and via `bank_db`: `test_db` reads every imported row back and re-hashes it equal |
| ruamel.yaml 0.19.1 round-trips all 5,238 rows with code in literal blocks, byte-stable | Verified 2026-09-29, research.md section 4 |
| Prose as strings with code spans is lossless given longer delimiters for 34 spans | Verified 2026-09-29 by span count (research.md section 2); codec verified by `test_import_map`, `doc_to_row(row_to_doc(row)) == row` for 5,238/5,238 rows at `bank-freeze` |
| No host `pg_dump`/`psql`; refresh uses `COPY` | Verified 2026-09-29, `which pg_dump psql` |
| goose accepts the `DO` block inside `StatementBegin/End` | Verified 2026-09-29: `TestContentSchema` (testcontainers) and `go -C api run . migrate` on `ss-pg` applied `00002_content.sql` with both `DO` blocks; a second run had nothing pending |
| goose refuses a lower-numbered migration after a higher one ran | Assumed (goose default without allow-missing); avoided by the numbering above |
| Supabase keeps a new schema off the Data API until exposed; custom logins work | Verified from docs 2026-09-29; observed only after 003 T001 |
| Supabase login roles need passwords reset after a project move | Verified from docs 2026-09-29 |
| The import change set file is about the size of `exports/questions.json` (11 MB) | Verified 2026-09-29: `content/changes/cs-20260929-1645-import.yaml` is 11,097,186 bytes (17 tracks, 471 lessons, 5,238 questions); written in 10 s, loaded by ruamel (pure) in 10 s |
| SC-001: the three import checks pass | Verified 2026-09-29 on a scratch database loaded with `bank.py import --load` (put-path rules, 0 errors): `check-bundle: tracks equal True; cards equal True (4417 vs 4417)`; `check-rows: 5238/5238 rows equal; per-track True, per-lesson True, per-status True; lessons 471 (52 planned), lesson statuses equal the markdown's: True`; `check-yaml: 5238/5238 round-trip identical, 0 differences` |

## Complexity Tracking

None.
