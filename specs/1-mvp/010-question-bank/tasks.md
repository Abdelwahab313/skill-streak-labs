# Tasks: Question bank in Postgres

**Input**: `specs/1-mvp/010-question-bank/`: [spec.md](./spec.md), [plan.md](./plan.md),
[research.md](./research.md)

**Status**: Approved 2026-09-29

**Tests**: included. Every user story has a `unittest` file named in plan.md
"Verification", written before the code it covers. SC-001 is three rerunnable
`bank.py import --check-*` subcommands. CLAUDE.md requires every task to name
its verification.

**Rules**: work on `main`, one commit per finished task. Tick a task only after
its **Verify** step passes. If a task has to diverge from the spec, update
`spec.md` in place first (CLAUDE.md). When a task turns an Assumed row in
plan.md Claims into a measurement, update that row in place. Nothing under
`content/*/` changes after T002 (the freeze).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: the spec user story (US1–US5) the task serves
- **User-owned**: needs an account only the user has; the tasks it blocks are
  named in the task

## Path conventions

Python runs from the repo root as `.venv/bin/python scripts/bank.py …`; tests
as `.venv/bin/python -m unittest discover -s scripts/tests` (short form below:
`UT`, or `UT -k <name>` for one file). Database tests use the 003 Docker
container: `docker start ss-pg` (created by 003 quickstart.md step 1), then
`export TEST_DATABASE_URL=postgres://postgres:dev@localhost:5432/postgres`;
each test class creates and drops its own database. The draft copy is the
`content` schema in `ss-pg` (`DRAFT_URL`, `DRAFT_READ_URL`, plan.md
"Connections"). Go commands run with `go -C api …`. There is no host
`psql`: SQL checks run as `docker exec ss-pg psql -U postgres -c …`.

`bank.py` treats `BANK_REPO` (default: the checkout that contains `scripts/`)
as the git repo: change sets live in `$BANK_REPO/content/changes/`, the bundle
at `$BANK_REPO/apps/mobile/assets/content.json`. Tests set it to a temp repo so
`put` and `publish` never touch the real change sets. JSON schemas are always
read from `content/schema/` next to `scripts/`.

## File ownership (for parallel agents)

| Owner | Files | Tasks |
| --- | --- | --- |
| Setup | `.gitignore`, `scripts/requirements.txt`, `scripts/tests/{__init__,helpers}.py`, 005 `plan.md`/`data-model.md`, `CLAUDE.md` (freeze note only) | T002–T005 |
| Schema | `api/db/migrations/00002_content.sql`, `api/migrations_test.go` (new file; `main_test.go` belongs to 005), `scripts/tests/test_roles.py` | T006–T007 |
| Doc | `scripts/bank_doc.py`, `scripts/tests/test_doc.py` | T008–T009 |
| Import | `scripts/bank_import.py`, `content/schema/**`, `scripts/tests/test_import_map.py`, `scripts/tests/test_schema.py` | T010–T012, T027–T028 |
| Rules | `scripts/bank_rules.py`, `scripts/tests/test_rules.py` | T013–T014 |
| DB | `scripts/bank_db.py`, `scripts/tests/test_db.py` | T015–T016 |
| Bundle | `scripts/bank_bundle.py`, `scripts/tests/test_bundle.py`, 001 `contracts/content-bundle.md` | T017–T018 |
| CLI | `scripts/bank.py`, `scripts/tests/test_{put,publish,list,refresh,blind}.py`, `content/changes/**` | T019–T026 |
| Docs | `CLAUDE.md`, `content/{SCHEMA,AUTHORING,TRACKS}.md`, `docs/*-prompt.md`, 001 `quickstart.md` | T029–T033 |

Schema, Doc and Setup start at once. Import starts after T009. Rules, DB and
Bundle start after T009 and T011 (DB also after T007). CLI starts after T014
and T016. Docs start after T025 (the commands they describe exist).

---

## Phase 1: User-owned (start now, in parallel with everything)

- [ ] T001 **User-owned.** Finish 003 T001 (Supabase dev project). Then, in its SQL editor after T007's migration has run there (`MIGRATE_DATABASE_URL=<dev project> go -C api run . migrate`), create the login roles `bank_agent` (in `content_reader`) and `bank_publisher` (in `content_writer`) with the commands T007 records in `content/AUTHORING.md`, and set `BANK_READ_URL` and `BANK_PUBLISH_URL` in your own shell only. **Blocks**: T035, and the bank halves of T037 and T038. **Verify**: `.venv/bin/python -c` connect as `bank_agent` and `SELECT count(*) FROM content.question` returns 0; the same connection's `UPDATE content.question SET status = status` fails with permission denied; plan.md Claims row "Supabase keeps a new schema off the Data API…" becomes Verified by `curl "$SUPABASE_URL/rest/v1/question" -H "apikey: <publishable>" -H "Accept-Profile: content"` returning an error that the schema is not exposed.

**Checkpoint**: only T035, T037 (publish half) and T038 (bank half) wait on this.

---

## Phase 2: Setup

