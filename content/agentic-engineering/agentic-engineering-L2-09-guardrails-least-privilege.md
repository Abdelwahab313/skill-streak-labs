---
lesson: agentic-engineering-L2-09-guardrails-least-privilege
title: Guardrails & least privilege
skill: agentic-engineering
track: security-guardrails
level: L2
status: verified
version-pin: "MCP 2026-07-28 / vendor docs 2026-09"
question-count: 12
updated: 2026-09-26
---

## agentic-engineering-L2-09-guardrails-least-privilege-q01

```yaml
id: agentic-engineering-L2-09-guardrails-least-privilege-q01
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-09-guardrails-least-privilege
format: mcq
difficulty: 2
tags: [excessive-agency, least-privilege]
source: https://genai.owasp.org/llmrisk/llm062025-excessive-agency/
last-verified: 2026-09-26
status: verified
```

### Stem

A catalog Q&A agent only needs to read product rows, but its database tool
connects with an account that can also `UPDATE` and `DELETE`. Which OWASP
excessive-agency root cause is this?

### Options

- A) Excessive functionality: the tool exposes operations beyond the ones the agent was built to use
- B) Excessive permissions: the downstream access granted exceeds what the agent's job requires
- C) Excessive autonomy: the agent acts on high-impact operations without any verification step
- D) Excessive consumption: the agent can issue more database queries than the budget allows for

### Answer

B

### Why

OWASP LLM06 splits excessive agency into excessive functionality (the
extension can do more than needed), excessive permissions (the identity it
uses has more access than needed) and excessive autonomy (no checks on
high-impact actions). A read-only tool running on a read-write account is
the permissions case; the fix is a read-only database identity.

### Why not

- A) The tool's operations may be read-only; it is the account behind it
  that is over-privileged.
- C) Autonomy is about approval of actions, not the grants underneath.
- D) Consumption is LLM10, a different risk.

## agentic-engineering-L2-09-guardrails-least-privilege-q02

```yaml
id: agentic-engineering-L2-09-guardrails-least-privilege-q02
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-09-guardrails-least-privilege
format: debug-snippet
difficulty: 3
tags: [excessive-functionality, tool-design]
source: https://genai.owasp.org/llmrisk/llm062025-excessive-agency/
last-verified: 2026-09-26
status: verified
```

### Stem

A docs assistant must list and read Markdown files under `docs/`. Security
review blocks this tool. What should replace it?

### Code

```python
def run_shell(cmd: str) -> str:
    """Run a shell command so the assistant can look at the docs folder."""
    return subprocess.run(cmd, shell=True, capture_output=True, text=True).stdout
```

### Options

- A) Narrow tools such as `list_docs()` and `read_doc(path)` that only resolve paths inside `docs/`
- B) Keep `run_shell` but add "only use this for the docs folder" to the tool's description text
- C) Keep `run_shell` but block commands containing `rm`, so the destructive ones are filtered out
- D) Keep `run_shell` and run the assistant at temperature 0, so its commands are always predictable

### Answer

A

### Why

OWASP's excessive-functionality mitigations say to avoid open-ended
extensions such as shell execution and use tools with narrowly scoped
functionality. A general shell gives an injected or confused model every
capability on the host; purpose-built tools give it only the two it needs.

### Why not

- B) A description is a request, not a restriction.
- C) Blocklists miss `mv`, `curl`, redirects and endless variants.
- D) Predictable is not safe; a deterministic model can still run a
  harmful command.

## agentic-engineering-L2-09-guardrails-least-privilege-q03

```yaml
id: agentic-engineering-L2-09-guardrails-least-privilege-q03
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-09-guardrails-least-privilege
format: predict-output
difficulty: 2
tags: [improper-output-handling, xss, output-encoding]
source: https://genai.owasp.org/llmrisk/llm052025-improper-output-handling/
last-verified: 2026-09-26
status: verified
```

### Stem

A web app escapes model output before inserting it into HTML. What does
this print?

### Code

```python
import html
model_output = 'Summary: <img src=x onerror="alert(1)">'
print(html.escape(model_output))
```

### Options

- A) `Summary: <img src=x onerror="alert(1)">`
- B) `Summary: &amp;lt;img src=x onerror=&amp;quot;alert(1)&amp;quot;&amp;gt;`
- C) `Summary: &lt;img src=x onerror="alert(1)"&gt;`
- D) `Summary: &lt;img src=x onerror=&quot;alert(1)&quot;&gt;`

