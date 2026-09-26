---
lesson: agentic-engineering-L4-04-coding-agent-automation
title: "Coding agents: headless, hooks, fan-out"
skill: agentic-engineering
track: coding-agents
level: L4
status: verified
version-pin: "MCP 2026-07-28 / vendor docs 2026-09"
question-count: 12
updated: 2026-09-26
---

## agentic-engineering-L4-04-coding-agent-automation-q01

```yaml
id: agentic-engineering-L4-04-coding-agent-automation-q01
skill: agentic-engineering
level: L4
lesson: agentic-engineering-L4-04-coding-agent-automation
format: predict-output
difficulty: 4
tags: [hooks, pre-tool-use, exit-codes]
source: https://code.claude.com/docs/en/hooks
last-verified: 2026-09-26
status: verified
```

### Stem

A `PreToolUse` command hook for Bash reads the event JSON on stdin. The
script below feeds it two commands. What does it print (stderr included)?

### Code

```python
#!/usr/bin/env python3
# l4_04_hook.py
import json, re, sys

event = json.load(sys.stdin)
cmd = event.get("tool_input", {}).get("command", "")
if re.search(r"\brm\s+-rf\b", cmd):
    print("Blocked: recursive delete is not allowed", file=sys.stderr)
    sys.exit(2)
sys.exit(0)
```

```bash
for c in "rm -rf build/" "ls build/"; do
  printf '{"hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"%s"}}' "$c" \
    | python3 l4_04_hook.py
  echo "exit=$?"
done
```

### Answer

```text
Blocked: recursive delete is not allowed
exit=2
exit=0
```

### Why

Command hooks get the event as JSON on stdin. For `PreToolUse`, exit 2 is a
blocking error: the tool call is blocked and stderr becomes the reason shown
to Claude. Exit 0 with no output means no decision, so the call continues
through the normal permission flow.

### Verified-output

```text
Blocked: recursive delete is not allowed
exit=2
exit=0
```

docker python:3.12 (Python 3.12.14, bash)

## agentic-engineering-L4-04-coding-agent-automation-q02

```yaml
id: agentic-engineering-L4-04-coding-agent-automation-q02
skill: agentic-engineering
level: L4
lesson: agentic-engineering-L4-04-coding-agent-automation
format: mcq
difficulty: 5
tags: [hooks, exit-code-2, permission-decision]
source: https://code.claude.com/docs/en/hooks
last-verified: 2026-09-26
status: verified
```

### Stem

A `PreToolUse` hook prints `{"hookSpecificOutput": {"hookEventName":
"PreToolUse", "permissionDecision": "allow"}}` to stdout but exits with code
2. What happens to the tool call?

### Options

- A) It is blocked, since exit 2 blocks on events that can block, whatever the JSON on stdout says
- B) It runs, since an explicit `allow` decision in valid JSON takes precedence over the exit code
- C) It runs after a prompt, since conflicting signals fall back to asking the user for a decision
- D) It is retried, since exit 2 marks the hook as failed and Claude Code runs the hook a second time

### Answer

A

### Why

The hooks reference says exit 2 means a blocking error: on events that can
block, it blocks whether or not you print JSON, and even a JSON
`permissionDecision` of `"allow"` cannot override it. Keep one source of
truth per hook: either exit codes or JSON decisions.

### Why not

- B) That precedence holds for other exit codes with valid JSON, not exit 2.
- C) Exit 2 does not fall back to a prompt.
- D) Exit 2 is a decision, not a failure to retry.

## agentic-engineering-L4-04-coding-agent-automation-q03

