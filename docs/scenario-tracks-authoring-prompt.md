# Brief: author the remaining scenario-track lessons

You are the orchestrator. You author the 57 `planned` lessons in the
`backend-engineering`, `frontend-engineering` and `sre` sections of
`content/TRACKS.md` through parallel subagents. You verify every result
yourself; a subagent saying "validator passed" doesn't count until you have
run it.

## Read first

1. `CLAUDE.md` and `CONTEXT.md`: governance and glossary (Home lesson,
   Cross-listing).
2. `content/SCHEMA.md`: "Question block", the format enum, "Tradeoffs
   (scenario tracks)", the `also` field and the BR-format addendum
   (`### Probe`).
3. `content/AUTHORING.md`: quality rules, key hygiene, stems and voice, the
   bar-raiser rubric, "Scenario tracks" (form, quotas, verification) and
   version pins.
4. `docs/adr/0003-mvp-ships-all-tracks.md` (these tracks are held out of the
   launch bundle) and `docs/adr/0005-scenario-tracks-verdict-reveal.md`.
5. The three approved pilots, which set the quality bar:
   - `content/backend-engineering/backend-engineering-L3-01-idempotent-retries.md`
   - `content/frontend-engineering/frontend-engineering-L3-01-optimistic-ui-rollback.md`
   - `content/sre/sre-L3-01-error-budget-burn.md`

## Batches (9 subagents, launched in one message)

| Agent | Rows |
| --- | --- |
| backend-l1l2 | backend-engineering L1-01..03, L2-01..05 (8) |
| backend-l3 | backend-engineering L3-02..06 (5) |
| backend-l4br | backend-engineering L4-01..03, BR-01..03 (6) |
| frontend-l1l2 | frontend-engineering L1-01..03, L2-01..05 (8) |
| frontend-l3 | frontend-engineering L3-02..06 (5) |
| frontend-l4br | frontend-engineering L4-01..03, BR-01..03 (6) |
| sre-l1l2 | sre L1-01..03, L2-01..05 (8) |
| sre-l3 | sre L3-02..06 (5) |
| sre-l4br | sre L4-01..03, BR-01..03 (6) |

Take lesson ids, titles and domains from TRACKS.md; never invent them.
Agents that hit the turn limit can be resumed with SendMessage.

## What each subagent prompt must carry

Subagents start with no context. Paste the rules in; don't just point at
this file.

- **Files and reading.** It reads the files under "Read first" in full,
  including all three pilots, then writes one file per lesson at
  `content/<skill>/<lesson-id>.md`. The files are schema 1 with 12
  questions (BR: 10). The frontmatter follows SCHEMA.md, and `version-pin`
  names what the code actually ran on.
- **Stems.** Every stem is a job moment on a running system. It gives hard
  constraints (team size, deadline, SLO, traffic, existing stack), uses
  concrete values, and runs at most two sentences plus a constraints line.
  Scenarios are openly hypothetical. Never name a real incident without its
  postmortem URL.
- **Tradeoffs.** `mcq`/`what-breaks` items carry `### Tradeoffs` instead of
  `### Why not`. The verdicts are `fits — accept: <cost>.` (the key, and
  only the key), `wins when <constraint change>` and `breaks at <concrete
  failure point>`. Items need at least 1 `wins when`, and at least 2 at L3,
  L4 and BR. Every option must be a strategy a competent engineer would
  propose; no strawmen. "Slower" is never a failure point.
- **Quotas.** Option items make up at most two thirds of a lesson. Each
  lesson needs at least 2 evidence items (`debug-snippet`, `cloze-config`,
  `predict-output`) built on a real log, config, query plan or trace, and at
  least 1 `order-steps`. It needs 3 or more distinct formats, 4 or more at
  L3+.
- **Difficulty bands.** L1 1–2, L2 2–3, L3 3–4, L4 4–5, BR 4–5. One stretch
  item per lesson is allowed.
- **L1 and L2.** These are still scenario-framed, but with fewer and simpler
  constraints. L1 teaches the concept inside a small concrete scene.
- **BR.** Every item carries `### Probe`, which `### Why` must answer.
  Prefer "you chose X; which argument defends it against Y" and "which
  constraint flips this" framings. At most 2 plain `mcq`.
- **Key hygiene.** No letter is the key in more than 50% of items; aim for
  an even A–D spread. The key is strictly the longest option in at most 40%
  of items. Keep all options within ±30% of each other's length.
