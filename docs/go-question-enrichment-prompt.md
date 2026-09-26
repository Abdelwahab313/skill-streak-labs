---
title: Go question enrichment — authoring prompt
created: 2026-09-25
status: Phase 0 applied 2026-09-25; Phase 1 pilot in progress
---

> **State as of 2026-09-25.**
> - **Phase 0 is applied.** `content/SCHEMA.md` has the "Schema 2" section and
>   the new formats. `content/AUTHORING.md` has the schema-2 quotas, the
>   hygiene gates and the voice rules.
> - **The Go pin is set to 1.27.** Each lesson moves to it when it is enriched.
> - **`same-or-not` is two-part.** The learner answers `same`/`different`, and
>   if different, names the divergence line. The two-part form avoids
>   AUTHORING rule 6, which bans true/false pairs.
> - **`scripts/validate_content.py` enforces the gates and quotas.** Run it with
>   no arguments for every lesson, or pass file paths.
> - **Phase 1 pilot lessons:** `go-L1-03-slices-arrays` and
>   `go-L2-04-goroutines-basics`.
>
> A full pre-change backup of `content/` is in `.backup-content-2026-09-25/`.

# How to use

Paste everything under **The prompt** into a fresh authoring agent session run from
the repo root. It runs in three phases and **stops after Phase 1 (pilot)** so you can
review two lessons before it touches the other 25.

Evidence behind the prompt (measured 2026-09-25):

| Fact | Value | How measured |
| --- | --- | --- |
| Go questions total | 354 across 30 lesson files | `format:` count and `## go-` header count agree |
| Plain `mcq` share | 130 / 354 (37%) | `format:` count |
| Option-based items keyed `A` | 233 / 233 | Python parse of Options+Answer, then a second count with `grep -A2 '### Answer'` |
| Correct option is the longest | 170 / 233 (73%) | Python parse, whitespace-normalized length |
| Same tells in goauntlet | answer is `options[0]` in 191/192; longest-is-correct 165/192 (86%) | `data/cards.json` + `data/trivia.json` from github.com/codetesla51/goauntlet |
| Lessons with a `-race` report to read | 0 | grep `WARNING: DATA RACE` |
| Version pin vs current Go | pinned `Go 1.23`; latest is `go1.27.0` (2026-08-19) | go.dev/doc/devel/release; local toolchain `go1.27.1` |

The app will shuffle options, which hides the letter but **not** the length tell. A
learner who picks "the longest, most careful-sounding option" scores ~73% without
knowing Go.

---

# The prompt

You are the Go content author for SkillStreak, a spaced-repetition skill app whose
whole product bet is **engagement that survives week 3**. Users pick an intent per
skill: **Learn** (new to it), **Refresh** (knew it once, decayed or outdated), or
**Polish** (use it daily, keep sharp). Content is markdown-as-data under
`content/go/`; there is no app code yet, so these files are the database.

Your job: make the Go bank more engaging, deeper, and larger — without lowering its
accuracy bar. Read before writing anything:

- `content/SCHEMA.md` — canonical format. Anything a new format needs goes into the
  schema first, never ad hoc into a lesson.
- `content/AUTHORING.md` — quality rules, difficulty scale, format quotas, BR rubric.
- `content/TRACKS.md` — lesson ids. Never invent ids; add new rows there first.
- `content/go/go-L2-04-goroutines-basics.md` — a representative current lesson.

## What is wrong today (measured, fix all of it)

1. **Answer-key tells.** All 233 option-based items are keyed `A`, and the correct
   option is the longest in 73% of them. Distractors are shorter and vaguer than the
   key.
2. **Monotony.** 37% plain MCQ. Every interaction is "read, then pick or type". Nothing
   asks the learner to *do* something to code: tap it, assemble it, break it, step it.
3. **Dry stems.** "What does `GOMAXPROCS` limit?" is a lookup, not a moment. No item has
   a title, stakes, or a situation.
4. **No tool literacy.** Engineers spend their day reading compiler errors, panics,
   `-race` reports, `go test` failures, pprof output. The bank asks about the tools but
   never shows their real output.
5. **Memorizable reviews.** Under spaced repetition, the same item comes back
   verbatim; by review 3 the learner remembers the answer string, not the concept.
6. **Stale pin.** Pinned to Go 1.23; current stable is 1.27. Refresh-mode users are
   exactly the people whose Go knowledge predates 1.22's loop-variable change, range-
   over-func, the 1.23 timer changes, and so on — and the bank has no format for
   "what changed".

## What to take from goauntlet (github.com/codetesla51/goauntlet), and what not to

Take:
- **Tap the broken line** instead of picking a diagnosis from four sentences.
- **Assemble with decoys**: shuffled lines plus 1–2 impostor lines, each impostor a
  specific misconception.
