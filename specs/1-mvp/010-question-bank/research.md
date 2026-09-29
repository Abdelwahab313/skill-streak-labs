# Research: Question bank in Postgres (010)

Input to [plan.md](./plan.md). Runs on 2026-09-29, Python 3.13.11 (asdf), at
commit `b3edd13`, corpus `exports/questions.json` (5,238 rows) and
`exports/lessons.json` (419 rows). **V** = verified (file:line or command),
**A** = assumed. `VC` = `scripts/validate_content.py`, `BC` =
`scripts/build_content.py`. Scratch scripts lived in `/tmp/ss-010-*` and are
gone after reboot; the results are recorded here.

## 1. Validator rules by scope

### Per question (runs in `put` on one doc)

| Rule | Where | |
| --- | --- | --- |
| Required meta: id, format, difficulty, tags, source, last-verified, status | VC:46, 199–201 | V |
| Format is one of the 22 | VC:16–39, 202–204 | V |
| Stem, Answer, Why, plus the format's required sections | VC:15–39, 206–210 | V |
| Scenario skills: mcq and what-breaks carry Tradeoffs instead of Why not | VC:48, 205–208 | V |
| Tradeoffs: A–D each `fits` / `wins when` / `breaks at`; `fits` only on the key and names `accept:`; ≥1 `wins when` (≥2 at L3, L4, BR) | VC:49, 211–222 | V (needs lesson level) |
| case-file has ≥3 steps | VC:226–227 | V |
| same-or-not answer starts `same` or `different` | VC:228–229 | V |
| Options and Comments: exactly A–D, key letter readable | VC:231–246 | V |
| Schema 2: title, intent non-empty ⊆ {learn, refresh, polish}, Handle present (warn >12 words), code item needs Verified-output except listed formats | VC:248–259 | V (needs lesson schema) |
| Option length spread ±30% (schema 2, warning) | VC:243–244 | V |
| Launch rendition: only on non-launch formats, in a launch format, with that format's sections, 4 options and a key | VC:131–145 | V |
| Bundle-side: 4 options with key in A–D; typed answers non-empty; order key is a permutation of the steps; one Tradeoffs item per letter; inline backticks balanced | BC:242–247, 187–190, 199–201, 64–65, 105–106 | V |

### Per lesson (quotas; `put` checks the lesson as it would be, publish re-checks)

| Rule | Where | |
| --- | --- | --- |
| Live count band 8–15 (schema 1), 16–24 (schema 2) | VC:191–193 | V |
| Key-letter share ≤50% (s1) / ≤40% (s2); key strictly longest ≤40% / ≤35% | VC:163–174, 263 | V |
| Same key balance over the bundle view (native plus Launch renditions) | VC:265–282 | V |
| `variant-of` points at a live id in the same lesson (schema 2) | VC:260–261 | V |
| Scenario skills: option items ≤2/3, ≥2 evidence items, ≥1 order-steps | VC:284–293 | V |
| Schema-2 level quotas (max mcq, hands-on, traps, tool output, review-diff, case-file, variant families, distinct formats), ≥4 items per intent | VC:52–60, 295–317 | V |
| `question-count` equals live questions | VC:189–190 | V; the count becomes derived, so this rule disappears |

### Per track and bank

| Rule | Where | |
| --- | --- | --- |
| `also` targets an existing lesson | VC:50, 223–225 | V; becomes an FK on `cross_listing` |
| Card ids unique | BC:239–241 | V: only among bundle cards; **no bank-wide question id check exists today**. The primary key closes it |
| Card count equals a second raw count | BC:222–238 | V; becomes bank count vs bundle count |
| Held tracks | BC:258–263 | V: hardcoded set; becomes `track.held` |
| Lesson status in TRACKS.md vs the file | none | V: no rule; frontend-engineering-L1-01 mismatch went uncaught |

### Markdown syntax only (drops at cutover)

`parse_frontmatter`, `parse_yaml_block`, heading split, fence-aware
`split_sections` (VC:63–113), `option_lines` (VC:148–152), `spans`, `blocks`,
`items` (BC:27–123), `expected_count` (BC:222–232), `LESSON_FILE` (BC:21). V.
Rules that read option text (lengths, verdict prefixes, `accept:`) are
re-expressed on the doc's strings.

## 2. Content per format

Counted over `exports/questions.json` (V). All 5,238 rows are `verified`.

