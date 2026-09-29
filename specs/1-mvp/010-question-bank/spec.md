# Feature Specification: Question bank in Postgres

**Feature Branch**: none (single-developer repo; work lands on `main`)

**Created**: 2026-09-29

**Status**: Approved 2026-09-29

**Input**: grill of 2026-09-29 on moving the question bank off markdown,
recorded in [ADR-0010](../../../docs/adr/0010-question-bank-in-production-postgres.md).
Not a candidate feature in `stage.md`; see "Stage fit" below.

Terms (question bank, draft copy, change set, publish, track, domain, home
lesson, cross-listing) follow [`CONTEXT.md`](../../../CONTEXT.md). "Owner"
means the founder, the only person who publishes.

Decided by the user on 2026-09-29 and not reopened here:

1. The question bank is the only source of truth for reads and writes. It
   lives in a `content` schema in the ADR-0006 Supabase Postgres, next to
   learner data. Until a production project exists, its home is the 003 T001
   dev project; at beta it moves to production with `bank.py rebuild`.
2. Nothing writes that schema except `publish`, run by the owner from `main`.
   Agents never hold its write credentials.
3. Every change is a change set: a YAML file in git written by the `bank.py`
   CLI, reviewed and merged, then published whole or not at all.
4. Agents work in a disposable local draft copy (Docker Postgres) and write
   only through `bank.py put`. Raw SQL on the draft uses a read-only role.
5. One question is one row: real columns for what is filtered, joined or
   constrained, and one `doc` JSON value for its content, checked per format.
6. `put` accepts JSON or YAML; the bank stores JSON. Change set files are
   YAML so a changed code line reviews as one changed line.
7. Every edited question carries the version it was based on; publish
   refuses when production moved since.
8. `publish` regenerates and commits `apps/mobile/assets/content.json`,
   stamped with the last change set id. App builds and tests need no
   database.
9. `exports/` and `scripts/export_questions.py` are deleted once the import
   is verified; the markdown lesson files, `content/*/INDEX-*.md` and the
   lesson tables in `content/TRACKS.md` are deleted in the same way.
10. Learner data references questions by id with no foreign key. Questions
    are retired, never deleted, and ids are permanent.
11. Markdown content edits freeze when this spec is approved. Pending content
    work becomes the first change sets after cutover.
12. The work is a CLI in Python (`scripts/`), reusing the validator's rules.
    The content DDL is a goose migration in `api/db/migrations`. An MCP
    server is out of scope unless the CLI proves insufficient.

## Stage fit

This is authoring infrastructure, not a learner-facing feature, and it is
not in the `stage.md` build order or scope-cut list. It consumes time from
the 2026-12-20 beta timebox (ADR-0004) while content work is frozen. The
owner chose to build it now; `stage.md` lists it as candidate 10.

It depends on 003 T001 (the Supabase dev project, user-owned) only for its
last step, publishing the import; everything before that runs against Docker
Postgres.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - An agent adds a question without touching a file (Priority: P1)

An authoring agent writes one new question for `sql-L1-01` as YAML, with a
20-line query in a block scalar, and hands it to `bank.py put`. The question
is validated, recorded in the agent's open change set and visible in the
draft copy. Nothing else in the repo changes.

**Why this priority**: this is the write path every other content task uses.
Parallel agents today edit whole lesson files and TRACKS.md; one rewrote
TRACKS.md wholesale.

**Independent Test**: on a fresh draft copy, `put` a valid question from a
YAML file, then `get` it back as YAML; then `put` a copy with a broken rule
(an option letter missing its Why not line).

**Acceptance Scenarios**:

1. **Given** a valid YAML question, **When** it is passed to `bank.py put`,
   **Then** the change set file gains exactly that question, the draft copy
   returns it from `get`, and `get --yaml` prints the code block byte-identical
   to the input.
2. **Given** a question that breaks a validator rule, **When** it is `put`,
   **Then** the command exits non-zero naming the question id and the rule,
   and neither the change set file nor the draft copy changes.
3. **Given** a question whose lesson would then break a lesson quota (for
   example key-letter balance), **When** it is `put`, **Then** it is rejected
   the same way, naming the lesson and the quota.
4. **Given** an agent that runs a raw `UPDATE` on the draft copy with the
   read-only role, **Then** Postgres refuses it.

---

### User Story 2 - The owner publishes a reviewed change set (Priority: P1)

The owner merges an agent's change set to `main` and runs `bank.py publish`.
Every question in it reaches the bank in one transaction, the change set is
recorded, and `content.json` is regenerated and ready to commit.

**Why this priority**: without publish nothing reaches the bank; it is also
where two agents' edits to the same question must collide loudly.

**Independent Test**: against a scratch Postgres standing in for production,
publish one change set; then publish a second change set whose edited
question was based on the version before the first.

**Acceptance Scenarios**:

1. **Given** a merged change set, **When** the owner publishes it, **Then**
   every question in it is in the bank, a `change_set` row records its id,
   file hash, publisher and time, and `content.json` is rewritten with that
   id as its `bank_version`.