```yaml
id: agentic-engineering-L4-04-coding-agent-automation-q03
skill: agentic-engineering
level: L4
lesson: agentic-engineering-L4-04-coding-agent-automation
format: what-breaks
difficulty: 5
tags: [hooks, non-blocking-errors, exit-codes]
source: https://code.claude.com/docs/en/hooks
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

What goes wrong with this guard in an unattended run?

### Scenario

A `PreToolUse` hook checks that edits never touch `migrations/`. On a
violation it prints "migrations are frozen" to stderr and calls `exit 1`,
"the conventional failure code". It writes nothing to stdout.

### Options

- A) The hook is disabled after its first violation, since Claude Code removes hooks that return errors
- B) The edit goes ahead: exit 1 is a non-blocking error for most events, so only a notice is shown
- C) The whole session aborts, since any non-zero hook exit stops the agentic loop immediately
- D) The edit is blocked but the reason is lost, since only exit 2 forwards stderr to the model

### Answer

B

### Why

Only exit 2 blocks. Any other non-zero exit with empty stdout is a
non-blocking error for most hook events: the action proceeds and the
transcript shows a hook error notice with the first line of stderr. A guard
that must stop the edit has to exit 2 or return a deny decision.

### Why not

- A) Hooks are not removed for returning errors.
- C) Non-zero exits other than 2 do not stop the loop.
- D) Nothing is blocked at all with exit 1.

## agentic-engineering-L4-04-coding-agent-automation-q04

```yaml
id: agentic-engineering-L4-04-coding-agent-automation-q04
skill: agentic-engineering
level: L4
lesson: agentic-engineering-L4-04-coding-agent-automation
format: mcq
difficulty: 4
tags: [headless, permission-modes, ci]
source: https://code.claude.com/docs/en/headless
last-verified: 2026-09-26
status: verified
```

### Stem

A locked-down CI job runs `claude -p` and must never stall on or silently
grant a permission. Which permission mode does the headless guide describe
for this?

### Options

- A) `acceptEdits`, since it approves file writes and denies every shell command that is not read-only
- B) `auto`, since the classifier approves safe actions and fails the job on any action it would block
- C) `dontAsk`, since it denies every call that would prompt, while pre-allowed and read-only actions run
- D) `bypassPermissions`, since CI has no user, so every action is approved without asking anyone at all

### Answer

C

### Why

The headless guide describes `dontAsk` as denying every call that would
otherwise prompt, useful for locked-down CI. Actions needing no approval,
such as reads in the working directories and the read-only command set, still
run, as do calls covered by `--allowedTools` or `permissions.allow` rules.

### Why not

- A) `acceptEdits` auto-approves edits and common filesystem commands; other
  shell commands still need rules.
- B) `auto` reviews actions with a classifier rather than denying all
  prompts.
- D) Approving everything is the opposite of locked down.

## agentic-engineering-L4-04-coding-agent-automation-q05

```yaml
id: agentic-engineering-L4-04-coding-agent-automation-q05
skill: agentic-engineering
level: L4
lesson: agentic-engineering-L4-04-coding-agent-automation
format: debug-snippet
difficulty: 4
tags: [stream-json, subagents, parent-tool-use-id]
source: https://code.claude.com/docs/en/headless
last-verified: 2026-09-26
status: verified
```

### Stem

This dashboard shows the agent "calling Grep" and "talking to itself" in
runs that use subagents. What is the bug in how it reads `stream-json`?

### Code

```python
for line in proc.stdout:
    m = json.loads(line)
    if m["type"] == "assistant":
        for block in m["message"]["content"]:
            if block["type"] == "tool_use":
                show_main_step(f"calling {block['name']}")
```

### Options

- A) Tool calls arrive only in `user` messages, so reading `assistant` messages misses every call
- B) The stream must be parsed with `--output-format json` instead, since stream lines are partial
- C) Subagent messages carry no `type` field, so they fall through to the default branch unfiltered
- D) It ignores `parent_tool_use_id`, which marks messages from subagents; main ones carry `null`

### Answer

D

### Why

In `stream-json` output, messages from subagents appear as `assistant` and
`user` messages whose `parent_tool_use_id` is the ID of the tool call that
spawned the subagent; main-conversation messages carry `null`. Group by that
field to show each subagent's steps under the call that started it.

### Why not

- A) Tool calls are `tool_use` blocks in `assistant` messages.
- B) `json` returns one final object; `stream-json` is the right format for
  live steps.
- C) Subagent messages have normal `type` values.

## agentic-engineering-L4-04-coding-agent-automation-q06

```yaml
id: agentic-engineering-L4-04-coding-agent-automation-q06
skill: agentic-engineering
level: L4
lesson: agentic-engineering-L4-04-coding-agent-automation
format: cloze-config
difficulty: 4
tags: [subagents, worktrees, parallel-edits]
source: https://code.claude.com/docs/en/sub-agents
last-verified: 2026-09-26
status: verified
```

### Stem

Several copies of this subagent run at once and each edits files. Complete
the frontmatter so each gets its own copy of the repository instead of
sharing the main checkout.

### Config

```yaml
---
name: migrate-module
description: Migrates one module to the new logging API and runs its tests
tools: Read, Edit, Bash
isolation: ____
---
```

### Answer

`worktree`

### Why

`isolation: worktree` runs the subagent in a temporary git worktree, an
isolated copy of the repository. Without it, a subagent starts in the main
conversation's working directory, so parallel editors would write into the
same files.

## agentic-engineering-L4-04-coding-agent-automation-q07

```yaml
id: agentic-engineering-L4-04-coding-agent-automation-q07
skill: agentic-engineering
level: L4
lesson: agentic-engineering-L4-04-coding-agent-automation
format: what-breaks
difficulty: 5
tags: [subagents, disallowed-tools, permissions]
source: https://code.claude.com/docs/en/sub-agents
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