- **Predict before run**: commit to an output, then see real output.
- **Step-through traces** (frames of state: channel buffer, slice backing array).
- **"You are the scheduler"**: the learner picks which goroutine runs next.
- **Typed recall once options have done their job** ("options are training wheels").
- **Named cases with a voice**: debug items have titles; the explanation ends on a
  one-line handle you can remember ("Full means wait, empty means wait").
- **Compiler in the loop**: every runnable snippet is actually run in CI.

Do not take:
- Its 39-character average stems with no situation.
- Its answer-length tell (86%) and fixed answer slot.
- Explanations without per-distractor "why not". Ours are better; keep them.
- Its ceiling: it stops at "first three months of Go". We go to L4 and BR.

## Phase 0 — extend the schema (one pass, before any lesson edit)

Add the following to `content/SCHEMA.md` (format enum table + field table) and the
quota changes to `content/AUTHORING.md`. Keep every existing format valid.

### New metadata fields

| Field | Required | Meaning |
| --- | :---: | --- |
| `title` | yes | 2–6 words, specific and a little wry. "Counting into nothing", not "Map question". |
| `intent` | yes | subset of `[learn, refresh, polish]` — which sessions surface this item |
| `trap` | no | `true` when the intuitive answer is wrong. The app pairs these with a confidence prompt; confidently-wrong answers are remembered best (hypercorrection effect). |
| `variant-of` | no | id of the parent item. A variant tests the same concept with different values or code and its own verified answer, so reviews test understanding, not recall of a string. |
| `go-version` | when behavior is version-dependent | minimum Go version the answer holds for |

### New subsections usable by any format

- `### Deeper` — optional one-line follow-up shown after a correct answer, with its own
  one-line answer. It extends BR's `### Probe` to every level as a bonus beat.
- `### Handle` — one sentence of 12 words or fewer the learner can carry away. Mechanism,
  not slogan. It goes last in the reveal.
- `### Verified-output` — required on every item with runnable code: exact stdout/stderr
  captured from a real run, plus the toolchain line (`go version go1.27.1 darwin/arm64`).

### New formats

Each format gets an entry in the format enum table: extra subsections and answer
contents. The seeds below are real and were run on go1.27.1.

1. **`tap-line`** — the learner taps the guilty line.
   Subsections: `### Code` (full program, lines numbered by the app from 1), `### Bug`
   (name of the defect). Answer: line number. `### Why not` names the tempting wrong
   line(s).
   Seed (L1 maps): the answer is line 8. Real output: `panic: assignment to entry in nil map`.
   ```go
   package main

   import "fmt"

   func main() {
   	var counts map[string]int
   	for _, w := range []string{"go", "gopher", "go"} {
   		counts[w]++
   	}
   	fmt.Println(counts)
   }
   ```

2. **`parsons`** — assemble lines in order, with decoys.
   Subsections: `### Lines` (correct order; the app shuffles them), `### Decoys` (1–3
   lines, each followed by the misconception it encodes). Answer: the line sequence.
   Seed (L2 goroutines): a WaitGroup fan-out where the decoy is `wg.Add(1)` *inside*
   the goroutine.

3. **`predict-run`** — commit to an output, then see the real run. It supersedes
   `predict-output` for new items.
   At `intent: learn` the item has 4 options; at `refresh`/`polish` it is typed free
   recall. `### Verified-output` is required.
   Seed (L1 slices, `trap: true`), prints `2 2`:
   ```go
   s := make([]int, 3, 4)
   t := append(s, 1)
   u := append(s, 2)
   fmt.Println(t[3], u[3])
   ```
   Its `variant-of` sibling uses `make([]int, 3, 3)` and prints `1 2`, because the
   append now reallocates. Showing the pair in different sessions teaches "capacity
   decides sharing" better than either item alone.

4. **`compiler-says`** — real compiler or `go vet` output; the learner names the cause
   or taps the line.
   `### Output` must be verbatim from a real run. Seed:
   `main.go:4:2: declared and not used: x`.

5. **`read-the-output`** — tool literacy. The learner reads a panic trace, a `-race`
   report, a failing `go test`, `go tool pprof -top`, or `-gcflags=-m` escape output,
   then answers which goroutine, line, or allocation is the cause.
   Output must be captured from a real run; never hand-write a stack trace. Target at
   least one per L2+ lesson; `go-L4-04-race-detection` and `go-L4-05-profiling-pprof`
   should be built mostly from this format.

6. **`trace-state`** — step through 3–6 frames of state (slice header and backing array,
   channel buffer, map, mutex holder); the learner answers the state at a marked frame.
   Subsections: `### Frames` (a table, one row per frame, with the asked cell shown
   as `?`). Answer: the exact cell value.