| Format | n | body | choices | answer | grading | launch |
| --- | ---: | --- | --- | --- | --- | --- |
| mcq | 1715 | – | options | key | key | – |
| what-breaks | 905 | scenario | options | key | key | – |
| predict-output | 703 | code | options 281 | key 281 | key 281 / self 422 | – |
| debug-snippet | 468 | code | options | key | key | – |
| fill-blank | 389 | code | – | accepted | typed | – |
| order-steps | 301 | – | steps | sequence | sequence | – |
| cloze-config | 234 | config | – | accepted | typed | – |
| command-recall | 145 | – | – | – | self | – |
| predict-run | 86 | code | options 11 | accepted 74 / key 11 | typed / key / self | predict-output 76 |
| read-the-output | 72 | output, code 4 | options | key | key | debug-snippet 62 |
| review-diff | 38 | diff | comments | line, key | diff-line | debug-snippet 37 |
| min-edit | 33 | code, expected | – | – | self | fill-blank 25, debug-snippet 4, cloze-config 1 |
| trace-state | 29 | code, frames (table) | – | accepted | typed | predict-output 26 |
| tap-line | 28 | code, bug | – | line | line | debug-snippet 27 |
| case-file | 23 | scenario + steps (3: 19, 4: 4) | – | per step | per-step | debug-snippet 15, what-breaks 5, mcq 1, command-recall 1 |
| parsons | 21 | lines, decoys | – | – | lines-in-order | order-steps 17, debug-snippet 1 |
| make-it-break | 15 | code, goal | – | – | self | debug-snippet 10, mcq 3 |
| critique | 14 | code 1 | explanations | key | key | mcq 12 |
| version-shift | 10 | code 5, scenario 4 | options | key | key | what-breaks 3, mcq 2 |
| same-or-not | 4 | code_a, code_b | – | same, line 2 | same-or-not | predict-output 1 |
| compiler-says | 3 | code, output | options | key | key | – |
| scheduler | 2 | goroutines, goal | – | – | self | – |

- 329 rows carry a Launch rendition; 286 of them have their own reveal
  (why_not 285, a Why override 17). V.
- Reveal keys: why, why_not (4,200-odd rows), tradeoffs (399), handle, probe,
  deeper, verified_output. V.

### What a doc must keep (losses found in the 2026-09-29 example converter)

Measured by running the example converter over every row (V):

- **Tradeoffs** (399 rows) are `{key, verdict, text}` items, not blocks.
- **Answer text** is the reveal the app shows for typed, self, per-step,
  lines-in-order, same-or-not, line and diff-line grading (BC:192–193). For
  key grading the raw answer is exactly the letter on every row (0 with extra
  text), so it is derivable.
- **Case-file steps** (23 rows): `n`, title, format, stem, options, answer,
  why and the other per-step sections.
- **Why not** is keyed by line, not letter, on 29 rows (28 tap-line, 1
  predict-output), and 68 items don't start with `X) `. It stays ordered
  blocks.
- **Verified output** has several paragraphs on 135 rows, prose before a later
  code block on 64, and a code `lang` on 416. It stays ordered blocks.
- **Stems**: 567 are not one paragraph (code or lists), so a stem is always
  blocks.
- **Code `lang`**: 2,571 code blocks carry one.

### Inline markup

Over every inline span in the bank (V, 2026-09-29): 71,625 text spans and
30,431 code spans, no other kinds, no two adjacent spans of the same kind, no
empty span, 0 text spans containing a backtick, **34 code spans containing a
backtick**. Prose can therefore be one string with code spans in backticks,
provided a code span containing backticks uses a longer delimiter (the
CommonMark code-span rule). Bold and italic were already flattened by `spans`
(BC:66–67; 11 bold spans in lesson markdown, 0 links), so row equality with the
export is unaffected.

Block kinds in the bank: `p` 38,789, `code` 3,839, `ul` 3,488, `table` 29. V.

## 3. Postgres

On `postgres:17-alpine` ("PostgreSQL 17.11 on aarch64-unknown-linux-musl"),
the image 003 uses (003 quickstart.md l.13, `api/main_test.go` l.27). V.

- **Schema load**: the DDL in plan.md applied after `00001_init.sql` with
  `psql -v ON_ERROR_STOP=1` (Up section only); loading the committed exports
  printed `loaded 419 lessons, 5238 questions in 0.75s`; `content.question`
  with indexes is 11 MB. Every constraint held: question id = lesson id +
  `-qNN`, lesson id prefixed by its track, 0 dangling `variant_of`, all 85
  `also` cross-listings resolve. V.
- **Not verified**: running the file through goose. The `DO` block is wrapped
  in `-- +goose StatementBegin/End` because goose splits on semicolons (A).
- **Value sets** (V against the exports and VC): 22 formats; question status
  `draft | verified | retired` (SCHEMA.md l.129); lesson status
  `planned | drafted | verified`, plus `retired`; levels `L1 L2 L3 L4 BR`;
  intent ⊆ `learn refresh polish`. SCHEMA.md l.101 also lists `published`,
  which no lesson uses (419/419 `verified`).
- **jsonb fidelity**: every `doc` read back equals the input (0 of 5,238
  differ), including 315 rows with tabs or backslashes. `jsonb` drops key order
  and duplicate keys; the hash is over sorted keys, so neither matters. V.
- **Roles**, connecting over TCP as each login (V):

  | Action | reader login | writer login |
  | --- | --- | --- |
  | `select count(*) from content.question` | 5238 | 5238 |
  | `update content.question …` | `ERROR: permission denied for table question` | `UPDATE 1` (rolled back) |
  | `delete from content.question` | permission denied | permission denied |
  | `select … from public.review` | permission denied | not tested |