- **Sources.** Every `source` is a primary page opened in this session:
  RFCs and IETF drafts, postgresql.org/docs/17, redis.io, vendor API docs,
  react.dev, tanstack.com, MDN, web.dev, the WAI-ARIA APG, sre.google and
  prometheus.io. No blogs. `last-verified` is the authoring date.
- **Quotes.** WebFetch returns summaries, so check every quoted string
  against the raw page (curl) before quoting it.
- **Mechanisms.** Every `breaks at` and `wins when` rests on a mechanism
  that is sourced or reproduced. Reproduce a failure point cheaply (about
  50 lines or fewer) in Docker (`postgres:17`, `redis:8`, `prom/prometheus`)
  or in a Node scratch project, and paste the real output under
  `### Verified-output` with a plain line naming the environment. Never
  hand-write output.
- **Numbers.** Compute every number with python, two independent ways.
- **Versions.** Frontend library versions come from `npm view` on the
  authoring date and are never recalled.
- **No duplicates.** Read the neighbouring existing lessons first:
  system-design (for example `system-design-L3-06-idempotency-retries`),
  data-intensive, postgres, nestjs, go, kubernetes, linux and aws-cloud.
  Don't restate a fact they already test; cross-list it with
  `also: [<existing lesson id>]` instead, using only ids that exist in
  TRACKS.md. A single-tool fact belongs to the tool's track.
- **Parallel safety.** Scratch dirs go under `/tmp/ss-<agent-name>/` and
  Docker containers are named `ss-<agent-name>-*`; the agent removes both
  when it's done. In TRACKS.md it edits only its own rows' Status cells, one
  small exact Edit each, and never rewrites the file. It touches no other
  file, never touches `apps/`, and never commits.
- **Finishing.** `status: verified` only goes on items that were actually
  source-checked. The agent runs
  `python3 scripts/validate_content.py <its files>` and then
  `python3 scripts/build_content.py --check <its files>` until both pass.
  The second command converts every question into the app's JSON card
  shape (`specs/1-mvp/001-daily-loop/contracts/content-bundle.md`). The
  card count it prints must equal the lesson's question count. It does not
  do the cold re-key itself.
- **JSON-safe markdown.** The converter maps only paragraphs, `- ` bullet
  lists and fenced code blocks, and it fails on anything else. So: no
  tables, headings, blockquotes, numbered lists or HTML inside a question.
  No code fence inside a list item or an option. Every backtick is paired.
  Each option and each Tradeoffs line is a single `- X) ` item with no
  fence in it. Continuation lines of a bullet are indented two spaces. A
  typed answer puts the exact token in backticks on the first line, with
  variants as ``(accepted: `a`, `b`)``.
- **Report.** Under 250 words per lesson batch: files, format mix, key
  spread, sources, reproductions with their environment, and items a second
  reader might key differently.

## Your loop per finished batch

1. Run `python3 scripts/validate_content.py` and
   `python3 scripts/build_content.py --check` on the batch's files. The card
   count must equal the batch's question count. Check that the TRACKS rows
   changed.
2. Run the cold re-key. For each lesson, run
   `python3 scripts/rekey_strip.py <lesson> /tmp/ss-rekey/<lesson-id>.md`;
   it exits 1 if anything leaks. Then launch a fresh reader agent that reads
   only that stripped file and is told not to open the repo. It answers one
   line per item as `id | answer | confidence | why if not high`.
3. Compare the reader's answers against
   `python3 scripts/rekey_strip.py --keys <lesson>`.
4. Send every mismatch, medium or low confidence line, and give-away stem
   back to the authoring agent with SendMessage. A mismatch means the
   constraints are underspecified: rewrite the item, don't argue for the
   key.
5. Re-validate. A lesson is done only when the keys match, no give-aways
   remain, and the validator passes.

## Finish

- Run `python3 scripts/validate_content.py` on the whole bank. Expect 413
  lessons, all passing. Every scenario row in TRACKS.md should be
  `verified`, or `drafted` with the reason stated.
- Run `python3 scripts/build_content.py --check content/backend-engineering/*.md content/frontend-engineering/*.md content/sre/*.md`.
  Every question must convert.
- Run `python3 scripts/export_questions.py` to regenerate `exports/`. It
  must succeed, with one question row per authored question.
- Run `python3 scripts/build_content.py` once, to confirm the launch bundle
  still builds without the held tracks, then
  `git checkout -- apps/mobile/assets/content.json` if only the version
  stamp changed.
- Report per track: lessons, questions, re-key mismatches found and fixed,
  and open items.
- Don't commit unless the user asks, and before any commit, check
  `git status` for files this work did not touch.
