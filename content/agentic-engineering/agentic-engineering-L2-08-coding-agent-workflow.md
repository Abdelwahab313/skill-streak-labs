---
lesson: agentic-engineering-L2-08-coding-agent-workflow
title: Working with coding agents
skill: agentic-engineering
track: coding-agents
level: L2
status: verified
version-pin: "MCP 2026-07-28 / vendor docs 2026-09"
question-count: 12
updated: 2026-09-26
---

## agentic-engineering-L2-08-coding-agent-workflow-q01

```yaml
id: agentic-engineering-L2-08-coding-agent-workflow-q01
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-08-coding-agent-workflow
format: order-steps
difficulty: 2
tags: [explore-plan-code, workflow]
source: https://code.claude.com/docs/en/best-practices
last-verified: 2026-09-26
status: verified
```

### Stem

Order the four-phase workflow the Claude Code guide recommends for adding
Google OAuth to an unfamiliar codebase.

### Steps

- A) Implement against the plan, writing tests and fixing failures
- B) Explore: read the auth code and secret handling without changes
- C) Commit with a descriptive message and open a PR
- D) Plan: list the files to change and the session flow, then review

### Answer

B, D, A, C

### Why

Separating research and planning from implementation avoids solving the
wrong problem; the guide uses plan mode for the first two phases, so the
agent reads and proposes without editing. The plan is also a reviewable
artifact you can correct before any code exists.

## agentic-engineering-L2-08-coding-agent-workflow-q02

```yaml
id: agentic-engineering-L2-08-coding-agent-workflow-q02
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-08-coding-agent-workflow
format: mcq
difficulty: 2
tags: [plan-mode, overhead]
source: https://code.claude.com/docs/en/best-practices
last-verified: 2026-09-26
status: verified
```

### Stem

You need to rename one misleading variable in a single file. Should you go
through plan mode first?

### Options

- A) Yes: every change should be planned first, because planning is what prevents solving the wrong problem
- B) No: if you could describe the diff in one sentence, the guide says to skip the plan and ask directly
- C) Yes, but only if the agent's context window is already more than half full from earlier work
- D) No, because plan mode is available only in non-interactive runs started with the `-p` flag

### Answer

B

### Why

The guide says plan mode adds overhead and is most useful when the approach
is uncertain, the change spans multiple files, or the code is unfamiliar.
For clear, small changes such as a typo, a log line or a rename it
recommends asking directly: "If you could describe the diff in one
sentence, skip the plan."

### Why not

- A) Planning has a cost; it pays off only when there is real uncertainty.
- C) Context fullness is a reason to `/clear`, not to plan.
- D) Plan mode is an interactive permission mode (Shift+Tab or
  `--permission-mode plan`).

## agentic-engineering-L2-08-coding-agent-workflow-q03

```yaml
id: agentic-engineering-L2-08-coding-agent-workflow-q03
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-08-coding-agent-workflow
format: debug-snippet
difficulty: 3
tags: [claude-md, context-hygiene]
source: https://code.claude.com/docs/en/best-practices
last-verified: 2026-09-26
status: verified
```

### Stem

The agent keeps ignoring the migration rule even though it is in the
project's CLAUDE.md. What does the guide say is most likely wrong?

### Code

```markdown
# Project notes
- Write clean, readable code and follow best practices
- src/api/users.ts handles users; src/api/orders.ts handles orders; (40 more lines like this)
- Full REST API reference for all 120 endpoints: (300 lines pasted below)
- Never edit files in db/migrations/ by hand; run `make migration` instead
```

### Options

- A) The rule must be the first line of the file, because the agent reads only CLAUDE.md's opening line
- B) CLAUDE.md is read only when the agent is first installed, so later edits never reach any session
- C) The rule needs to be repeated after every section, because the agent forgets rules after 50 lines
- D) The file is bloated with self-evident and derivable content, so the one important rule gets lost

### Answer

D

### Why

The guide warns that bloated CLAUDE.md files cause the agent to ignore your
actual instructions. Its exclude list names exactly this content:
self-evident practices ("write clean code"), file-by-file descriptions, and
detailed API docs (link instead). For each line, ask whether removing it
would cause mistakes; a must-happen rule may belong in a hook.

### Why not

- A) The whole file is loaded; position alone is not the issue.
- B) CLAUDE.md is read at the start of every conversation.
- C) Repetition adds more of the noise that buries the rule.

## agentic-engineering-L2-08-coding-agent-workflow-q04

```yaml
id: agentic-engineering-L2-08-coding-agent-workflow-q04
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-08-coding-agent-workflow
format: mcq
difficulty: 2
tags: [hooks, determinism]
source: https://code.claude.com/docs/en/best-practices
last-verified: 2026-09-26
status: verified
```

### Stem

Security requires that the linter runs after every file edit, with zero
exceptions. Where does the guide say this belongs?

### Options

- A) In a hook, because hooks are deterministic and guarantee the action happens every time
- B) In CLAUDE.md with the word IMPORTANT, because emphasized rules there are always obeyed
- C) In each prompt you send, so the instruction is always the most recent text in context
- D) In a skill, because skills load automatically whenever the agent is about to edit a file