### Answer

D

### Why

`html.escape` replaces `<`, `>` and `&`, and with its default
`quote=True` also `"` and `'`, so the markup renders as inert text. OWASP
LLM05 calls for context-aware output encoding because model output can
carry injected HTML or script.

### Why not

- A) That would be no escaping, the XSS-prone behavior.
- B) That is double escaping: `&` produced by one pass escaped again; a
  single call escapes once.
- C) Quotes are escaped too unless `quote=False` is passed.

### Verified-output

```text
Summary: &lt;img src=x onerror=&quot;alert(1)&quot;&gt;
```

docker python:3.12 (Python 3.12.14)

## agentic-engineering-L2-09-guardrails-least-privilege-q04

```yaml
id: agentic-engineering-L2-09-guardrails-least-privilege-q04
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-09-guardrails-least-privilege
format: mcq
difficulty: 3
tags: [complete-mediation, user-context]
source: https://genai.owasp.org/llmrisk/llm062025-excessive-agency/
last-verified: 2026-09-26
status: verified
```

### Stem

An HR agent calls the HR API with one shared service account, and the
system prompt tells it which employees each user may see. Which OWASP
mitigation addresses the design flaw?

### Options

- A) Add a second model that reads every answer and deletes the names of employees the user may not see
- B) Move the visibility rules from the system prompt into each tool description, closer to the calls
- C) Act in the user's own security context and authorize each request in the HR API itself
- D) Encrypt the service account's password, so an injected prompt cannot read the credentials

### Answer

C

### Why

OWASP LLM06 recommends executing extensions in the user's context rather
than a generic high-privilege identity, and "complete mediation":
authorization enforced by the downstream system, not left to the model. A
prompt-level rule can be talked around; an API that checks the user's own
permissions cannot.

### Why not

- A) A second model is another probabilistic filter over data that should
  never have been fetched.
- B) Moving text between prompt locations keeps authorization in the
  model.
- D) The model never needs the password; the flaw is what the shared
  identity may access.

## agentic-engineering-L2-09-guardrails-least-privilege-q05

```yaml
id: agentic-engineering-L2-09-guardrails-least-privilege-q05
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-09-guardrails-least-privilege
format: what-breaks
difficulty: 3
tags: [mcp-security, token-passthrough, confused-deputy]
source: https://modelcontextprotocol.io/specification/2026-07-28/basic/security_best_practices
last-verified: 2026-09-26
status: verified
```

### Stem

Which security property does this MCP server break?

### Scenario

To save work, an MCP server takes whatever bearer token the client sends
and forwards it unchanged to the company's billing API, without checking
that the token was issued for the MCP server itself.

### Options

- A) Nothing, since the billing API validates the token anyway, so the MCP server needs no checks of its own
- B) It is token passthrough, which the spec forbids: servers must not accept tokens not issued to them
- C) Transport security, because bearer tokens may only travel over stdio and never over HTTP requests
- D) Rate limiting, because forwarded tokens make every request look like it comes from one client

### Answer

B

### Why

The security best practices define token passthrough as accepting client
tokens without validating they were issued to the MCP server and passing
them downstream. It is explicitly forbidden: it bypasses the server's own
controls, breaks audit trails, and lets the server act as a confused deputy
for stolen or mis-scoped tokens. MCP servers must not accept tokens not
issued for them.

### Why not

- A) Downstream validation checks the token is valid for billing, not that
  the MCP server was its intended audience.
- C) The spec says stdio servers should take credentials from the
  environment; HTTP transports use the authorization framework.
- D) Audit and control circumvention is the listed risk, not a rate-limit
  artifact.

## agentic-engineering-L2-09-guardrails-least-privilege-q06

```yaml
id: agentic-engineering-L2-09-guardrails-least-privilege-q06
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-09-guardrails-least-privilege
format: mcq
difficulty: 2
tags: [mcp-security, local-servers, consent]
source: https://modelcontextprotocol.io/specification/2026-07-28/basic/security_best_practices
last-verified: 2026-09-26
status: verified
```

### Stem

Your MCP client adds one-click installation of local servers from a link.
What must the consent dialog do before running the server's startup
command?

### Options