- [x] T002 Freeze: with every content edit of 2026-09-29 committed, check `git status --porcelain content/ exports/ apps/mobile/assets/content.json` is empty, `python3 scripts/validate_content.py` prints 419/419, `python3 scripts/export_questions.py --check` prints "exports up to date", then `git tag bank-freeze`. Record the tagged hash in plan.md "Import" step 1. **Verify**: `git rev-parse bank-freeze` prints the hash written in plan.md; `git diff bank-freeze --stat -- content/` is empty.
- [x] T003 [P] Add a "Content freeze (010)" note at the top of the `CLAUDE.md` Content section: markdown content edits are frozen from 2026-09-29 (spec 010); the pending items (go: 42 non-launch items without `### Launch`, 28 frontmatters still "Go 1.23"/"1.23+"; the BR distractor repair; sql and appsec fan-out after the pilots; linux BR-03 q12 conntrack stem) become the first change sets after cutover. Update the project memory file `project_db_first_bank.md` with the same list. **Verify**: `grep -n "Content freeze (010)" CLAUDE.md` matches once; the memory file lists all five items.
- [x] T004 [P] Create `scripts/requirements.txt` with the three pins in plan.md "Dependencies" (`ruamel.yaml==0.19.1`, `psycopg2-binary==2.9.11`, `jsonschema==4.25.1`), add `.venv/` to `.gitignore`, create `scripts/tests/__init__.py` and `scripts/tests/helpers.py` (shared by the database tests: create a fresh database from `TEST_DATABASE_URL`, apply the migration's Up section, drop it; a frozen-bank loader that yields every track, lesson and question of the import change set once it exists, and before that converts `exports/` at `bank-freeze` with `bank_import.row_to_doc`). **Verify**: `python3 -m venv .venv && .venv/bin/pip install -r scripts/requirements.txt` exits 0; `.venv/bin/python -c "import ruamel.yaml, psycopg2, jsonschema; print(ruamel.yaml.__version__)"` prints 0.19.1; `git status --porcelain` does not list `.venv/`.
- [x] T005 [P] Renumber 005's migration: in `specs/1-mvp/005-instrumentation/plan.md` (l.47, 75, 352, 373) and `data-model.md` (l.60) replace `00002_instrumentation.sql` with `00003_instrumentation.sql`, final values only. **Verify**: `grep -rn "00002_instrumentation" specs/` finds nothing; `grep -rn "00003_instrumentation" specs/1-mvp/005-instrumentation` finds 5 lines.

---

## Phase 3: Foundational (blocks every user story)

**⚠️ No user story work starts before this phase is done.**

### Schema (owner: Schema)

- [x] T006 [P] [US1] Tests before the migration: create `api/migrations_test.go` with `TestContentSchema` (same package and container as `TestMigrations` in `main_test.go`, which stays untouched and keeps the 003 RLS assertions): goose `Up` on an empty DB yields schema `content` with tables `track`, `lesson`, `question`, `cross_listing`, `change_set` and roles `content_reader` and `content_writer`; create `scripts/tests/test_roles.py`: in a fresh database with the migration's Up section applied, a login in `content_reader` gets permission denied on `UPDATE`/`DELETE` of `content.question` and on `SELECT` from a learner table; a login in `content_writer` can `UPDATE` but not `DELETE` `content.question`, can `DELETE` from `content.cross_listing`; `anon`/`authenticated` (created by the test) have no privilege on `content`. **Verify**: `go -C api test -run 'TestMigrations|TestContentSchema' ./...` and `UT -k test_roles` run and fail only because the migration does not exist.
- [x] T007 Write `api/db/migrations/00002_content.sql` (goose up/down) per plan.md "Migration" and the DDL in research.md section 3: five tables, checks (format, status, id patterns), `variant_of` self-FK deferrable, GIN on `question.tags`, `(format, status)` index, no `ON DELETE`, group roles in a `DO` block guarded by `IF NOT EXISTS` inside `StatementBegin/End`, revoke from `anon`/`authenticated` when present. Record the local and bank login-role commands (`bank_agent`, `bank_writer`, `bank_publisher`) in a new "Bank logins" section of `content/AUTHORING.md`. **Verify**: `go -C api test -run 'TestMigrations|TestContentSchema' ./...` and `UT -k test_roles` pass; `MIGRATE_DATABASE_URL=postgres://postgres:dev@localhost:5432/postgres go -C api run . migrate` applies 00002 on `ss-pg` and a second run reports no pending migrations; plan.md Claims row "goose accepts the `DO` block…" becomes Verified (FR-001, FR-003 DB half, FR-010 grants).

### Doc (owner: Doc)

- [x] T008 [P] Create `scripts/tests/test_doc.py` before the code: prose codec round-trips a code span holding one and two backticks, a span that starts with a backtick, tabs, trailing spaces, backslashes; YAML dump of a doc emits every multi-line string as a `|` literal block and dumping twice is byte-identical; shorthand (plain string = one `p`) is emitted exactly when a value is a single `p` and loads back to the same Blocks; the character rule rejects `\r`, C0 controls except tab/newline, DEL, U+0085, U+2028, U+2029, U+FEFF with the JSON path; hash equals `sha256` over sorted-key compact JSON with `ensure_ascii=False`, excluding `change_set_id`, `updated_at`, `sha256`. **Verify**: `UT -k test_doc` runs and fails only because `bank_doc` does not exist.
- [x] T009 Create `scripts/bank_doc.py` per plan.md "Question document": prose codec, Blocks shorthand, ruamel.yaml YAML 1.2 load/dump with the research.md section 4 settings, key order of `docs/examples/*.json`, character rule, `doc_hash`. **Verify**: `UT -k test_doc` passes (spec edge case "tab, trailing space or backslash").

### Import mapping (owner: Import)

- [x] T010 [US3] Create `scripts/tests/test_import_map.py` before the code: for every row of `exports/questions.json`, `doc_to_row(row_to_doc(row))` equals the row (5,238 of 5,238), covering the losses research.md lists for the example converter (399 tradeoffs rows, `answer.text` for typed and self grading, `case_steps`, the 29 line-keyed `why_not`, the 499 ordered `verified_output`); tracks and lessons parsed from `content/TRACKS.md` give 17 tracks (the `## <slug>` sections; `exports/lessons.json` has the same 17) and 471 lessons, and a file-vs-TRACKS status mismatch is returned, not raised. **Verify**: `UT -k test_import_map` runs and fails only because `bank_import` does not exist.
- [x] T011 Create `scripts/bank_import.py` with `row_to_doc`, `doc_to_row`, `tracks_from_md`, `lessons_from_md`, reusing `validate_content.parse_questions`/`split_sections`/`launch_view` and `export_questions.question_row` (plan.md "Import" step 2). **Verify**: `UT -k test_import_map` passes; update plan.md Claims row "Prose as strings…is lossless" with "codec verified by test_import_map, 5,238/5,238".
- [x] T012 Write `content/schema/defs.json` and one `content/schema/<format>.json` per format (22), per plan.md "Per-format JSON Schema": required/allowed body, choices and answer keys per format, strings required where YAML would coerce (`accepted`, `min_version`, `source`, `last_verified`, table cells), no extra keys; `scripts/tests/test_schema.py`: every doc from `row_to_doc` over the frozen export validates against its format's schema; YAML input with `accepted: [48]`, `min_version: 1.20` or `last_verified: 2026-09-29` unquoted is rejected with its path; a doc with an unknown body key is rejected. **Verify**: `UT -k test_schema` passes; `ls content/schema/*.json | wc -l` = 23 (FR-003 schema half).

### Rules (owner: Rules)

- [x] T013 [P] Create `scripts/tests/test_rules.py` before the code, one case per rule family in research.md section 1 (per-question, per-lesson quotas incl. key-letter balance and longest-option, schema-2 quotas, Tradeoffs verdicts, launch-rendition rules, bank-wide id uniqueness and cross-listing targets), each seeded to fail with the rule named in the message; and a clean run over all docs grouped by lesson from the frozen export reports 0 failures (VC reports 419/419). **Verify**: `UT -k test_rules` runs and fails only because `bank_rules` does not exist.
- [x] T014 Create `scripts/bank_rules.py`: schema check via `jsonschema` plus the rules ported from `validate_content.py`/`build_content.py` with the same thresholds, each failure naming the question or lesson id and the rule. **Verify**: `UT -k test_rules` passes (FR-003 rules half, FR-004 rule set).

### DB (owner: DB)

- [x] T015 [P] Create `scripts/tests/test_db.py` before the code: loading a change set's entries into a fresh migrated database applies put/retire/lesson/track and recomputes `sha256`; `sha256` read back equals `doc_hash` for every question of the full import (5,238); retire sets status and never deletes; reads by id and by filters return docs equal to what was written. **Verify**: `UT -k test_db` runs and fails only because `bank_db` does not exist.
- [x] T016 Create `scripts/bank_db.py`: connections by the four env vars, reads, `apply_entries`, `COPY`-based copy of the five tables between two connections, and the publish transaction primitives (advisory lock `hashtext('content.publish')`, `SELECT … FOR UPDATE` base check). **Verify**: `UT -k test_db` passes; plan.md Claims row "SHA-256 over sorted-key JSON survives jsonb" gains "and via bank_db, test_db".

### Bundle (owner: Bundle)

- [x] T017 [P] Create `scripts/tests/test_bundle.py` before the code: a bundle built by `bank_bundle` from the import docs has `tracks` and `cards` equal to those of `build_content.py` at `bank-freeze` (4,417 cards); held tracks come from `track.held`, not code; a retired question leaves the bundle; the output carries top-level `bank_version`. **Verify**: `UT -k test_bundle` runs and fails only because `bank_bundle` does not exist.
- [x] T018 Create `scripts/bank_bundle.py` per plan.md "Bundle" (native launch-format doc, else launch rendition merged over the parent, else skipped; `card_for` over a doc; `input_for` moved unchanged; 001 invariants); add `bank_version` to `specs/1-mvp/001-daily-loop/contracts/content-bundle.md`. **Verify**: `UT -k test_bundle` passes (FR-008, FR-013).

**Checkpoint**: every module under `scripts/bank_*.py` exists and `UT` passes except the CLI tests not yet written.

---

## Phase 4: User Story 1 — an agent adds a question without touching a file (P1) 🎯 MVP

**Independent Test**: spec US1 independent test.

- [x] T019 [US1] Create `scripts/tests/test_put.py` before the code (runs `bank.py` as a subprocess against a test database as the draft, in a temp copy of `content/changes/`): `changeset new --slug x --reason y` prints an id matching `cs-\d{8}-\d{4}-x` and creates the file; a valid YAML question with a 20-line code block `put --cs <id>` adds exactly one entry with `base: new`, and `get --yaml --draft` prints the code block byte-identical to the input (AS1); a question missing a Why-not line is rejected naming id and rule, with file bytes and draft row count unchanged (AS2); a question that breaks the lesson's key-letter balance is rejected naming lesson and quota, nothing changed (AS3); a second `put` of the same id replaces its entry and keeps the first base; `changeset show <id> --diff` prints a unified diff of base YAML vs new YAML; a duplicate new id in the same draft is rejected (edge case). **Verify**: `UT -k test_put` runs and fails only on the missing commands.
- [x] T020 [US1] Create `scripts/bank.py` (`argparse`) with `changeset new|show [--diff]`, `get [--yaml] [--draft]`, `put --cs`, `retire --cs`, `lesson --cs`, `track --cs`: validate with `bank_doc` + `bank_rules` on the lesson as it would be, then write the entry (byte-stable dump) and apply it to the draft via `bank_db`; on failure change nothing. A missing dependency prints the plan.md install command. **Verify**: `UT -k test_put` and `UT -k test_roles` pass (US1 AS1–AS4, FR-004, FR-005 write half, FR-006).

---

## Phase 5: User Story 2 — the owner publishes a reviewed change set (P1)

**Independent Test**: spec US2 independent test.

- [x] T021 [US2] Create `scripts/tests/test_publish.py` before the code (temp git repo with `main`, a scratch database as the bank, `BANK_PUBLISH_URL` pointed at it): publish of a merged change set writes every entry, one `change_set` row (id, file SHA-256, publisher, time), `content.json` with `bank_version`, a `published.log` line, and one git commit `Publish <id>: <reason>` (AS1); a stale base fails naming the question, bank unchanged (AS2, SC-005); `base: new` on an id already in the bank is refused the same way; a rule failure rolls back with no `change_set` row (AS3); republish reports already published (AS4); non-`main`, dirty tree, uncommitted change set file, or missing `BANK_PUBLISH_URL` each refuse (AS5); two concurrent publishes serialise on the advisory lock; a failing git commit after `COMMIT` is fixed by `publish --recommit <id>`. **Verify**: `UT -k test_publish` runs and fails only on the missing command.
- [x] T022 [US2] Add `publish <id> [--recommit]` to `scripts/bank.py` per plan.md "Publish" steps 1–9. **Verify**: `UT -k test_publish` passes (FR-007, SC-005).

---

## Phase 6: User Story 4 — anyone can ask the bank a question (P2)

- [x] T023 [P] [US4] `scripts/tests/test_list.py` then `list` (filters `--track --lesson --level --format --status --tag --launch yes|no`, JSON lines) and `lesson-status [--track]` in `scripts/bank.py`. Test: on a database loaded with the import, each filter returns the same ids as the equivalent SQL run as the reader login; "go lessons with non-launch items and no launch rendition" and "sql lessons planned" are each answered by one `list`/`lesson-status` call. **Verify**: `UT -k test_list` passes (US4 AS1, FR-005 read half).

---

## Phase 7: User Story 5 — the draft copy never loses work (P2)

- [x] T024 [US5] Create `scripts/tests/test_refresh.py` before the code: with a pending change set and a different change set published to the scratch bank, `refresh` makes the draft equal bank + pending sets in id order and the pending question is still returned by `get --draft` (AS1); a pending entry whose base no longer matches reports a conflict naming the question (AS2); `rebuild --verify` replaying `published.log` into a scratch database matches the bank per `(id, sha256)` per table, after the import plus 3 change sets (AS3, SC-004 local half); `check` reports a `bank_version` mismatch when `content.json` is stale and 0 problems when current. **Verify**: `UT -k test_refresh` runs and fails only on the missing commands.
- [x] T025 [US5] Add `refresh`, `check` and `rebuild --verify` to `scripts/bank.py` per plan.md subcommand table. **Verify**: `UT -k test_refresh` passes; `refresh` of the full import into `ss-pg` takes under 5 s (research.md measured 0.81 s for dump+restore) (FR-009, SC-004 local).
- [x] T026 [P] [US1] `scripts/tests/test_blind.py` then `blind <lesson> <out.yaml>` and `blind --keys <lesson>` in `scripts/bank.py`, replacing `rekey_strip.py`: output has no answer, why, why-not or verified-output fields; order-steps are shuffled and relabelled with the mapping in `<out>.steps`. **Verify**: `UT -k test_blind` passes.

**Checkpoint**: `UT` passes in full; every FR-005 command exists.

---

## Phase 8: User Story 3 — the markdown bank is imported with nothing lost (P1)

**Independent Test**: spec US3 independent test.

- [x] T027 [US3] Add `import` to `scripts/bank.py` (via `bank_import`): read the markdown at `bank-freeze` (`git show bank-freeze:<path>` or a `git worktree` at the tag, not the working tree) and write `content/changes/cs-<date>-import.yaml` with track, lesson (471, planned included) and question (5,238) entries, all `base: new`; print every file-vs-TRACKS status mismatch. **Verify**: the file exists, `bank.py changeset show` counts 17/471/5,238 entries; its size is recorded in plan.md Claims (row "import change set file is about the size of exports") as Verified with the byte count.
- [x] T028 [US3] Load the import change set into a fresh scratch database (`put`-path validation included) and run `bank.py import --check-bundle`, `--check-rows`, `--check-yaml`. **Verify**: check-bundle reports `tracks` and `cards` equal, 4,417 cards (AS1); check-rows reports 5,238/5,238 rows equal and per-track, per-lesson, per-status counts equal, 471 lessons (AS2); check-yaml reports 0 differences (AS3). Record the three outputs and the date in plan.md Claims (SC-001).

### Docs (owner: Docs; T029–T033 in parallel after T025)

- [x] T029 [P] Rewrite the `CLAUDE.md` Content section per plan.md "Docs rewritten": `bank.py` workflow (`changeset new`, `put --cs`, `changeset show --diff`, owner-only `publish`, `refresh`, `check`), no `validate_content.py`/`export_questions.py`/`exports/` instructions; keep T003's freeze list, reworded as "first change sets". Constitution III is already amended (2.0.0); only confirm it names `bank.py`. **Verify**: `grep -n "validate_content\|export_questions\|exports/" CLAUDE.md` finds nothing; `grep -n "bank.py" .specify/memory/constitution.md` matches (FR-012).
- [x] T030 [P] Rewrite `content/SCHEMA.md` as the question format guide over `content/schema/*.json` (doc shape, Blocks, prose codec, shorthand, per-format keys, launch rendition, character rule); drop the markdown syntax sections; lesson statuses `planned | drafted | verified | retired` (plan.md Conflicts: `published` removed). **Verify**: every format in `content/schema/` is named in SCHEMA.md (a loop over the file names with `grep -c`); `grep -n '^## .*-q[0-9]\|^### Stem\|^### Options\|^### Why not\|frontmatter' content/SCHEMA.md` finds no markdown-question syntax (YAML examples of the `put` input are expected) (FR-012).
- [x] T031 [P] Rewrite `content/AUTHORING.md` for authoring through `put` (YAML shorthand, code in `|` blocks, strings quoted where the schema requires), `blind` for the cold re-key, `changeset show --diff` for review; keep the verification, sources, quotas and track policies; keep T007's "Bank logins" section. **Verify**: `grep -n "rekey_strip\|validate_content\|lesson file" content/AUTHORING.md` finds nothing (FR-012).
- [x] T032 [P] `content/TRACKS.md`: delete every lesson table and the planned-totals table; keep charters, domain weights, version pins and source rationale; add one line pointing at `bank.py lesson-status`. **Verify**: `grep -c '^| .*-L[0-9]-\|^| .*-BR-' content/TRACKS.md` = 0; the 17 track charters are still present (US4 AS2, FR-012).
- [x] T033 [P] Rewrite `docs/scenario-tracks-authoring-prompt.md` and `docs/go-question-enrichment-prompt.md` so agents output YAML for `bank.py put --cs <id>` and run `changeset show --diff`, never lesson markdown; update 001 `quickstart.md` so the bundle is built by `publish`, not `build_content.py`. **Verify**: `grep -n "\.md\b.*lesson\|build_content\|validate_content" docs/*-prompt.md specs/1-mvp/001-daily-loop/quickstart.md` finds nothing that instructs a markdown edit (FR-012).

### Cutover

- [x] T034 [US3] Cutover commit, after T028 and T029–T033: apply the import change set to the draft (`bank.py import --load` as `bank_writer` on `ss-pg`, since no bank exists before T001/T035; `refresh` takes over once the import is published), then delete the 419 lesson files, `content/*/INDEX-*.md`, `exports/`, `scripts/{build_content,validate_content,export_questions,rekey_strip}.py`, `scripts/bank_import.py` (and `bank.py import`), `scripts/tests/test_import_map.py`, `packages/core/test/exports.test.ts`, `docs/examples/`; drop the `exports/` fallback from the frozen-bank loader in `scripts/tests/helpers.py` so every test reads the import change set; update `packages/core/test/bundle.test.ts` and `apps/mobile/test/render-all.test.tsx` only if they import a deleted script (checked 2026-09-29: neither does; `render-all` requires `content.json` only). Commit message names `bank-freeze` and its hash. **Verify**: SC-002: `git ls-files 'content/*/*.md' exports scripts/validate_content.py` is empty; `grep -rn "validate_content\|export_questions\|exports/" --include='*.md' CLAUDE.md content docs/*-prompt.md` finds nothing; `bank.py get linux-L4-02-numa-hugepages-q23 --draft --yaml` prints the question (US3 AS4).

---

## Phase 9: Publish to the bank and polish

- [ ] T035 [US3] [US5] **Blocked by T001.** Owner runs `bank.py publish cs-<date>-import` against the dev project, then `bank.py check` and `bank.py rebuild --verify`. **Verify**: publish commits `content.json` with `bank_version` = the import id and a `published.log` line; `check` reports 0 problems; `rebuild --verify` matches; `bank.py list --track linux | wc -l` = 596.
- [x] T036 SC-006 and full suites with no database env set (`env -u DATABASE_URL -u DRAFT_URL -u BANK_READ_URL`): `pnpm --filter core test`, `pnpm --filter mobile test -- render-all`; then with `ss-pg` up: `UT`, `go -C api vet ./...`, `go -C api test ./...`. **Verify**: all pass; core and render-all still see 4,417 cards (SC-006).
- [ ] T037 SC-003: an agent authors `sql-L1-01-nulls-three-valued` (12 questions, planned in the bank) from `docs/scenario-tracks-authoring-prompt.md` and AUTHORING.md, using only `changeset new`, `put --cs`, `get`, `changeset show --diff`; the owner reviews and merges it. The publish half is **blocked by T001**. **Verify**: `git log -p` of the agent's commits touches only `content/changes/`; no JSON was hand-written (the change set's entries came from YAML `put`); after T001, `bank.py publish <id>` succeeds in one command and `bank.py lesson-status --track sql` shows the lesson with 12 questions.
- [ ] T038 SC-004 on the bank, **blocked by T001**: after T035 and T037, publish two more freeze-list change sets (the 28 Go frontmatter pins via `lesson`, and linux BR-03 q12 via `put`), then `bank.py rebuild --verify`. **Verify**: matches after import + 3 change sets.
- [x] T039 Final check: walk every FR-001…FR-013, SC-001…SC-006, each user story's acceptance scenarios and each edge case in spec.md against the task verifications, using the coverage table below, and write a "Final check" table in this file. **Verify**: every item traced to a passing task or marked pending-user with its blocking task; any gap becomes a new task here before 010 is called done.