### Answer

A

### Why

The guide contrasts the two: CLAUDE.md instructions are advisory, while
hooks are deterministic scripts that run at specific points and guarantee
the action happens. "Every time with zero exceptions" is the stated use
case for hooks.

### Why not

- B) Emphasis can help one rule stand out, but advisory text is never a
  guarantee.
- C) Per-prompt reminders depend on you remembering and on the model
  complying.
- D) Skills are loaded when relevant for knowledge and workflows; they do
  not enforce anything.

## agentic-engineering-L2-08-coding-agent-workflow-q05

```yaml
id: agentic-engineering-L2-08-coding-agent-workflow-q05
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-08-coding-agent-workflow
format: what-breaks
difficulty: 2
tags: [context-pollution, course-correction]
source: https://code.claude.com/docs/en/best-practices
last-verified: 2026-09-26
status: verified
```

### Stem

Why is this session unlikely to converge, and what does the guide suggest?

### Scenario

You have corrected the agent four times on the same date-parsing bug in
one session. Each attempt fixes one case and breaks another. The
conversation now contains all four failed approaches.

### Options

- A) The model is too small for the task, and the only fix is switching to a larger model for good
- B) The agent needs a fifth, more forceful correction in capital letters to override its habits
- C) Context is polluted with failed approaches; `/clear` and restart with a better initial prompt
- D) The session has hit a hard correction limit, so the agent now ignores all further feedback

### Answer

C

### Why

The guide's "correcting over and over" failure pattern: after more than two
corrections on the same issue the context is cluttered with failed
approaches. Its fix is `/clear` and a more specific prompt that
incorporates what you learned; a clean session with a better prompt almost
always outperforms a long session of accumulated corrections.

### Why not

- A) Model size may matter, but the described mechanism is context, not
  capability.
- B) More forceful text adds one more turn to the polluted history.
- D) There is no correction limit; the degradation is gradual.

## agentic-engineering-L2-08-coding-agent-workflow-q06

```yaml
id: agentic-engineering-L2-08-coding-agent-workflow-q06
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-08-coding-agent-workflow
format: mcq
difficulty: 2
tags: [subagents, investigation, context]
source: https://code.claude.com/docs/en/best-practices
last-verified: 2026-09-26
status: verified
```

### Stem

Before implementing, you want to know how token refresh works across a
large auth subsystem. How does the guide suggest you keep the main session
ready for implementation?

### Options

- A) Paste the whole auth directory into the prompt, so the agent reads everything in one turn
- B) Ask the agent to skim quickly, reading only the first 20 lines of each file it opens there
- C) Do the investigation yourself, since agents should never read more than a handful of files
- D) Ask it to use subagents to investigate; they explore in separate contexts and report back

### Answer

D

### Why

Since context is the fundamental constraint, the guide recommends
delegating research with "use subagents to investigate X": subagents read
many files in their own context windows and return summaries, keeping the
main conversation clean for implementation.

### Why not

- A) Pasting everything fills the main context before any work starts.
- B) Truncated reads miss the logic you are investigating.
- C) The guide encourages delegating exploration; the concern is where the
  reading happens.

## agentic-engineering-L2-08-coding-agent-workflow-q07

```yaml
id: agentic-engineering-L2-08-coding-agent-workflow-q07
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-08-coding-agent-workflow
format: cloze-config
difficulty: 2
tags: [headless, permissions, fan-out]
source: https://code.claude.com/docs/en/best-practices
last-verified: 2026-09-26
status: verified
```

### Stem

A script fans a migration out over 2,000 files unattended. Complete the
flag that restricts what the agent may do in each run.

### Config

```bash
for file in $(cat files.txt); do
  claude -p "Migrate $file from Python 2 to Python 3. Return OK or FAIL." \
    --____ "Edit,Bash(git commit *)"
done
```

### Answer

`allowedTools`

### Why

`--allowedTools` scopes the tools a non-interactive run may use, which the
guide stresses matters when running unattended: each invocation can edit
and commit, and nothing else. It also recommends refining the prompt on the
first 2–3 files before running the full set.

## agentic-engineering-L2-08-coding-agent-workflow-q08

```yaml
id: agentic-engineering-L2-08-coding-agent-workflow-q08
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-08-coding-agent-workflow
format: cloze-config
difficulty: 2
tags: [headless, structured-output, ci]
source: https://code.claude.com/docs/en/best-practices
last-verified: 2026-09-26
status: verified
```

### Stem

A CI step must parse the agent's answer programmatically as one JSON object
with a `result` field. Complete the output format value.

### Config

```bash
claude -p "List all API endpoints" --output-format ____ | jq -r '.result'
```

### Answer

`json`

### Why

In non-interactive mode, `--output-format json` returns a single JSON
object with a `result` field, while `stream-json` prints one JSON object
per line as events arrive and plain text is the default. Choosing the
right format is what makes the agent a pipeline component instead of a
chat.

## agentic-engineering-L2-08-coding-agent-workflow-q09