What does this subagent definition actually do?

### Scenario

A release subagent should run tests and builds but never push. Its
frontmatter lists `tools: Read, Grep, Bash` and
`disallowedTools: Bash(git push *)`.

### Options

- A) The subagent loses Bash entirely, since a specifier in `disallowedTools` removes the whole tool
- B) It works as intended, blocking only commands matching `git push *` and allowing every other one
- C) The definition fails to load, since a tool cannot appear in both `tools` and `disallowedTools`
- D) The rule is ignored, since `disallowedTools` accepts plain tool names only and drops specifiers

### Answer

A

### Why

The sub-agents docs say a `disallowedTools` entry with a specifier, such as
`Bash(git push *)`, still removes the whole tool, not just matching
commands. To keep Bash and block pushes, add `Bash(git push *)` to
`permissions.deny` in settings, which applies to the main conversation and
to subagents.

### Why not

- B) That is the intended reading the docs warn against.
- C) `disallowedTools` removes entries from the inherited or specified
  list; overlap is allowed.
- D) The entry is not ignored; it removes Bash.

## agentic-engineering-L4-04-coding-agent-automation-q08

```yaml
id: agentic-engineering-L4-04-coding-agent-automation-q08
skill: agentic-engineering
level: L4
lesson: agentic-engineering-L4-04-coding-agent-automation
format: mcq
difficulty: 4
tags: [json-schema, structured-output, headless]
source: https://code.claude.com/docs/en/headless
last-verified: 2026-09-26
status: verified
```

### Stem

A pipeline calls `claude -p --output-format json --json-schema` with an
`owner` field declared as `{"type": "string", "format": "email"}`. What
guarantee does it get about `owner`?

### Options

- A) A string that is a valid email address, since the schema's `format` keyword is enforced on output
- B) A string, but not a valid email: `format` is treated as an annotation, so validate it yourself
- C) Nothing at all, since `--json-schema` only shapes the prompt and the output is never validated
- D) An error at startup, since `format` is not an accepted keyword and invalid schemas are rejected

### Answer

B

### Why

The headless guide says Claude Code accepts schemas that use the `format`
keyword, such as `"format": "email"`, but treats it as an annotation and
does not enforce it. The structured result arrives in `structured_output`;
check formats in your own code.

### Why not

- A) `format` is explicitly not enforced.
- C) The response is returned in `structured_output` against the schema;
  only `format` is annotation-only.
- D) Schemas using `format` are accepted.

## agentic-engineering-L4-04-coding-agent-automation-q09

```yaml
id: agentic-engineering-L4-04-coding-agent-automation-q09
skill: agentic-engineering
level: L4
lesson: agentic-engineering-L4-04-coding-agent-automation
format: what-breaks
difficulty: 4
tags: [hooks, post-tool-use, guard-placement]
source: https://code.claude.com/docs/en/hooks
last-verified: 2026-09-26
status: verified
```

### Stem

Why does this guard not protect the file?

### Scenario

To stop edits to `.env`, a team adds a `PostToolUse` hook matching
`Edit|Write` that exits 2 with "never edit .env" when the edited path ends
in `.env`.

### Options

- A) Hooks cannot match `Edit` or `Write` at all, since those tools emit no events for any hook to catch
- B) The hook runs twice for each edit, and the second run clears the block set by the first one
- C) `PostToolUse` runs after the tool succeeds; exit 2 only shows stderr to Claude, the edit stands
- D) Exit 2 blocks the next edit instead of this one, so every second write to `.env` gets through

### Answer

C

### Why

The per-event table says `PostToolUse` cannot block: on exit 2 it shows
stderr to Claude because the tool already ran. A guard belongs in
`PreToolUse`, which fires before the tool call executes and can block it.

### Why not

- A) `Edit|Write` is a documented matcher for tool events.
- B) Hooks do not run twice per event or clear each other.
- D) Exit 2 has no deferred effect on later calls.

## agentic-engineering-L4-04-coding-agent-automation-q10