- **anon / authenticated**: after `CREATE ROLE anon` plus `GRANT USAGE` and
  `GRANT SELECT`, the migration's revoke block left
  `has_schema_privilege = f` and `has_table_privilege = f`. V.
- **Publish lock**: with one session holding
  `pg_advisory_xact_lock(hashtext('content.publish'))`, a second with
  `lock_timeout = '1s'` failed `ERROR: canceling statement due to lock
  timeout`. V.
- **Hash**: SHA-256 over sorted-key JSON of the column fields plus `doc`,
  recomputed from `jsonb`, matches the stored value for 5,238 of 5,238. V.
- **Copy cost**: a custom-format dump of `content` is 3,022,443 bytes; dump
  plus restore 0.81 s. Loading from JSON 0.75 s. Across the network to
  Supabase: seconds (A). The host has no `pg_dump` or `psql` (V:
  `which pg_dump psql`), so refresh copies rows with psycopg2 `COPY`, not
  `pg_dump`.

### Supabase (docs only until 003 T001)

- A new schema is unreachable through the Data API until exposed and granted:
  "This schema is not reachable through the Supabase Data API until you expose
  it and grant permissions" (supabase.com/docs/guides/database/tables, ctx7
  `/websites/supabase_guides`, 2026-09-29). V from docs.
- Custom login roles are supported (`create role … with login password …`,
  supabase.com/docs/guides/database/postgres/roles). Through the shared pooler
  the username is `[ROLE].[PROJECT-REF]`
  (supabase.com/docs/guides/troubleshooting/tenant-or-user-not-found). V from
  docs.
- After backup and restore into a new project, login roles need passwords set
  again (supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore).
  Relevant for the move to production at beta. V from docs.
- A: Supabase's default privileges on a new schema (the revoke block makes it
  moot); `IN ROLE` membership for a custom login (standard Postgres).

## 4. YAML

Python 3.13.11, scratch venv with PyYAML 6.0.3 (libyaml) and ruamel.yaml
0.19.1, both latest on PyPI on 2026-09-29 (`pip index versions`). V.

| Check | PyYAML 6.0.3 | ruamel.yaml 0.19.1 |
| --- | --- | --- |
| JSON → YAML → JSON, 5,238 rows | 0 failures | 0 failures |
| Multi-line strings as `\|` (3,228 in the corpus) | 2,906; 322 double-quoted | 3,228 |
| Code with tabs (230 blocks, 192 go) | escaped `\t` | literal |
| Lines with trailing spaces (92 blocks) | double-quoted | literal, preserved |
| Same input dumped twice, and after reload | not measured | byte-identical, 0 of 5,238 differ |
| Plain `no`, `yes`, `on` | YAML 1.1 booleans | YAML 1.2 strings |

- PyYAML's emitter refuses block style for any string with a tab or a trailing
  space, so most go code would become one escaped line. V.
- ruamel writes `a: no` plain; PyYAML reads it back as `False`. Change set
  files are read with ruamel only. V.

Edge cases, each dumped as `{"v": s}` and loaded back (V):

| Input | ruamel style | Round trip |
| --- | --- | --- |
| Trailing spaces, tabs, leading space on line 1 | literal | OK |
| No final newline, one, two, only `\n` | `\|-`, `\|`, `\|+` | OK |
| Unicode, backslashes, `- ` / `#` / `\|` at line start | literal | OK |
| Single-line `- item`, `# x`, `: x`, `\| x`, `1.20`, `0o7`, `null`, `~`, `""` | single-quoted | OK |
| CRLF | literal | **fails**: loads as `\n` |
| U+2028, U+2029, U+0085, ESC | literal | **fails**: output does not parse |
| BOM U+FEFF | literal | OK |

The bank contains none of `\r`, other C0 controls, DEL, U+0085, U+2028,
U+2029 or U+FEFF (count over the export, V), so `put` rejects them.

Hand-written YAML types (V, ruamel safe load): `accepted: [48]` loads an int,
`1.20` a float `1.2`, `2026-09-29` a date, `no` the string `no`. The schema
requires strings and rejects, naming the field path.

Dumper settings: unlimited width, `allow_unicode`, `indent(mapping=2,
sequence=4, offset=2)`, keys in a fixed order. Output is byte-stable for
inputs in that order (V); `bank.py` enforces the order itself.

**Review gap**: a change set entry carries the whole question, so git shows a
new file as all lines added and hides a one-line edit. Review uses
`bank.py changeset show --diff`. V (the example change set).

## 5. Python environment

- Python 3.13.11 via asdf shim (V). `.tool-versions` pins only Node (V).
- Installed globally: psycopg2 2.9.11, jsonschema 4.25.1 (V). Not installed:
  ruamel.yaml, pytest (V: `ModuleNotFoundError`). psycopg 3 is installed but
  fails with `no pq wrapper available` (V).
- No Python tests or requirements files exist in the repo (V: no
  `requirements*.txt`; `scripts/` holds 5 standalone scripts). The only test
  that runs Python is `packages/core/test/exports.test.ts` (spawns
  `export_questions.py --check`). V.