### Final check (T039 walk, 2026-09-30)

Runs of this walk on `ff9bd20` with `ss-pg` up: `UT` 104 tests OK in 59 s (the
frozen-bank rule run: 0 errors, 0 warnings); `go -C api test -run
'TestMigrations|TestContentSchema' ./...` ok; with no database env set,
`pnpm --filter core test` 67/67 and `pnpm --filter mobile test -- render-all`
14/14; the committed `content.json` has 4,417 cards over 12 tracks and no
`bank_version` yet (the first publish, T035, writes it). Read-only on the draft
as `bank_agent`: `bank.py check --draft` ran every rule over 5,262 questions
with no rule problem; its one problem is the 012 `content.bundle` draft rows
stamped by an earlier draft version than the latest `put`, which
`bank.py bundle --draft` rewrites (not run: it writes the draft). `bank.py
check` without `--draft` stops at `BANK_READ_URL is not set`: no bank exists
before T001. `content/changes/published.log` does not exist: nothing is
published.

| Item | Result |
| --- | --- |
| FR-001 | Pass: T006/T007 (`00002_content.sql` five tables, `track.held`, `lesson.status`/`target_q`; `TestContentSchema` ok); T027 `changeset show cs-20260929-1645-import` = 471 lesson, 5,238 put, 17 track |
| FR-002 | Pass: T007 (`00002_content.sql:45-73` filterable columns + `doc jsonb`), T009/T011, T015 (`test_db.py:202` every row re-hashes to its stored `sha256`) |
| FR-003 | Pass: T007 (`00002_content.sql:46-54` unique id, lesson FK, format and status checks), T012 (23 files in `content/schema/`, `test_schema`), T014 (`test_rules`), T020/T022 (`test_put.py:160`, `test_publish.py:137`) |
| FR-004 | Pass: T019/T020 `test_put.py:142` (records and applies), `:160` (rule named, file and draft unchanged), `:174` (lesson quota named) |
| FR-005 | Pass: T020, T022, T023, T025, T026; `bank.py --help` lists `get`, `list`, `put`, `retire`, `changeset`, `refresh`, `publish`, `check`, `rebuild` among its 14 subcommands; `get --yaml` (`test_put.py:142`) |
| FR-006 | Pass: T019/T020 `test_put.py:134` (id, reason), `:188` (a second `put` keeps the first base); `changeset show` prints the author; T037 commits `b2c49c6`, `683fd8a` touch only the `bank.py`-written change set |
| FR-007 | Pass: T021/T022 `test_publish.py:81` (one transaction, `change_set` row, `content.json` with `bank_version`), `:120`, `:137`, `:157` (non-`main`, dirty tree, missing `BANK_PUBLISH_URL` refuse) |
| FR-008 | Pass: T017/T018 `test_bundle.py:48`; `bank_bundle.py:122` reads `track["held"]`, no track list in code |
| FR-009 | Pass: T024/T025 `test_refresh.py:93` (bank + pending sets in id order), `:184` (full import refresh under 5 s) |
| FR-010 | Pending-user: T001 (bank logins on the dev project). Local half pass: T007 `test_roles.py:70` (reader cannot write), `:83` (writer cannot delete questions), `:93` (API roles see nothing) |
| FR-011 | Pass: T002 (`bank-freeze` = `fbeeab6`), T027, T028 (plan.md Claims row "SC-001"), T034 deletion after them (`61db49d`) |
| FR-012 | Pass: T029–T033 greps re-run: no `validate_content`/`export_questions`/`exports/` in `CLAUDE.md`, `content/*.md`, `docs/*-prompt.md`; every format named in `content/SCHEMA.md`; 0 lesson-table rows in `content/TRACKS.md`, which points at `lesson-status` (l.12) |
| FR-013 | Pass: T017/T018 `test_bundle.py:34` (tracks and cards equal `build_content.py` at the tag), `:67` (`bank_version`); `contracts/content-bundle.md` names `bank_version`; T036 |
| SC-001 | Pass: T028, plan.md Claims row "SC-001": 4,417 vs 4,417 cards, 5,238/5,238 rows, 0 round-trip differences |
| SC-002 | Pass: T034 (`61db49d`); re-run: `git ls-files 'content/*/*.md' exports scripts/validate_content.py` empty, no `docs/examples/` or `rekey_strip.py`; the remaining `validate_content.py` mentions are dated records (`docs/*-track-research-2026-09-28.md`, built specs 001–005, `stage.md` Claims), none instructs an edit |
| SC-003 | Pending-user: T037 publish half (T001, then T035). Authoring half pass: `cs-20260929-1941-sql-l1-01` = 1 lesson, 12 put via `bank.py`; commits `b2c49c6`, `683fd8a` touch only `content/changes/`; draft `lesson-status --track sql` shows `sql-L1-01-nulls-three-valued verified, 12 live` |
| SC-004 | Pending-user: T038 (after T035 and T037). Local half pass: T024 `test_refresh.py:126` (`rebuild --verify` after the import + 3 change sets) |
| SC-005 | Pass: T021/T022 `test_publish.py:120` (second publish fails naming the question, the bank keeps the first version) |
| SC-006 | Pass: T036; re-run this walk with no database env: core 67/67, render-all 14/14 |
| US1 AS1 | Pass: T019/T020 `test_put.py:142` (one entry `base new`, 20-line code block byte-identical from `get --yaml --draft`) |
| US1 AS2 | Pass: `test_put.py:160` |
| US1 AS3 | Pass: `test_put.py:174` |
| US1 AS4 | Pass: T006/T007 `test_roles.py:70` (`UPDATE`/`DELETE` as a `content_reader` login refused) |
| US2 AS1 | Pass: `test_publish.py:81` |
| US2 AS2 | Pass: `test_publish.py:120` |
| US2 AS3 | Pass: `test_publish.py:137` (rolled back, no `change_set` row) |
| US2 AS4 | Pass: `test_publish.py:150` |
| US2 AS5 | Pass: `test_publish.py:157` |
| US3 AS1 | Pass: T017 `test_bundle.py:34`, T028 check-bundle |
| US3 AS2 | Pass: T028 check-rows (5,238/5,238; track, lesson and status counts equal; 471 lessons, 52 planned) |
| US3 AS3 | Pass: T028 check-yaml (0 differences); T008/T009 `test_doc.py:102` |
| US3 AS4 | Pass: T034 `61db49d` names `bank-freeze` `fbeeab6`; `get linux-L4-02-numa-hugepages-q23 --draft --yaml` prints the question (re-run) |
| US4 AS1 | Pass: T023 `test_list.py:51` (each filter equals the reader-login SQL); re-run on the draft: `list --track go --launch missing` = 42 |
| US4 AS2 | Pass: T023 `test_list.py:82`, T032 (TRACKS.md has no status); draft `lesson-status --track sql` = 24 planned, 4 verified |
| US5 AS1 | Pass: T024/T025 `test_refresh.py:93` |
| US5 AS2 | Pass: `test_refresh.py:117` (conflict names the question) |
| US5 AS3 | Pending-user: T035 and T038 (production). Local half pass: `test_refresh.py:126` against a scratch bank |
| Edge: question moves lesson | Pass: T015 `test_db.py:132`, `test_bundle.py:75`; learner `review.card_id` is text with no FK (`00001_init.sql:22`) |
| Edge: question retired | Pass: `test_db.py:98` (retire never deletes), `test_bundle.py:58` (leaves the bundle); `base: new` on an existing id refused (`test_publish.py:132`) |
| Edge: held-out track | Pass: publish and `apply_entries` have no held branch (`bank.py:342` only type-checks `held`); `test_bundle.py:48`; the held sql track took `cs-20260929-1941-sql-l1-01` through `put` like any other |
| Edge: two change sets add the same new id | Pass: `test_put.py:217` (same draft), `test_publish.py:132` (at publish) |
| Edge: tab, trailing space, backslash | Pass: T008/T009 `test_doc.py:29`; `test_put.py:142` round-trips tabs and a trailing space through `put`/`get` |
| Edge: bank unreachable | Pass: T036 and this walk's no-env core and render-all runs |