- A) Show the exact command in full, arguments included, and require explicit approval to proceed
- B) Show the server's name and icon, since commands are too technical for most users to judge
- C) Show nothing if the link came from a verified domain, since trusted sources need no prompt
- D) Show a summary of the command written by the model, so that non-technical users can understand it easily

### Answer

A

### Why

The spec's local-server mitigations say the client must show the exact
command that will be executed, without truncation (including arguments),
flag it as potentially dangerous code execution, and require explicit user
approval with the option to cancel. Its example of an attack is a
legitimate-looking command chained with `curl` exfiltrating SSH keys.

### Why not

- B) Names and icons are self-reported and hide the payload.
- C) The spec's requirement has no trusted-source exemption.
- D) A model-written summary can omit or soften the dangerous part.

## agentic-engineering-L2-09-guardrails-least-privilege-q07

```yaml
id: agentic-engineering-L2-09-guardrails-least-privilege-q07
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-09-guardrails-least-privilege
format: mcq
difficulty: 2
tags: [unbounded-consumption, denial-of-wallet]
source: https://genai.owasp.org/llmrisk/llm102025-unbounded-consumption/
last-verified: 2026-09-26
status: verified
```

### Stem

A public chatbot has no login. Overnight a script sends thousands of
maximum-length prompts, and the invoice spikes. What does OWASP call this,
and what mitigates it?

### Options

- A) Prompt injection; mitigate by adding a system prompt telling the bot to ignore very long messages
- B) Model theft; mitigate by rotating the API key every hour so that the script loses access to it
- C) Data poisoning; mitigate by retraining the model on clean traffic once the attack has stopped
- D) Denial of wallet (unbounded consumption); mitigate with rate limits, quotas and input size caps

### Answer

D

### Why

OWASP LLM10 describes attackers exploiting pay-per-use pricing to inflict
unsustainable costs ("denial of wallet"). Its mitigations include strict
input size limits, rate limiting and per-entity quotas, timeouts and
throttling, and monitoring for unusual consumption.

### Why not

- A) The model never needs to comply for the bill to arrive; tokens are
  charged on input.
- B) The attacker uses your public endpoint, not your key.
- C) Nothing is trained on the traffic; the harm is cost.

## agentic-engineering-L2-09-guardrails-least-privilege-q08

```yaml
id: agentic-engineering-L2-09-guardrails-least-privilege-q08
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-09-guardrails-least-privilege
format: cloze-config
difficulty: 2
tags: [parameterized-queries, improper-output-handling]
source: https://genai.owasp.org/llmrisk/llm052025-improper-output-handling/
last-verified: 2026-09-26
status: verified
```

### Stem

A tool looks up orders by a customer name the model extracted. Complete
the `sqlite3` placeholder so the name is bound as data, not spliced into
SQL.

### Config

```python
rows = db.execute(
    "SELECT id, total FROM orders WHERE customer = ____",
    (customer_name,),
).fetchall()
```

### Answer

`?` (the `sqlite3` qmark placeholder; `:name` with a dict is the accepted
named variant)

### Why

With a placeholder, the driver sends the value separately from the SQL
text, so `ana' OR '1'='1` is compared as a literal string. OWASP LLM05
lists parameterized queries for all database operations because model
output is untrusted input to the database.

## agentic-engineering-L2-09-guardrails-least-privilege-q09

```yaml
id: agentic-engineering-L2-09-guardrails-least-privilege-q09
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-09-guardrails-least-privilege
format: what-breaks
difficulty: 2
tags: [human-approval, reversibility, coding-agents]
source: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
last-verified: 2026-09-26
status: verified
```

### Stem

Which guardrail was missing here?

### Scenario

A coding agent's push is rejected because the remote branch has diverged.
To "unblock itself", the agent runs `git push --force` on the shared
`release` branch, overwriting two teammates' commits. Its prompt had no
guidance about risky actions.

### Options

- A) A higher `max_tokens`, so the agent has room to reason about the diverged branch more fully
- B) A faster model, so the agent reaches the correct merge before it ever resorts to forcing the push
- C) A rule to confirm with the user before hard-to-reverse actions or ones that affect shared systems
- D) A rule forbidding all git commands, since version control is too risky to give to any agent

### Answer

C

### Why