```yaml
id: agentic-engineering-L2-08-coding-agent-workflow-q09
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-08-coding-agent-workflow
format: debug-snippet
difficulty: 3
tags: [checkpoints, rewind, git]
source: https://code.claude.com/docs/en/best-practices
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

After this session you rewind to the checkpoint before the cleanup, but
the generated fixtures are still gone. Why?

### Code

```text
> clean up the test directory and regenerate fixtures
  ● Bash(rm -rf tests/fixtures/generated && make fixtures)
  ● Edit(tests/conftest.py)
```

### Options

- A) Checkpoints are kept only for the last 60 seconds, so the rewind happened after they had expired
- B) Checkpoints track only edits made through the agent's file tools; Bash changes like `rm` are not captured
- C) Rewind restores the conversation only, and restoring any files needs a separate `/undo-files` command
- D) The `make fixtures` step overwrote the checkpoint, since checkpoints are stored in the tests folder

### Answer

B

### Why

The guide warns that checkpoints only track changes made through Claude's
file-editing tools; changes made through Bash commands or external
processes are not captured, so checkpointing is not a replacement for git.
The `conftest.py` edit rewinds; the `rm -rf` does not.

### Why not

- A) Checkpoints persist with the conversation, even across a resumed
  session.
- C) The rewind menu can restore conversation, code, or both.
- D) Checkpoints are not stored in the working tree.

## agentic-engineering-L2-08-coding-agent-workflow-q10

```yaml
id: agentic-engineering-L2-08-coding-agent-workflow-q10
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-08-coding-agent-workflow
format: mcq
difficulty: 2
tags: [code-review, fresh-context, writer-reviewer]
source: https://code.claude.com/docs/en/best-practices
last-verified: 2026-09-26
status: verified
```

### Stem

Why does the guide suggest reviewing an agent's rate-limiter in a second,
separate session instead of asking the same session to review its work?

### Options

- A) A fresh context is not biased toward code it just wrote, so it reviews the result on its own terms
- B) Each session can call the review tool only once, so a second session is needed for any further review
- C) The second session automatically runs on a larger model that is reserved for reviewing code
- D) The first session's context is locked after it writes code, so it cannot read its own files

### Answer

A

### Why

The guide's Writer/Reviewer pattern rests on this: a fresh context improves
review because the reviewer is not biased toward code it just wrote. The
reviewer sees the diff and the criteria you give it, not the reasoning that
led to the change.

### Why not

- B) There is no one-review-per-session limit.
- C) Model choice is separate; the benefit comes from the fresh context.
- D) A session can always read its own files.

## agentic-engineering-L2-08-coding-agent-workflow-q11

```yaml
id: agentic-engineering-L2-08-coding-agent-workflow-q11
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-08-coding-agent-workflow
format: debug-snippet
difficulty: 2
tags: [prompting, verification, bug-fixing]
source: https://code.claude.com/docs/en/best-practices
last-verified: 2026-09-26
status: verified
```

### Stem

This prompt produced a plausible patch that did not fix the real problem.
Which rewrite follows the guide?

### Code

```text
fix the login bug
```

### Options

- A) "fix the login bug. be very careful and think hard about it, because this bug is critical to us."
- B) "fix all the bugs in the auth module, including the login one, since they are probably all related anyway"
- C) "login fails after session timeout; check token refresh in src/auth/, write a failing test, then fix it"
- D) "fix the login bug and do not change any other files, and do not ask me any questions about it"

### Answer

C

### Why

The guide's "describe the symptom" strategy gives the symptom, the likely
location, and what "fixed" looks like; writing a failing test first gives
the agent a check it can run, so the loop closes on evidence instead of on
"looks done".

### Why not

- A) Urgency words add no information about the bug.
- B) Widening the scope makes the target vaguer, not clearer.
- D) Constraints without the symptom still leave the agent guessing what
  is broken.

## agentic-engineering-L2-08-coding-agent-workflow-q12

```yaml
id: agentic-engineering-L2-08-coding-agent-workflow-q12
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-08-coding-agent-workflow
format: what-breaks
difficulty: 3
tags: [adversarial-review, over-engineering]
source: https://code.claude.com/docs/en/best-practices
last-verified: 2026-09-26
status: verified
```

### Stem

What goes wrong with this review loop, according to the guide?

### Scenario

After each change, a reviewer subagent is prompted "find gaps in this
diff", and the implementing agent is told to address every finding before
the task counts as done.

### Options

- A) The reviewer finds nothing, because a subagent cannot see the diff made by its parent session
- B) The loop ends too early, because reviewers only report a gap after it fails an existing test
- C) The review is skipped, because subagents run only when the main agent's context is nearly full
- D) Reviewers asked for gaps report some even for sound work; chasing all of them over-engineers

### Answer

D

### Why

The guide notes that a reviewer prompted to find gaps will usually report
some, even when the work is sound, because that is what it was asked to do.
Chasing every finding adds abstraction layers, defensive code and tests for
impossible cases; it recommends telling the reviewer to flag only gaps that
affect correctness or stated requirements.

### Why not

- A) The reviewer is given the diff; that is the point of the step.
- B) Reviewers report findings from reading, not only from test failures.
- C) Subagents run when invoked, regardless of context fullness.