No gap. T039 is done; the open items are user-owned: T001 (Supabase dev
project + `bank_agent`/`bank_publisher` logins) and what it blocks, T035, the
publish half of T037 and T038. spec.md Claims row "A Supabase project can host
a second schema that API roles cannot see" stays Assumed until T001.

## Dependencies & execution order

### Phases

- **User-owned (T001)**: start now; needs T007 merged for the migration; blocks T035, T037 (publish half), T038.
- **Setup (T002–T005)**: T002 first of all content-reading tasks; T003–T005 any time.
- **Schema (T006–T007)**: T006 → T007; T007 also needs T004's `helpers.py` for `test_roles`.
- **Doc (T008–T009)**: T008 → T009.
- **Import mapping (T010–T012)**: after T009; T010 → T011 → T012.
- **Rules (T013–T014)**: after T011 and T012; T013 → T014.
- **DB (T015–T016)**: after T007 and T011; T015 → T016.
- **Bundle (T017–T018)**: after T011 and T002; T017 → T018.
- **US1 (T019–T020)**: after T014 and T016; T019 → T020.
- **US2 (T021–T022)**: after T020 and T018.
- **US4 (T023)**: after T020.
- **US5 (T024–T026)**: T024 → T025 after T022; T026 after T020.
- **US3 (T027–T028)**: after T025 (uses `put`-path loading); T027 → T028.
- **Docs (T029–T033)**: after T025, in parallel.
- **Cutover (T034)**: after T028 and T029–T033.
- **Bank and polish (T035–T039)**: T035 after T034 and T001; T036 after T034; T037 after T034 (publish half after T035); T038 after T035 and T037; T039 last.