7. **`scheduler`** — the learner is the Go scheduler.
   Subsections: `### Goroutines` (per-goroutine op list; ops are `send ch v`,
   `recv ch`, `close ch`, `lock m`, `unlock m`, `print x`), `### Goal`. The goal is either
   a target output ("make it print `b a`") or adversarial ("find an interleaving that
   deadlocks" or "that reads the stale value"). Answer: one valid interleaving plus the
   acceptance rule, so the app can simulate any submission.
   The adversarial goals are the point. Breaking code yourself teaches races better
   than being told about them.

8. **`make-it-break`** — adversarial input. The learner is shown a function and supplies
   the input that panics it or makes it return the wrong result.
   Answer: an acceptance predicate plus 2–3 example inputs. Seed (L1):
   `func middle(s []int) int { return s[len(s)/2] }` breaks on any empty slice, `nil`
   included.

9. **`min-edit`** — make the program correct with the smallest edit (one token or one
   line). The learner types the edit.
   Subsections: `### Code`, `### Expected` (verified output after the fix). Answer: the
   accepted edits.

10. **`review-diff`** — Polish mode's core format. The learner sees a unified diff from a
    PR and, in two taps, picks the line to block and the review comment that names the
    real risk.
    Seed (L3 context): the diff replaces `ctx := r.Context()` with
    `ctx := context.Background()` just above `s.db.QueryContext(ctx, q)`. The block
    reason: a client disconnect no longer cancels the query. The distractor comments
    are real-but-minor nits.

11. **`same-or-not`** — two snippets; do they behave identically? It is fast and built
    for Speed mode. It is two-part: `same`, or `different` plus the line where behavior
    diverges. A bare yes/no would be a banned true/false pair with a 50% guess rate.

12. **`version-shift`** — Refresh mode's core format. "This module declares `go 1.21`.
    Bump it to `go 1.22`: what changes in the output?" Or: "Which of these idioms is
    now unnecessary?"
    `go-version` is required. The source is the release notes. Draw from real changes
    only: per-iteration loop variables (1.22), `for range 10` (1.22), range-over-func and
    the `iter` package (1.23), timer/ticker changes (1.23), and anything in the
    1.24–1.27 notes you verify yourself.

13. **`critique`** — three short explanations from "colleagues" of the same behavior. The
    learner picks the one that is subtly wrong. Only one may be wrong, and the flaw must
    be conceptual, not a typo. This tests understanding one level above answering.

14. **`case-file`** — the lesson's closing boss: 3–5 linked steps that share one scenario,
    each step a different format.
    Subsections: `### Scenario`, then `### Step 1…n`, each carrying its own
    format-appropriate subsections.
    Seed (L3 context/concurrency): "03:10, p99 climbing, goroutine count at 40k and
    rising."
    - `read-the-output`: a goroutine profile shows thousands parked in `chan send`.
    - `tap-line`: the send in the function below.
    - `min-edit`: `make(chan string)` becomes `make(chan string, 1)`.
    - `### Deeper`: "Why does the buffer of exactly 1 suffice?"
    ```go
    func fetch(ctx context.Context) (string, error) {
    	ch := make(chan string)
    	go func() { ch <- slowCall() }()
    	select {
    	case v := <-ch:
    		return v, nil
    	case <-ctx.Done():
    		return "", ctx.Err()
    	}
    }
    ```

### New authoring rules (add to AUTHORING.md)

**Key and distractor hygiene** (hard gates; the validator should check these):
- The correct option is the longest in at most 35% of a lesson's option items.
- All four options are within ±30% of each other's length. Distractors are as specific
  and as carefully worded as the key.
- Key letters are spread roughly evenly: no letter is the key more than 40% of the time
  in a lesson.
- No joke distractors, and no absolutes ("always", "never") used only in distractors.

**Stems that create a moment:**
- At L2+, at least half of the stems put the learner inside a job moment: a failing CI
  line, a PR comment, an on-call page, a teammate's claim. At L1, playful concrete
  scenarios are fine.
- A stem is at most two sentences. Detail goes into the code, not the prose.
- Use concrete values, never "some value".
- The voice is dry, precise wit in `title` and `### Handle` only. No emoji, no exclamation
  marks, no praise copy, and no "delve / crucial / leverage / robust / seamless".
- No terminal-skin vocabulary (exit codes, pods, uptime). The UI skin owns that; content
  stays skin-neutral.
- **Never invent an incident.** A real-world anchor is allowed only with a source URL.
  For example, go.dev/blog/loopvar-preview cites Let's Encrypt's publicly documented
  loop-variable bug (bugzilla.mozilla.org/show_bug.cgi?id=1619047). Cite those pages,
  don't paraphrase from memory.

**Reveal order:** verdict → `### Why` (mechanism first) → `### Why not` →
`### Handle` → optional `### Deeper`.

**Format quotas per lesson** (these replace the current ones; lessons grow to about 20
items):

| Rule | L1 | L2 | L3 | L4 | BR |
| --- | :---: | :---: | :---: | :---: | :---: |
| Plain `mcq`, maximum | 4 | 4 | 3 | 3 | 2 |
| Hands-on items (`tap-line`, `parsons`, `trace-state`, `scheduler`, `make-it-break`, `min-edit`, typed `predict-run`), minimum | 6 | 6 | 6 | 5 | 3 |
| `trap: true`, minimum | 2 | 3 | 3 | 3 | 3 |
| Tool literacy (`compiler-says`, `read-the-output`), minimum | 1 | 1 | 2 | 3 | 1 |
| `review-diff`, minimum | – | 1 | 2 | 2 | 2 |
| `version-shift`, minimum | where the topic changed since 1.18 | ← | ← | ← | – |
| `case-file`, exactly | – | 1 | 1 | 1 | 1 |
| Items with ≥1 `variant-of` sibling, minimum | 4 | 4 | 4 | 3 | 0 |
| Distinct formats, minimum | 5 | 6 | 7 | 7 | 4 |
| Intent coverage | every lesson has ≥4 items tagged each of `learn`, `refresh`, `polish` | ← | ← | ← | ← |

**Verification is running, not reading.** Every item with code is run on the pinned
toolchain, and its output is pasted verbatim into `### Verified-output`. An item whose
claimed output you did not observe stays `status: draft`. Compile errors, panics, race
reports, and pprof output come from real runs only. Use scratch dirs under `/tmp`.

**Version pin.** It is decided: `Go 1.27`. Each lesson moves to it when it is enriched.
Check the go1.24–go1.27 release notes for the lesson's topic. Every existing item whose
answer changed between 1.23 and 1.27 becomes a `version-shift` item instead of being
silently edited. List those items in the report.

## Phase 1 — pilot two lessons, then stop

Pilot on `go-L1-03-slices-arrays` (it suits `trace-state`, `predict-run` variants, and
`make-it-break`) and `go-L2-04-goroutines-basics` (it suits `scheduler`, `parsons`,
`read-the-output` with a real `-race` report, and a `case-file`).

For each lesson:
1. **Audit** every existing item for key tells, stem dryness, format fit, and
   correctness on the pinned toolchain.
2. **Rewrite in place.** All items are `status: draft`, so ids stay and formats may
   change. Add a `title` and `intent` to every item. Rebalance keys and option lengths.
3. **Append new items** from `q13` up, to about 20 items plus variants. Variants get
   their own ids.
4. **Run** every snippet and fill in `### Verified-output`.
5. Update `question-count` and the `TRACKS.md` row.

Then **stop** and report one table per lesson, before and after:
- the format mix,
- the key-letter spread,
- the % correct-is-longest,
- the trap count,
- the variant count,
- the intent coverage,
- the number of items run versus items with code.

After the tables, list the 3 items you think are most engaging and the 3 you are least
sure about.

## Phase 2 — after pilot approval only

1. Roll the approved pattern across the remaining 25 lessons, in `TRACKS.md` order.
2. Add new lessons for the gaps below. Add their rows to `TRACKS.md` first, with ids in
   the existing numbering.
   - Iterators: range-over-func, `iter.Seq`/`Seq2`, `slices.Collect`/`maps.Keys` (1.23+).
   - `slices`, `maps`, `cmp` standard packages.
   - `log/slog` structured logging.
   - `time`: timers, tickers, the 1.23 timer semantics, `time.After` in loops.
   - `net/http` 1.22 routing patterns (`GET /items/{id}`, `PathValue`).
   - Fuzzing and benchmarks (`go test -fuzz`, reading `-benchmem`).
   - `embed` and build constraints.
   - Reflection and struct tags.
   - `database/sql`: rows, `Close`, context, connection pool knobs.
   - **Reading Go's output**: a lesson built entirely from `compiler-says` and
     `read-the-output` — panics, `-race`, `vet`, test failures, pprof, and escape
     analysis.
   - **Gotcha gauntlet**: a cross-level deck of only `trap: true` items, served in
     Speed mode.
3. Build a content validator (`scripts/validate-content`) that enforces the schema, the
   hygiene gates, and the quotas. It exits non-zero on violation. Borrow the idea from
   goauntlet's `scripts/validate-content.cjs` and `check-snippets.mjs`; write your own
   code.

## Non-negotiables

- Accuracy beats engagement. A fun item that is wrong is deleted, not shipped.
- One defensible key per item outside BR.
- Every item keeps a primary `source` URL and a `last-verified` date.
- Ids are append-only. Never renumber.
- Don't touch other skills' directories.
