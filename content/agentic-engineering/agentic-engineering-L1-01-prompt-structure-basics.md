---
lesson: agentic-engineering-L1-01-prompt-structure-basics
title: Prompt structure basics
skill: agentic-engineering
track: prompt-context
level: L1
status: verified
version-pin: "MCP 2026-07-28 / vendor docs 2026-09"
question-count: 12
updated: 2026-09-26
---

## agentic-engineering-L1-01-prompt-structure-basics-q01

```yaml
id: agentic-engineering-L1-01-prompt-structure-basics-q01
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-01-prompt-structure-basics
format: mcq
difficulty: 1
tags: [prompt-clarity, golden-rule]
source: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
last-verified: 2026-09-26
status: verified
```

### Stem

Anthropic's prompting guide gives a "golden rule" test to run on a prompt
before you ship it. What is the test?

### Options

- A) Run the prompt several times at temperature 0 and confirm that the output is identical on every run
- B) Show it to a colleague with minimal context on the task; if they would be confused, the model will be too
- C) Count its tokens and trim it until it fits comfortably under a tenth of the model's context window
- D) Rewrite each instruction in capital letters so the model cannot mistake any of them for optional guidance

### Answer

B

### Why

The model starts every request with no knowledge of your project, so a
prompt that relies on unstated context fails the same way a terse ticket
fails a new hire. Reading it through the eyes of an uninformed colleague
surfaces the missing context, format, and constraints before the model
trips on them.

### Why not

- A) Determinism tests repeatability, not clarity; an ambiguous prompt can
  be ambiguous identically every time.
- C) The "shorter is always better" belief: a clear prompt is often longer,
  because it spells out what a short one leaves implicit.
- D) Shouting instructions is a known anti-pattern; the same guide warns
  that aggressive "CRITICAL / MUST" language makes recent models overtrigger.

## agentic-engineering-L1-01-prompt-structure-basics-q02

```yaml
id: agentic-engineering-L1-01-prompt-structure-basics-q02
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-01-prompt-structure-basics
format: mcq
difficulty: 2
tags: [prompt-clarity, instruction-motivation]
source: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
last-verified: 2026-09-26
status: verified
```

### Stem

A prompt says `NEVER use ellipses`. The rewrite says "Your response will be
read aloud by a text-to-speech engine, so never use ellipses since the
engine will not know how to pronounce them." Why does the rewrite work
better?

### Options

- A) Longer instructions receive proportionally more attention, so adding any extra sentence raises compliance
- B) The phrase "text-to-speech" switches the model into a dedicated audio mode that has its own output rules
- C) The model can generalize from the stated reason and also avoid other things a speech engine cannot say
- D) The word "never" now appears twice, which promotes the rule from a soft hint to a hard constraint

### Answer

C

### Why

Giving the motivation behind an instruction lets the model reason about the
goal instead of pattern-matching one banned token. The guide's point is that
the model generalizes from the explanation, so it also avoids, for example,
symbols or layouts that read badly aloud.

### Why not

- A) Length is not the mechanism; an irrelevant extra sentence adds nothing.
- B) There is no hidden mode switch triggered by keywords; the text is just
  context the model reasons over.
- D) Repetition is not a constraint system; nothing in a prompt becomes a
  hard guarantee by being repeated.

## agentic-engineering-L1-01-prompt-structure-basics-q03