2. **Given** a change set editing a question whose bank version differs from
   the change set's recorded base, **When** it is published, **Then** publish
   fails naming the question, and the bank is unchanged.
3. **Given** any rule failure during publish, **Then** the bank is unchanged
   (all or nothing) and no `change_set` row is written.
4. **Given** a change set already published, **When** publish runs on it
   again, **Then** it reports it as already published and changes nothing.
5. **Given** publish is run from a branch other than `main`, or with
   uncommitted changes to the change set file, **Then** it refuses.

---

### User Story 3 - The markdown bank is imported with nothing lost (Priority: P1)

The whole current bank (419 lesson files, 5,238 questions, the TRACKS.md
lesson tables) becomes the import change set and is published. Three
independent checks pass before any markdown is deleted.

**Why this priority**: a dropped section (a Launch `#### Why` override, a
Tradeoffs verdict, a case-file step) looks fine in the bank until a learner
meets a blank reveal. The product's claim is verified correctness.

**Independent Test**: import at the freeze commit into a scratch database and
run the three checks.

**Acceptance Scenarios**:

1. **Given** the imported bank, **When** `content.json` is built from it,
   **Then** its `tracks` and `cards` are identical to those of the one built
   from markdown at the freeze commit (4,417 cards on 2026-09-29). The
   `version` field differs by design: it carries the build date and git sha.
2. **Given** the imported bank, **When** every question is rendered back to an
   export row, **Then** all rows equal the frozen `exports/questions.json`
   (5,238 on 2026-09-29), and track, lesson and status counts equal the
   markdown's, including the planned lessons from TRACKS.md.
3. **Given** every imported question, **When** it goes JSON → YAML → JSON,
   **Then** it comes back identical.
4. **Given** all three checks pass, **Then** the markdown lesson files, the
   INDEX files, the TRACKS.md lesson tables, `exports/` and
   `export_questions.py` are deleted in one commit naming the freeze commit.

---

### User Story 4 - Anyone can ask the bank a question (Priority: P2)

The owner or an agent asks "which go lessons still have non-launch items
without a launch rendition?" or "what is planned but unauthored in sql?" and
gets an answer from one query, without reading files.

**Why this priority**: status and counts in two places already disagreed
(frontend-engineering-L1-01 `verified` in its file, `planned` in
TRACKS.md, 2026-09-28).

**Independent Test**: on the imported bank, answer the two questions above
with `bank.py list` filters and with read-only SQL, and compare.

**Acceptance Scenarios**:

1. **Given** the imported bank, **When** `bank.py list` is filtered by track,
   lesson, level, format, status, tag or launch rendition presence, **Then**
   it prints matching questions as JSON lines, and the same filter in SQL
   returns the same ids.
2. **Given** a lesson's status, **Then** it exists only in the bank; no file
   in the repo states lesson status.

---

### User Story 5 - The draft copy never loses work (Priority: P2)

An agent has an unpublished change set in its draft copy. The owner publishes
something else, and the agent refreshes its draft copy.

**Why this priority**: refreshing from production must not wipe unpublished
edits.

**Independent Test**: create a change set, publish a different one, run
`bank.py refresh`, then `get` the unpublished question.

**Acceptance Scenarios**:

1. **Given** unpublished change set files in the repo, **When** the draft copy
   is refreshed, **Then** it equals production plus those change sets applied
   in order.
2. **Given** a pending question whose base no longer matches production after
   a refresh, **Then** refresh reports it as a conflict before publish would.
3. **Given** the git history of change sets, **When** `bank.py rebuild
   --verify` replays them into a scratch database, **Then** its contents
   equal production.

---

### Edge Cases

- A question moves to another lesson: its id stays, `lesson_id` changes, and
  learner review history keeps working because it references the id only.
- A question is retired: it stays in the bank with status `retired`, leaves
  `content.json`, and its id is never reused.
- A change set touches a held-out track: it publishes normally; the held flag
  on the track keeps it out of `content.json`.
- Two change sets add the same new id: the second fails at `put` time if both
  are in the same draft, and at publish time otherwise.
- A code block contains a tab, a trailing space or a backslash: it survives
  YAML → bank → YAML unchanged.
- The bank's Postgres is unreachable: the app still builds and all tests pass
  from the committed `content.json`.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The bank MUST hold tracks (with domain weights, version pin and
  a held-out flag), lessons (planned ones included, with status and target
  question count), questions, cross-listings and change sets.
- **FR-002**: A question MUST be one row whose filterable fields are columns
  (at least id, lesson id, format, status, difficulty, intent, tags, trap,
  variant of, min version, source, last verified, updated at, schema version)
  and whose content (stem, body, choices, answer, reveal, launch rendition,
  case-file steps) is one JSON value.
- **FR-003**: Postgres MUST enforce: unique question id, lesson reference,
  allowed format and status values. Each question's JSON MUST pass the
  schema for its format, checked on every `put` and every publish.
