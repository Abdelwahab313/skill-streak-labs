# Brief: author the remaining scenario-track lessons

You are the orchestrator. You author the 57 `planned` lessons of the
`backend-engineering`, `frontend-engineering` and `sre` tracks through
parallel subagents. The bank is Postgres and every write goes through
`.venv/bin/python scripts/bank.py`; nobody edits a lesson file. You verify
every result yourself; a subagent saying "put accepted it" doesn't count
until you have run `changeset show <id> --diff` and `lesson-status`.

## Read first

1. `CLAUDE.md` and `CONTEXT.md`: governance and glossary (Home lesson,
   Cross-listing).
2. `content/SCHEMA.md`: the question document (YAML keys, `body`, `choices`,
   `answer`, `reveal`), the format enum, "Tradeoffs (scenario tracks)", the
   `also` field and the BR-format addendum (`reveal.probe`). The JSON Schema
   per format is in `content/schema/`.
3. `content/AUTHORING.md`: quality rules, key hygiene, stems and voice, the
   bar-raiser rubric, "Scenario tracks" (form, quotas, verification),
   version pins, and the `bank.py` workflow (change sets, `put`, `lesson`,
   `blind`).
4. `docs/adr/0003-mvp-ships-all-tracks.md` (these tracks are held out of the
   launch bundle), `docs/adr/0005-scenario-tracks-verdict-reveal.md` and
   `docs/adr/0010-question-bank-in-production-postgres.md`.
5. The three approved pilots, which set the quality bar. Read them from the
   bank: `bank.py list --lesson <id>` for the question ids, then
   `bank.py get <qid> --yaml` for each:
   - `backend-engineering-L3-01-idempotent-retries`
   - `frontend-engineering-L3-01-optimistic-ui-rollback`
   - `sre-L3-01-error-budget-burn`

## Change sets

Each subagent opens its own change set first thing (nothing serialises
concurrent writes to one change set file, so agents never share one):

```
.venv/bin/python scripts/bank.py changeset new --slug <agent-name> --reason "<batch>: author the planned lessons"
```

It prints the id (`cs-<yyyymmdd>-<hhmm>-<agent-name>`) and creates
`content/changes/<id>.yaml`; the agent passes that id as `--cs` on every
`put`, `lesson` and `changeset show`. Those nine files are the only thing
this work commits; the owner publishes them with `bank.py publish <id>`.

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

Take lesson ids from `bank.py lesson-status --track <slug>` and the rest of
each `planned` row (domain, title, `version_pin`) from `content.lesson` in
the draft, read with the reader login (`DRAFT_READ_URL`, see AUTHORING.md);
never invent them. Agents that hit the turn limit can be resumed with
SendMessage.

## What each subagent prompt must carry

Subagents start with no context. Paste the rules in; don't just point at
this file.

- **Files and reading.** It reads the files under "Read first" in full,
  including all three pilots, then writes one YAML file per lesson under
  `/tmp/ss-<agent-name>/<lesson-id>.yaml` holding a list of question
  documents (SCHEMA.md), and loads it with
  `bank.py put --cs <id> <file>`. Lessons are schema 1 with 12 questions
  (BR: 10). A `planned` lesson takes `draft` questions one at a time, so the
  agent puts them as `status: draft`; when the lesson is complete it writes
  the lesson row (id, track, domain, level, title, status, target_q,
  schema_version, version_pin) with `status: drafted` and loads it with
  `bank.py lesson --cs <id> <lesson.yaml>`, which runs the quotas. Only then
  may it re-put source-checked items as `status: verified` and flip the row
  to `verified`. `version_pin` names what the code actually ran on.
- **Stems.** Every stem is a job moment on a running system. It gives hard
  constraints (team size, deadline, SLO, traffic, existing stack), uses
  concrete values, and runs at most two sentences plus a constraints line.
  Scenarios are openly hypothetical. Never name a real incident without its
  postmortem URL.