```yaml
id: agentic-engineering-L4-04-coding-agent-automation-q10
skill: agentic-engineering
level: L4
lesson: agentic-engineering-L4-04-coding-agent-automation
format: predict-output
difficulty: 4
tags: [stream-json, subagents, attribution]
source: https://code.claude.com/docs/en/headless
last-verified: 2026-09-26
status: verified
```

### Stem

A consumer counts messages by origin in a `stream-json` run where the main
agent delegated one search to a subagent. What does it print?

### Code

```python
import json
from collections import Counter

stream = """\
{"type":"system","subtype":"init","session_id":"s1"}
{"type":"assistant","parent_tool_use_id":null,"message":{"content":[{"type":"tool_use","id":"toolu_A","name":"Agent"}]}}
{"type":"user","parent_tool_use_id":"toolu_A","message":{"content":[{"type":"text","text":"Find all callers of parse()"}]}}
{"type":"assistant","parent_tool_use_id":"toolu_A","message":{"content":[{"type":"tool_use","id":"toolu_B","name":"Grep"}]}}
{"type":"user","parent_tool_use_id":"toolu_A","message":{"content":[{"type":"tool_result","tool_use_id":"toolu_B"}]}}
{"type":"assistant","parent_tool_use_id":null,"message":{"content":[{"type":"text","text":"Found 3 callers."}]}}
{"type":"result","subtype":"success","result":"Found 3 callers."}"""

by_origin = Counter()
for line in stream.splitlines():
    m = json.loads(line)
    if m["type"] in ("assistant", "user"):
        by_origin["main" if m["parent_tool_use_id"] is None else "subagent"] += 1
print(dict(by_origin))
```

### Answer

`{'main': 2, 'subagent': 3}`

### Why

The subagent's first message is a `user` message carrying the prompt that
drives it, followed by its `tool_use` and `tool_result` blocks, all tagged
with the spawning call's ID. The main agent's delegation and its final
answer carry `null`. The last line is a `result` message, which the filter
skips.

### Verified-output

```text
{'main': 2, 'subagent': 3}
```

docker python:3.12 (Python 3.12.14)

## agentic-engineering-L4-04-coding-agent-automation-q11

```yaml
id: agentic-engineering-L4-04-coding-agent-automation-q11
skill: agentic-engineering
level: L4
lesson: agentic-engineering-L4-04-coding-agent-automation
format: mcq
difficulty: 4
tags: [hooks, subagents, policy-scope]
source: https://code.claude.com/docs/en/hooks
last-verified: 2026-09-26
status: verified
```

### Stem

A security team's `PreToolUse` hook lives in managed policy settings. The
main agent delegates a refactor to a subagent that runs Bash. Does the hook
see the subagent's commands?

### Options

- A) No, since subagents run in a separate process that reads only the hooks declared in its frontmatter
- B) No, since hooks fire only for tools that the main conversation calls directly and not for delegated ones
- C) Only if the subagent is spawned in the foreground, since background subagents skip all tool events
- D) Yes, the same configured hooks fire, and the input carries `agent_id` and `agent_type` fields

### Answer

D

### Why

Hooks from settings files, managed policy settings and plugins also run
inside subagents: tool events fire the same configured hooks as in the main
conversation, and the input carries `agent_id` and `agent_type` so the hook
can tell who called. Delegation does not bypass policy.

### Why not

- A) Frontmatter hooks are added for that subagent; configured hooks still
  apply.
- B) Tool events fire for subagent tool calls too.
- C) The docs make no foreground-only exception.

## agentic-engineering-L4-04-coding-agent-automation-q12

```yaml
id: agentic-engineering-L4-04-coding-agent-automation-q12
skill: agentic-engineering
level: L4
lesson: agentic-engineering-L4-04-coding-agent-automation
format: order-steps
difficulty: 4
tags: [hooks, resolution-order, pre-tool-use]
source: https://code.claude.com/docs/en/hooks
last-verified: 2026-09-26
status: verified
```

### Stem

Order how a `PreToolUse` hook that denies `rm -rf` resolves for one Bash
call.

### Steps

- A) Claude Code reads the deny decision, blocks the call and shows Claude the reason
- B) The `PreToolUse` event fires for the pending Bash call
- C) The hook script receives the tool input as JSON on stdin and prints a deny decision
- D) The matcher checks the tool name against `Bash`, and the `if` filter checks the command

### Answer

B, D, C, A

### Why

The event fires before the tool runs, matchers and `if` conditions decide
whether the handler runs at all, the handler inspects the JSON input, and
Claude Code applies its decision. The model sees the reason, so it can
choose a safer command instead of retrying the same one.
