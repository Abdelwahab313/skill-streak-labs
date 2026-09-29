---
status: accepted
---

# The question bank lives in production Postgres; changes arrive only as change sets

By 2026-09-29 the bank was 419 markdown lesson files (5,238 questions) plus lesson tables in `content/TRACKS.md`. Parallel agents needed a structured way to read and write it, the bank needed to be queryable, and the runtime needed a question table. On 2026-09-29 the owner chose one source of truth for both reads and writes: a `content` schema in the production Supabase project (ADR-0006) holding tracks, lessons, questions, cross-listings and change sets. Each question is one row: real columns for what is filtered, joined or constrained, and a `doc jsonb` for its content (stem, body, choices, answer, reveal, launch rendition), checked by a JSON Schema per format.

Nothing writes production except `publish`, run by the owner from `main`. Every change is a change set: a YAML file in git written only by the `bank.py` CLI, reviewed, merged, then published whole or not at all. Each edited question carries the version it was based on, and publish refuses if production moved since. Agents work in a disposable local draft copy (production plus unpublished change sets), write only through `bank.py put` (validate, then record into a change set), and use a read-only role for raw SQL.

## Considered Options

- **Keep markdown as the source, export JSON.** Reviewable diffs and no database, but two sources for lessons (files and TRACKS.md already disagreed), fragile parsing, and no query path.
- **One JSON file per question in git as the source, Postgres generated.** Keeps git review, but makes Postgres a second copy that can drift; the owner preferred one store.
- **A separate Supabase project for content.** Isolates learner data from authoring, but adds a second managed project; agents never hold production credentials either way.
- **Timestamp sync or dump/restore from the draft to production.** No review record, and a refresh from production silently discards unpublished drafts.
- **JSON-only input for agents.** Multi-line code becomes escaped strings nobody can review; YAML block scalars are accepted as input and stored as JSON.

## Consequences

- `publish` regenerates and commits `apps/mobile/assets/content.json` stamped with the last change set id, so app builds and tests need no database. `exports/` and `export_questions.py` are deleted after the import is verified.
- Production content is rebuildable from git by replaying the import change set and every later one in order; `bank.py rebuild --verify` asserts it.
- Learner data references questions by id with no foreign key; question ids are permanent and questions are retired, never deleted.
- Markdown lesson files, `INDEX-*.md` and the TRACKS.md tables are deleted once the import passes: bundle tracks and cards identical to the markdown build, all 5,238 rows equal to the frozen export, and the YAML round trip clean. Content work is frozen in markdown from spec approval and resumes as the first change sets.
- The held-out tracks become a flag on `track`, replacing the hardcoded set in `build_content.py`.