- **FR-004**: `bank.py put` MUST accept one or more questions as JSON or
  YAML, run every per-question and per-lesson validator rule, and on success
  record them in the caller's open change set and apply them to the draft
  copy; on failure it MUST change nothing and name each broken rule. The
  per-lesson quotas apply to lessons with status `drafted` or `verified`; a
  `planned` lesson accepts `draft` questions one at a time (never `verified`
  ones), and the quotas run when `bank.py lesson` flips it to `drafted`.
- **FR-005**: `bank.py` MUST offer `get`, `list` (filters of US4), `put`,
  `retire`, `changeset new|show`, `refresh`, `publish`, `check` and
  `rebuild --verify`. Output is JSON by default and YAML on request.
- **FR-006**: Change set files MUST be written only by `bank.py`, carry an
  id, author, reason and, per edited question, the base version it was
  edited from.
- **FR-007**: `publish` MUST run only from a clean `main`, apply one change
  set in one transaction, refuse on any base mismatch or rule failure, record
  the change set (id, file hash, publisher, time) and regenerate
  `content.json` with `bank_version`.
- **FR-008**: The held-out tracks MUST come from the track's flag, not from
  code.
- **FR-009**: The draft copy MUST be rebuildable at any time as production
  plus unpublished change sets; `refresh` MUST do exactly that.
- **FR-010**: Agents' raw database access MUST use a read-only role; only
  `bank.py` writes the draft copy, and only `publish` writes production.
- **FR-011**: The import MUST produce one change set from the markdown at the
  freeze commit and pass the three checks of US3 before any deletion.
- **FR-012**: After cutover, `CLAUDE.md` (Content section), `content/SCHEMA.md`
  (question format guide over the JSON schemas), `content/AUTHORING.md` and
  the scenario-track authoring prompt MUST describe the bank workflow, and no
  doc may tell authors to edit lesson markdown or regenerate `exports/`.
- **FR-013**: The app bundle MUST keep today's contract
  (`specs/1-mvp/001-daily-loop/contracts/content-bundle.md`) apart from the
  added `bank_version`.

### Key Entities

- **Track**: one skill's authored body; slug, domain weights, version pin,
  held-out flag.
- **Lesson**: belongs to one track; id, title, level, domain, status, target
  question count, schema version, version pin.
- **Question**: belongs to its home lesson; id, format, status, filterable
  fields, content document, optional launch rendition.
- **Cross-listing**: a question offered in another track's lesson.
- **Change set**: id, author, reason, questions and lessons touched with
  their base versions; published once, recorded with publisher and time.

## Success Criteria *(mandatory)*

- **SC-001**: The three import checks of US3 pass: bundle `tracks` and
  `cards` identical (4,417 cards), 5,238 export rows equal, 0 round-trip differences.
- **SC-002**: After cutover, a grep of the repo finds no lesson markdown, no
  `exports/`, and no doc instructing a markdown edit.
- **SC-003**: An agent authors and `put`s a 12-question lesson with no
  hand-written JSON and no file edits outside `bank.py`, and the owner
  publishes it in one command.
- **SC-004**: `rebuild --verify` equals production after the import and after
  at least 3 later change sets.
- **SC-005**: Two conflicting change sets on one question: the second publish
  fails and the bank shows the first one's version.
- **SC-006**: With the database unreachable, `pnpm --filter core test` and
  the mobile render-all test pass.

## Out of scope

- An admin UI or web editor for the bank.
- An MCP server over `bank.py` (later, only if the CLI proves insufficient).
- The app reading questions from Postgres directly. The API's per-track
  bundle endpoint is owned by `012-web-client` (ADR-0013), not built here.
- CI-run publish.
- New question formats or renderer work.
- The content fixes waiting behind the freeze (they become change sets after
  cutover, each under its own review).

## Claims

| Claim | Status |
| --- | --- |
| 419 lessons, 5,238 questions in the markdown bank | Verified 2026-09-29: `export_questions.py` printed "419 lessons, 5238 questions"; `validate_content.py` "419/419 lessons pass" |
| Launch bundle is 4,417 cards | Verified 2026-09-29: `build_content.py` printed "4417 cards"; `bundle.test.ts` asserts 4,417 and passed |
| Lesson files hold only frontmatter, a title heading and questions | Verified 2026-09-29 by a script over every lesson file: no prose before the first question besides `# Title`; the only other text is in `INDEX-*.md` |
| Schema migrations run through goose from `api/db/migrations` via `api migrate` | Verified 2026-09-29: `api/db/embed.go`, `api/db/migrations/00001_init.sql`, 003 plan.md l.70–92 |
| No Supabase project exists yet | Verified 2026-09-29: 003 tasks.md T001 (create the dev project) unchecked |
| A Supabase project can host a second schema that API roles cannot see | Assumed; verify when T001 lands |
| YAML `safe_load` plus string-typed schema fields catch YAML type coercion (`no`, `1.20`) | Verified 2026-09-29: `scripts/tests/test_schema.py` rejects unquoted `accepted: [48]`, `min_version: 1.20`, `last_verified: 2026-09-29` and `trap: no` with the field path |