```yaml
id: agentic-engineering-L1-01-prompt-structure-basics-q03
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-01-prompt-structure-basics
format: cloze-config
difficulty: 1
tags: [system-prompt, role-prompting, messages-api]
source: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the Messages API call so the role sentence is sent as the system
prompt rather than as a user turn.

### Config

```python
message = client.messages.create(
    model=MODEL,
    max_tokens=1024,
    ____="You are a helpful coding assistant specializing in Python.",
    messages=[
        {"role": "user", "content": "How do I sort a list of dictionaries by key?"}
    ],
)
```

### Answer

`system`

### Why

In the Messages API the system prompt is the top-level `system` parameter,
not a message with a `system` role inside `messages`. Setting a role there
frames every turn of the conversation; the guide notes that even a single
role sentence measurably focuses behavior and tone.

## agentic-engineering-L1-01-prompt-structure-basics-q04

```yaml
id: agentic-engineering-L1-01-prompt-structure-basics-q04
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-01-prompt-structure-basics
format: mcq
difficulty: 1
tags: [xml-tags, prompt-structure]
source: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
last-verified: 2026-09-26
status: verified
```

### Stem

Your prompt mixes instructions, a pasted contract, two example answers, and
the user's question. Why wrap each part in its own XML tag such as
`<instructions>`, `<contract>`, `<example>`?

### Options

- A) The API validates the tags and rejects prompts whose tags are unbalanced or misnamed
- B) Tagged sections are cached separately, so a changed contract does not invalidate the rest
- C) Each kind of content becomes unambiguous, so the model does not mistake data for instructions
- D) Tag names are reserved keywords that switch on specialized parsing modes inside the model itself

### Answer

C

### Why

XML tags are plain text; their value is that they delimit content types so
the model can tell an instruction from a document or an example. The guide
recommends consistent, descriptive tag names and nesting where content has
a natural hierarchy.

### Why not

- A) The API does not parse or validate tags inside prompt text.
- B) Prompt caching works on request prefixes and explicit breakpoints, not
  on XML sections.
- D) There is no reserved tag vocabulary; any consistent, descriptive name
  works.

## agentic-engineering-L1-01-prompt-structure-basics-q05

```yaml
id: agentic-engineering-L1-01-prompt-structure-basics-q05
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-01-prompt-structure-basics
format: what-breaks
difficulty: 2
tags: [few-shot, examples, diversity]
source: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
last-verified: 2026-09-26
status: verified
```

### Stem

A support-reply prompt includes three examples. What is the most likely
side effect?

### Scenario

All three example replies happen to be two sentences long, open with
"Thanks for reaching out", and cover password resets. Real tickets range
from billing disputes to multi-step outages.

### Options

- A) The model refuses tickets outside password resets, because examples define the allowed scope
- B) The model averages the examples into a single canned reply and returns it verbatim for every ticket
- C) The model ignores the examples, since three is below the minimum count needed to have any effect
- D) The model copies the unintended patterns: short, formulaic openings even where a ticket needs detail

### Answer

D

### Why

Examples are one of the most reliable ways to steer format and tone, which
is exactly why accidental regularities leak into output. The guide asks for
relevant, diverse examples that cover edge cases and vary enough that the
model does not pick up unintended patterns (3–5 is the recommended range).

### Why not

- A) Examples steer style and format; they are not a scope allowlist.
- B) Overfitting to examples shows up as imitation of their traits, not a
  single verbatim reply.
- C) Three is inside the recommended 3–5 range; the problem is sameness,
  not count.

## agentic-engineering-L1-01-prompt-structure-basics-q06

```yaml
id: agentic-engineering-L1-01-prompt-structure-basics-q06
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-01-prompt-structure-basics
format: debug-snippet
difficulty: 2
tags: [long-context, prompt-ordering]
source: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
last-verified: 2026-09-26
status: verified
```

### Stem

This prompt answers questions about a 40,000-token contract, and answer
quality is poor on multi-clause questions. What change does the guide
recommend first?

### Code

```python
prompt = f"""Answer the question using the contract below.
Question: {question}
Cite the clause numbers you rely on.

<contract>
{contract_text}
</contract>"""
```

### Options

- A) Split the contract into 40 requests of 1,000 tokens each and concatenate the 40 answers at the end
- B) Move the question and instructions to the end, after the contract, so longform data sits at the top
- C) Repeat the question every 5,000 tokens inside the contract so it is never far from any clause
- D) Remove the XML tags, because tags around long documents cost tokens that could hold more contract

### Answer

B

### Why

For inputs of roughly 20k+ tokens the guide says to place long documents
near the top and put the query, instructions, and examples after them;
the guide notes that queries at the end can improve response quality by up
to 30 percent in tests, especially with complex, multidocument inputs.

### Why not

- A) Independent chunks lose cross-clause context, so multi-clause
  questions get worse, and merging 40 partial answers is its own problem.
- C) Interleaving the question into the data corrupts the document the
  model must quote from.
- D) Tags help the model separate document from instructions; their token
  cost is negligible.

## agentic-engineering-L1-01-prompt-structure-basics-q07

```yaml
id: agentic-engineering-L1-01-prompt-structure-basics-q07
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-01-prompt-structure-basics
format: mcq
difficulty: 2
tags: [output-format, positive-instructions]
source: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
last-verified: 2026-09-26
status: verified
```

### Stem

Replies keep coming back full of markdown bullets even though the prompt
says "Do not use markdown in your response." Which rewrite follows the
guide's advice?

### Options

- A) "Your response should be composed of smoothly flowing prose paragraphs."
- B) "IMPORTANT: absolutely no markdown, bullets, or headers, under any circumstances."
- C) "Do not use markdown. Do not use bullets. Do not use headers. Do not use lists."
- D) "If you use markdown the response will be rejected and you will have to try again."

### Answer

A

### Why

The guide's first formatting technique is to tell the model what to do
instead of what not to do: describing the target shape gives it something
to produce, while a prohibition only removes one option. Matching your own
prompt style to the desired output (less markdown in the prompt) helps too.

### Why not

- B) Escalating emphasis restates the prohibition louder; it still names
  no target format.
- C) A longer list of bans is still only bans.
- D) Threats describe a consequence the model cannot observe; they do not
  describe the desired output.

## agentic-engineering-L1-01-prompt-structure-basics-q08

```yaml
id: agentic-engineering-L1-01-prompt-structure-basics-q08
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-01-prompt-structure-basics
format: debug-snippet
difficulty: 2
tags: [few-shot, xml-tags, examples]
source: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
last-verified: 2026-09-26
status: verified
```

### Stem

The model sometimes summarizes the example ticket instead of the real one.
What is the fix?

### Code

```python
prompt = f"""Summarize the ticket in one sentence.
Ticket: Printer on floor 3 jams on every duplex job since Monday.
Summary: Floor-3 printer jams on duplex jobs since Monday.
Ticket: {ticket_text}
Summary:"""
```

### Options

- A) Wrap the example in `<example>` tags and the real input in its own tag, so the two cannot be confused
- B) Delete the example, since a single example makes the model copy it and zero examples are always better
- C) Add three more examples in the same unlabeled `Ticket:`/`Summary:` format so the pattern is stronger
- D) Put the real ticket first and the example last, because the model always summarizes the first ticket

### Answer

A

### Why

With no delimiters, the example and the real input look identical, so the
model has to guess which one is the task. The guide says to wrap examples
in `<example>` tags (several in `<examples>`) precisely so the model can
distinguish them from instructions and input.

### Why not

- B) Examples are among the most reliable steering tools; the defect is the
  missing boundary, not the example.
- C) More unlabeled look-alikes make the ambiguity worse.
- D) There is no "first ticket wins" rule; reordering keeps both
  indistinguishable.

## agentic-engineering-L1-01-prompt-structure-basics-q09

```yaml
id: agentic-engineering-L1-01-prompt-structure-basics-q09
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-01-prompt-structure-basics
format: cloze-config
difficulty: 2
tags: [multi-document, xml-tags, citations]
source: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
last-verified: 2026-09-26
status: verified
```

### Stem

You want answers to name which file each fact came from. Complete the
metadata subtag the guide recommends inside each document.

### Config

```xml
<documents>
  <document index="1">
    <____>annual_report_2023.pdf</____>
    <document_content>
      {{ANNUAL_REPORT}}
    </document_content>
  </document>