- **Tradeoffs.** `mcq`/`what-breaks` items carry `reveal.tradeoffs` (a map
  A..D of `{verdict, text}`) instead of `reveal.why_not`. The verdicts are `fits — accept: <cost>.` (the key, and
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
- **BR.** Every item carries `reveal.probe`, which `reveal.why` must answer.
  Prefer "you chose X; which argument defends it against Y" and "which
  constraint flips this" framings. At most 2 plain `mcq`.
- **Key hygiene.** No letter is the key in more than 50% of items; aim for
  an even A–D spread. The key is strictly the longest option in at most 40%
  of items. Keep all options within ±30% of each other's length.
- **Sources.** Every `source` is a primary page opened in this session:
  RFCs and IETF drafts, postgresql.org/docs/17, redis.io, vendor API docs,
  react.dev, tanstack.com, MDN, web.dev, the WAI-ARIA APG, sre.google and
  prometheus.io. No blogs. `last_verified` is the authoring date, quoted.
- **Quotes.** WebFetch returns summaries, so check every quoted string
  against the raw page (curl) before quoting it.
- **Mechanisms.** Every `breaks at` and `wins when` rests on a mechanism
  that is sourced or reproduced. Reproduce a failure point cheaply (about
  50 lines or fewer) in Docker (`postgres:17`, `redis:8`, `prom/prometheus`)
  or in a Node scratch project, and paste the real output into
  `reveal.verified_output` (a `|` block) with a plain line naming the
  environment. Never hand-write output.
- **Numbers.** Compute every number with python, two independent ways.
- **Versions.** Frontend library versions come from `npm view` on the
  authoring date and are never recalled.
- **No duplicates.** Read the neighbouring existing lessons first:
  system-design (for example `system-design-L3-06-idempotency-retries`),
  data-intensive, postgres, nestjs, go, kubernetes, linux and aws-cloud.
  Don't restate a fact they already test; cross-list it with
  `also: [<existing lesson id>]` instead, using only ids that
  `bank.py lesson-status` prints. A single-tool fact belongs to the tool's
  track.
- **Parallel safety.** Scratch dirs go under `/tmp/ss-<agent-name>/` and
  Docker containers are named `ss-<agent-name>-*`; the agent removes both
  when it's done. It writes to the bank only through `put` and `lesson`
  with its own `--cs`, and only for its own lessons. It touches no file in
  the repo but `content/changes/<its id>.yaml` (and only through `bank.py`),
  never touches `apps/`, and never commits.
- **Finishing.** `status: verified` only goes on items that were actually
  source-checked. `put` validates each question against its format's JSON
  Schema and every rule, and the lesson's quotas as the lesson would be
  after the put; on failure it changes nothing and names the rule, so the
  agent fixes the YAML and re-puts until it is accepted. It then runs
  `bank.py lesson-status --track <slug> --draft`: its lessons show
  `drafted` (or `verified`) with `live` equal to the question count. It
  does not do the cold re-key itself.
- **The document is YAML, not markdown.** Prose values are plain strings
  with backtick code spans; a plain string is one paragraph, and anything
  richer (bullets, several paragraphs) is the block list SCHEMA.md shows.
  Code goes in a `|` block under `body.code`, never inline in an option. Every backtick is paired. Options are the map
  `choices.options` with keys A..D, each a single string; tradeoffs are
  the map `reveal.tradeoffs` with the same keys. Quote `accepted` values,
  `min_version` and `last_verified` so YAML keeps them as strings. A typed
  answer puts the exact token in `answer.accepted` (first entry canonical,
  variants after it).
- **Report.** Under 250 words per lesson batch: files, format mix, key
  spread, sources, reproductions with their environment, and items a second
  reader might key differently.

## Your loop per finished batch

1. Run `bank.py changeset show <id> --diff` on the agent's change set and
   read every entry. Run `bank.py lesson-status --track <slug> --draft`:
   each of the batch's lessons is `drafted` or `verified` with `live` equal
   to its question count.
2. Run the cold re-key. For each lesson, run
   `bank.py blind <lesson-id> /tmp/ss-rekey/<lesson-id>.yaml --draft`; it
   exits 1 if anything leaks (order-steps relabelling goes to
   `<out>.steps`). Then launch a fresh reader agent that reads only that
   blinded file and is told not to open the repo or the database. It
   answers one line per item as `id | answer | confidence | why if not
   high`.
3. Compare the reader's answers against
   `bank.py blind --keys <lesson-id> --draft` (map order-steps letters back
   through the `.steps` file).
4. Send every mismatch, medium or low confidence line, and give-away stem
   back to the authoring agent with SendMessage. A mismatch means the
   constraints are underspecified: rewrite the item and re-put it, don't
   argue for the key.
5. Re-check. A lesson is done only when the keys match, no give-aways
   remain, and `changeset show --diff` shows the fixes.

## Finish

- Run `bank.py lesson-status --draft` for the whole bank. Every
  scenario-track lesson should be `verified`, or `drafted` with the reason
  stated; no lesson of the three tracks is still `planned`.
- Run `bank.py changeset show <id> --diff` for each of the nine change sets
  and read them end to end; that is the review the owner will publish
  from.
- Do not build `apps/mobile/assets/content.json`; `bank.py publish` writes
  it, and these tracks are held out of it anyway.
- Report per track: lessons, questions, re-key mismatches found and fixed,
  open items, and the change set ids.
- Don't commit unless the user asks. A commit contains only the
  `content/changes/<id>.yaml` files; before it, check `git status` for
  files this work did not touch.