### Blocked by user-owned tasks

| User-owned task | Blocks |
| --- | --- |
| T001 Supabase dev project + bank logins | T035, T037 (publish half), T038 |

Everything else (T002–T034, T036, T037 authoring half, T039) runs on Docker
Postgres with no outside account.

## Parallel lanes

Lanes for subagent fan-out; each lane owns the files in "File ownership" and
works through its tasks in order.

```text
# Start (4 agents + user):
Setup T002→T003,T004,T005   Schema T006→T007   Doc T008→T009   User T001 (after T007)

# After T009:
Import T010→T011→T012

# After T011 (+T012 for Rules, +T007 for DB, +T002 for Bundle), 3 agents:
Rules T013→T014   DB T015→T016   Bundle T017→T018

# After T014+T016, one CLI agent (bank.py is one file):
T019→T020 → T021→T022 → T023 → T024→T025 → T026

# After T025, 6 agents:
Import T027→T028   Docs T029 | T030 | T031 | T032 | T033

# Then one agent: T034 cutover → T036; owner: T035, T037, T038 as T001 allows; T039 last.
```

## Implementation strategy

1. Setup and Foundational (Phases 2–3): freeze tag, venv, migration and
   roles, doc codec, row↔doc mapping, schemas, rules, DB access, bundle. No
   outside account.