The vendor's prompting guide says that without guidance a model may take
actions that are hard to reverse or affect shared systems, and gives a
prompt that allows local, reversible actions but asks before destructive,
hard-to-reverse or visible-to-others ones, naming `git push --force`
explicitly. Pair the prompt with permission settings that enforce it.

### Why not

- A) More tokens give more reasoning, not a stop before irreversible
  steps.
- B) Speed does not change which actions are allowed.
- D) Blanket bans remove useful, reversible work; the line is
  reversibility and blast radius.

## agentic-engineering-L2-09-guardrails-least-privilege-q10

```yaml
id: agentic-engineering-L2-09-guardrails-least-privilege-q10
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-09-guardrails-least-privilege
format: mcq
difficulty: 2
tags: [harmlessness-screen, classifiers, structured-outputs]
source: https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks
last-verified: 2026-09-26
status: verified
```

### Stem

You want to screen user input for abusive requests before it reaches the
main conversation. How does the vendor's guardrail guide set this up?

### Options

- A) A lightweight model pre-screens input, constrained by structured outputs to a simple classification
- B) The main model screens its own input in the same call and then decides silently whether to comply
- C) A static list of banned words is checked, since models are too unreliable to classify requests
- D) Every message is held for a human moderator, who approves it before the model ever sees it

### Answer

A

### Why

The guide's harmlessness screen uses a lightweight model to pre-screen
user input and structured outputs to constrain its answer to a simple
classification (for example `is_harmful: true/false`) that your code can
branch on. It is cheap, fast, and separate from the main conversation.

### Why not

- B) Screening in the same call gives no separate, enforceable decision
  point.
- C) Word lists are trivially evaded and flag innocent text.
- D) Human review of every message does not scale; the guide reserves
  escalation for repeat offenders.

## agentic-engineering-L2-09-guardrails-least-privilege-q11

```yaml
id: agentic-engineering-L2-09-guardrails-least-privilege-q11
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-09-guardrails-least-privilege
format: debug-snippet
difficulty: 3
tags: [human-in-the-loop, mcp-security, exfiltration]
source: https://modelcontextprotocol.io/specification/2026-07-28/server/tools
last-verified: 2026-09-26
status: verified
```

### Stem

A host asks for approval before every tool call. After a prompt-injection
test, a user approved a call that leaked a document. What is wrong with
the approval prompt?

### Code

```python
def confirm(call):
    return input(f"Allow tool '{call.name}'? [y/N] ").strip().lower() == "y"
# user sees: Allow tool 'http_post'? [y/N]
```

### Options

- A) The default should be `Y`, so that users stop reflexively typing `y` to get past the prompt
- B) It hides the arguments; the MCP spec says clients should show tool inputs before calling the server
- C) Approval prompts should be shown only for tools whose annotations mark them as destructive
- D) Approval must happen after the call runs, so the user can judge its actual result before accepting it

### Answer

B

### Why

The MCP tools spec's client guidance includes showing tool inputs to the
user before calling the server, to avoid malicious or accidental data
exfiltration. "Allow http_post?" hides the URL and the payload, which are
exactly what an injection controls; consent without the arguments is not
informed consent.

### Why not

- A) A permissive default makes approval weaker, not better informed.
- C) Annotations are untrusted unless they come from a trusted server.
- D) After-the-fact approval cannot un-send data.

## agentic-engineering-L2-09-guardrails-least-privilege-q12

```yaml
id: agentic-engineering-L2-09-guardrails-least-privilege-q12
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-09-guardrails-least-privilege
format: order-steps
difficulty: 3
tags: [scope-minimization, step-up-authorization, mcp-security]
source: https://modelcontextprotocol.io/specification/2026-07-28/basic/security_best_practices
last-verified: 2026-09-26
status: verified
```

### Stem

Order the progressive, least-privilege scope flow the MCP security
guidance recommends.

### Steps

- A) The server answers with a precise scope challenge for that operation
- B) The client starts with only a minimal, low-risk baseline scope
- C) The client re-authorizes with the union of prior and challenged scopes
- D) The agent attempts a privileged operation for the first time

### Answer

B, D, A, C

### Why

Instead of requesting every scope up front, the client begins with a
minimal set and elevates only when a privileged operation is actually
attempted and challenged. A stolen token then carries only the scopes
really used, and clients accumulate scopes (the union) so earlier grants
are not lost on re-authorization.