</documents>
```

### Answer

`source` (the same name opens and closes the tag)

### Why

Giving each document its content and its metadata in separate subtags lets
the model attribute statements to a specific file. The guide's multi-document
structure pairs `<document_content>` with a `<source>` subtag for exactly
this purpose.

## agentic-engineering-L1-01-prompt-structure-basics-q10

```yaml
id: agentic-engineering-L1-01-prompt-structure-basics-q10
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-01-prompt-structure-basics
format: order-steps
difficulty: 2
tags: [prompt-workflow, success-criteria, evals]
source: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/overview
last-verified: 2026-09-26
status: verified
```

### Stem

Put these steps for starting a new prompt-engineering task in the order the
prompt-engineering overview prescribes.

### Steps

- A) Write a first draft prompt
- B) Define the success criteria for the use case
- C) Iterate on the prompt, measuring each change against the tests
- D) Build a way to test outputs empirically against those criteria

### Answer

B, D, A, C

### Why

The overview assumes three things before any prompt engineering: clear
success criteria, a way to test against them empirically, and a first
draft. Without the first two, "improving" a prompt is guesswork, because
there is nothing to measure a change against.

## agentic-engineering-L1-01-prompt-structure-basics-q11

```yaml
id: agentic-engineering-L1-01-prompt-structure-basics-q11
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-01-prompt-structure-basics
format: mcq
difficulty: 2
tags: [long-context, quote-grounding]
source: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
last-verified: 2026-09-26
status: verified
```

### Stem

A diagnostic assistant reads three long patient files and must reason only
from what they contain. Which prompt technique does the guide recommend for
this kind of long-document task?

### Options

- A) Ask for the final answer first and the supporting evidence afterwards, to keep responses short
- B) Summarize each file down to one paragraph before sending it, so less text competes for attention
- C) Raise max_tokens so the model has enough room to read all three files before it begins answering
- D) Ask the model to first extract the relevant quotes into tags, then answer based on those quotes

### Answer

D

### Why

Quote-first prompting makes the model locate the relevant passages before
reasoning, which keeps it focused on the actual text and ignores the rest of
the document. The same technique appears in the hallucination-reduction
guidance as grounding in direct quotes.

### Why not

- A) Evidence written after the answer is rationalization, not grounding.
- B) Pre-summarizing throws away detail the diagnosis may need, and a
  summary can itself drop or distort facts.
- C) `max_tokens` caps the output length; it has nothing to do with how the
  input is read.

## agentic-engineering-L1-01-prompt-structure-basics-q12

```yaml
id: agentic-engineering-L1-01-prompt-structure-basics-q12
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-01-prompt-structure-basics
format: debug-snippet
difficulty: 2
tags: [explicit-instructions, tool-use, action]
source: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
last-verified: 2026-09-26
status: verified
```

### Stem

An editing agent has file-write tools, but on this request it only replies
with a list of ideas and changes nothing. What is the most likely cause?

### Code

```text
user: Can you suggest some changes to improve the performance of
      parse_invoice() in billing/parse.py?
```

### Options

- A) The file-write tool needs `tool_choice` set to `none` before the model is allowed to modify files
- B) The model cannot edit Python unless the system prompt names Python as its specialty language
- C) The request asks for suggestions, and the model followed it literally instead of making edits
- D) Performance work is always refused by default, because it risks changing observable behavior

### Answer

C

### Why

Recent models follow instructions precisely: "suggest some changes" is a
request for suggestions. The guide's fix is to be explicit ("Change this
function to improve its performance"), or to set a default-to-action policy
in the system prompt if edits should be the norm.

### Why not

- A) `tool_choice: none` prevents tool use entirely; it is the opposite of
  what editing needs.
- B) A role sentence focuses tone and expertise; it is not a permission
  gate for languages.
- D) There is no blanket refusal of performance work; the output matched
  the wording of the request.