2. US1 then US2 (the write path and publish), **stop and validate** with
   `UT`.
3. US4 and US5 (query, refresh, rebuild, check), then `blind`.
4. US3: import, the three checks, docs, cutover.
5. Publish to the dev project when T001 lands; SC-003/SC-004 on the bank;
   final walk (T039).

## Coverage

| Spec item | Tasks |
| --- | --- |
| FR-001 | T006, T007, T027 |
| FR-002 | T007, T009, T011, T015 |
| FR-003 | T006, T007, T012, T014 |
| FR-004 | T019, T020 |
| FR-005 | T020, T022, T023, T025 |
| FR-006 | T019, T020 |
| FR-007 | T021, T022 |
| FR-008 | T017, T018 |
| FR-009 | T024, T025 |
| FR-010 | T006, T007, T001 |
| FR-011 | T002, T027, T028 |
| FR-012 | T029, T030, T031, T032, T033, T034 |
| FR-013 | T017, T018, T036 |
| SC-001 | T017, T028 |
| SC-002 | T034 |
| SC-003 | T037 |
| SC-004 | T024, T025, T038 |
| SC-005 | T021, T022 |
| SC-006 | T036 |
| US1 AS1–AS3 | T019, T020 |
| US1 AS4 | T006, T007 |
| US2 AS1–AS5 | T021, T022 |
| US3 AS1–AS3 | T010, T011, T017, T028 |
| US3 AS4 | T034 |
| US4 AS1 | T023 |
| US4 AS2 | T023, T032 |
| US5 AS1–AS2 | T024, T025 |
| US5 AS3 | T024, T025, T035, T038 |
| Edge: question moves lesson | T015 (put with new `lesson_id`, id kept), T021 |
| Edge: question retired | T015, T017 |
| Edge: change set touches a held track | T017 |
| Edge: two change sets add the same new id | T019 (same draft), T021 (`new` on an existing id at publish) |
| Edge: tab, trailing space, backslash in code | T008, T009, T019 |
| Edge: bank unreachable, app still builds | T036 |
