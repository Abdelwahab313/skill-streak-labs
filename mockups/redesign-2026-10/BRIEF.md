# SkillStreak: design brief

You own the design. This brief says what the product is and does; it says
nothing about how it should look. There is no reference design, and no colour,
font or style is preferred. Choose the direction yourself from what is current
and right for this product. If you explore several directions, deliver one.

## The product

SkillStreak is a daily spaced-repetition app for building and keeping any
skill. A learner answers one short session of up to 12 cards a day, about five
minutes. A scheduler (FSRS) decides which cards come back and when, so skills
stay sharp for years instead of being learned once and forgotten.

- **Who it is for:** anyone working on a skill. The first users are working
  software engineers, but the design must fit any skill (Kubernetes, Spanish,
  First Aid) without change.
- **What it promises:** every question is written and verified by humans, not
  generated. The product must never read as AI-generated or templated; its
  credibility rests on that.
- **Launch content:** 12 tracks (agentic engineering, AI fundamentals,
  algorithms, AWS, data-intensive systems, Go, Kubernetes, Linux, NestJS,
  Postgres, Rust, system design), 4,417 cards. Many cards contain code,
  configs or shell commands.
- **Clients:** iOS app, Android app, web app, and an Android home-screen
  widget. One learner is one learner across all of them.

## Words

- **Skill:** what the learner wants to get better at.
- **Track:** the verified lessons and questions for one skill.
- **Goal:** chosen per skill: **Learn** (new to me), **Refresh** (knew it
  once, decayed), **Polish** (use it daily, keep it sharp).
- **Daily session:** the day's set of up to 12 cards; due reviews first, then
  new cards. A new day starts at local midnight.
- **Appearance:** **Dark** or **Light** (a grey canvas, not white). Follows the
  device setting unless the learner picks one in Profile.

## How it works today

You may change any of this. List every change in deliverable 5.

1. **Onboarding:** the learner picks 1 to 3 tracks and a goal for each, then
   lands on the first card. No account is needed.
2. **Card:** the learner answers, presses Check, and sees the verdict at once,
   with an explanation. Then Next.
3. **Done:** a summary of the session (time, accuracy), the streak, and when
   the next session opens.
4. **Streak:** consecutive local days with a finished session. Freezes are
   earned and cover a missed day.
5. **Reminder:** one daily push at a time the learner sets.
6. **Widget:** shows how many cards are left today, or that today is done.
7. **Two "coming soon" offers** ("Pro" and "Bring your team"), shown only on
   Done after the third finished day. A tap offers an invite field. No price is
   ever shown.
8. **Optional work email** after sign-in; only its domain is kept.
9. **Accounts are optional.** Sign-in (Apple, Google, or an emailed code)
   backs up progress. If the device and the account both have progress, the
   learner picks which one to keep.

### Card inputs

| Input | Formats | How the learner answers |
| --- | --- | --- |
| options | mcq, what-breaks, debug-snippet, predict-output | pick one option, then Check |
| typed | fill-blank, cloze-config | type the answer; if auto-grading marks it wrong, "I was right" overrules it |
| reveal | predict-output, command-recall | think, show the answer, then grade yourself: "I knew it" or "I didn't" |
| order | order-steps | place the steps in order, with undo |

The explanation after a verdict has up to five parts: Why, Why not (per wrong
option), Handle, Deeper, Probe. Real examples are in Appendix A.

## Screens and states

Design every screen in every state below. "n/a" states do not exist.

| Screen | States to design |
| --- | --- |
| Onboarding | pick tracks; set goals; continue disabled until a pick; confirm disabled until every pick has a goal; a 4th pick refused with the cap message |
| Card (session) | each of the 4 inputs: answering, Check disabled (incomplete), checked-correct, checked-wrong, explanation open; typed-wrong with "I was right"; reveal before and after |
| Done | first done day; streak extended today; already done today (no new tick); streak restarted; freeze earned; with a "coming soon" offer; offer invite field (empty, prefilled, invalid email); offer sent |
| Nothing due | nothing due today, with when the next session opens |
| Profile | streak line, 7-day week row (done, freeze, missed, empty, today pending, future), tracks, account (signed in / out), appearance (System / Dark / Light), reminder (on with time, off, notification permission denied), privacy |
| Tracks | active tracks with goals; add list; remove disabled at 1 track; add list replaced by the cap message at 3; note that changes apply tomorrow |
| Sign in | choose method; code sent; each error (social failed, code not sent, wrong code, server down); busy |
| Keep which | both sides with progress; one side empty; error; busy |
| Account | signed in as; work email row; sign out; sign out offline with unsynced count and "sign out anyway"; delete account confirm; each error |
| Work email | empty; prefilled; malformed address; free-mail address refused; opened from Account |
| Every day screen | "update required" notice (mobile); "reload" notice (web) |
| Web only | first visit loading the tracks; first visit offline; API error with nothing cached; unsupported browser; second tab open |
| Widget (4×1) | no data yet; not onboarded; N cards due (and 1 due); done; nothing due; new day pending |

The daily loop works fully offline: no screen in it ever waits on the network.

## Constraints

- Text contrast at least 4.5:1 in both appearances.
- Respect reduced-motion settings.
- One-handed use on a 360-wide phone; the longest code block in the bank
  (Appendix A) must stay readable.
- No leaderboards, social features, payments, prices, or AI chat in this
  release.
- Later, not now: a learner may ask in a chat for any topic and get questions
  on it, and an AI agent may deliver sessions inside chat tools. Don't assume
  the catalogue stays small or that the app screens are the only way in.

## Deliverables

1. **Tokens as JSON** for both appearances: colours, type scale, spacing,
   radii, motion durations. Name them as you like.
2. **Copy** for every key in Appendix B, as a key-to-string map. Add keys if
   your design needs them.
3. **Every screen in every state** above, both appearances, at phone 360×800
   and web 1280. The widget at 4×1.
4. **Every card input filled with the real cards** in Appendix A, including
   the longest code block. Add one Spanish card and one First Aid card of your
   own in the same formats, to show the design fits any skill. No placeholder
   text.
5. **Mechanics changes** as a separate list. For each: the screen, what
   happens today, what you propose, and why.
6. **Motion spec** as numbers: duration, easing, and where each is used.

## Appendix A: real cards from the bank

One card per format and input type, plus the card with the longest code block. Render these, not placeholder text.

#### mcq (input: options, track: agentic-engineering)

Anthropic's prompting guide gives a "golden rule" test to run on a prompt before you ship it. What is the test?

A. Run the prompt several times at temperature 0 and confirm that the output is identical on every run
B. Show it to a colleague with minimal context on the task; if they would be confused, the model will be too
C. Count its tokens and trim it until it fits comfortably under a tenth of the model's context window
D. Rewrite each instruction in capital letters so the model cannot mistake any of them for optional guidance

**Answer:** B

**Why:** The model starts every request with no knowledge of your project, so a prompt that relies on unstated context fails the same way a terse ticket fails a new hire. Reading it through the eyes of an uninformed colleague surfaces the missing context, format, and constraints before the model trips on them.

**Why not:**
- A) Determinism tests repeatability, not clarity; an ambiguous prompt can be ambiguous identically every time.
- C) The "shorter is always better" belief: a clear prompt is often longer, because it spells out what a short one leaves implicit.
- D) Shouting instructions is a known anti-pattern; the same guide warns that aggressive "CRITICAL / MUST" language makes recent models overtrigger.

#### cloze-config (input: typed, track: agentic-engineering)

Complete the Messages API call so the role sentence is sent as the system prompt rather than as a user turn.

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

**Answer:** `system`
Accepted typed answers: `system`

**Why:** In the Messages API the system prompt is the top-level `system` parameter, not a message with a `system` role inside `messages`. Setting a role there frames every turn of the conversation; the guide notes that even a single role sentence measurably focuses behavior and tone.

#### what-breaks (input: options, track: agentic-engineering)

A support-reply prompt includes three examples. What is the most likely side effect?

All three example replies happen to be two sentences long, open with "Thanks for reaching out", and cover password resets. Real tickets range from billing disputes to multi-step outages.

A. The model refuses tickets outside password resets, because examples define the allowed scope
B. The model averages the examples into a single canned reply and returns it verbatim for every ticket
C. The model ignores the examples, since three is below the minimum count needed to have any effect
D. The model copies the unintended patterns: short, formulaic openings even where a ticket needs detail

**Answer:** D

**Why:** Examples are one of the most reliable ways to steer format and tone, which is exactly why accidental regularities leak into output. The guide asks for relevant, diverse examples that cover edge cases and vary enough that the model does not pick up unintended patterns (3–5 is the recommended range).

**Why not:**
- A) Examples steer style and format; they are not a scope allowlist.
- B) Overfitting to examples shows up as imitation of their traits, not a single verbatim reply.
- C) Three is inside the recommended 3–5 range; the problem is sameness, not count.

#### debug-snippet (input: options, track: agentic-engineering)

This prompt answers questions about a 40,000-token contract, and answer quality is poor on multi-clause questions. What change does the guide recommend first?

```python
prompt = f"""Answer the question using the contract below.
Question: {question}
Cite the clause numbers you rely on.

<contract>
{contract_text}
</contract>"""
```

A. Split the contract into 40 requests of 1,000 tokens each and concatenate the 40 answers at the end
B. Move the question and instructions to the end, after the contract, so longform data sits at the top
C. Repeat the question every 5,000 tokens inside the contract so it is never far from any clause
D. Remove the XML tags, because tags around long documents cost tokens that could hold more contract

**Answer:** B

**Why:** For inputs of roughly 20k+ tokens the guide says to place long documents near the top and put the query, instructions, and examples after them; the guide notes that queries at the end can improve response quality by up to 30 percent in tests, especially with complex, multidocument inputs.

**Why not:**
- A) Independent chunks lose cross-clause context, so multi-clause questions get worse, and merging 40 partial answers is its own problem.
- C) Interleaving the question into the data corrupts the document the model must quote from.
- D) Tags help the model separate document from instructions; their token cost is negligible.

#### order-steps (input: order, track: agentic-engineering)

Put these steps for starting a new prompt-engineering task in the order the prompt-engineering overview prescribes.

A. Write a first draft prompt
B. Define the success criteria for the use case
C. Iterate on the prompt, measuring each change against the tests
D. Build a way to test outputs empirically against those criteria

**Answer:** B, D, A, C

**Why:** The overview assumes three things before any prompt engineering: clear success criteria, a way to test against them empirically, and a first draft. Without the first two, "improving" a prompt is guesswork, because there is nothing to measure a change against.

#### predict-output (input: reveal, track: agentic-engineering)

Each request resends the whole conversation so far. Each of four turns adds 1,000 tokens of history. What does the script print: the total input tokens sent across the four requests?

```python
history_tokens = 0
sent = []
for turn_tokens in [1000, 1000, 1000, 1000]:
    history_tokens += turn_tokens
    sent.append(history_tokens)
print(sum(sent))
```

**Answer:** `10000`

**Why:** Every input phase contains all previous history plus the new message, so the requests carry 1,000, 2,000, 3,000 and 4,000 tokens: 10,000 in total, not 4,000. Cumulative input grows quadratically with turn count, which is why long agent sessions get expensive and slow well before the window is full.

#### fill-blank (input: typed, track: agentic-engineering)

Fill the blank with the `stop_reason` value that means "the model wants you to run one or more client tools".

```python
if response.stop_reason == "____":
    results = [run_tool(b) for b in response.content if b.type == "tool_use"]
```

**Answer:** `tool_use`
Accepted typed answers: `tool_use`

**Why:** When the model calls client tools, the response has `stop_reason: "tool_use"` and one or more `tool_use` content blocks. Other values (`end_turn`, `max_tokens`, `stop_sequence`, `refusal`, …) mean there is nothing for your code to execute this turn.

#### predict-output (input: options, track: agentic-engineering)

The model sent `units` instead of `unit`. What does the validator report? (`jsonschema` 4.26, Python 3.12)

```python
from jsonschema import Draft202012Validator
schema = {
    "type": "object",
    "properties": {
        "location": {"type": "string"},
        "unit": {"type": "string", "enum": ["celsius", "fahrenheit"]},
    },
    "required": ["location"],
    "additionalProperties": False,
}
for err in Draft202012Validator(schema).iter_errors({"location": "Oslo", "units": "celsius"}):
    print(err.message)
```

A. No output: unknown keys are ignored, so the instance is valid as sent
B. `Additional properties are not allowed ('units' was unexpected)`
C. `'unit' is a required property`
D. `'units' is not one of ['celsius', 'fahrenheit']`

**Answer:** B

**Why:** `additionalProperties: false` rejects any key not declared in `properties`, so the typo surfaces as one explicit error. `unit` is not in `required`, so its absence is not an error. Without `additionalProperties: false` the call would pass silently and run with the default unit, which is the bug you actually want to catch.

**Why not:**
- A) Ignoring unknown keys is JSON Schema's default, which this schema turned off.
- C) Only `location` is required; an optional field may be absent.
- D) `enum` applies to the declared `unit` property, not to an undeclared key.

#### command-recall (input: reveal, track: aws-cloud)

Which AWS CLI command lists the Regions that are enabled for your account?

**Answer:** `aws ec2 describe-regions` (accepted: with `--all-regions` to include Regions disabled by default)

**Why:** `describe-regions` returns the Regions enabled for the calling account; the `--all-regions` flag widens it to every Region including opt-in Regions not yet enabled. Newer Regions (post March 2019) must be explicitly enabled before they appear without the flag.

#### Longest code block in the bank

#### debug-snippet (input: options, track: linux)

A migration writer is hammering this volume as you run `iostat -x 1 2 vdb`, yet the first report shows a near-idle 78.2 w/s. What is the first report actually showing?

```
avg-cpu:  %user   %nice %system %iowait  %steal   %idle
           0.28    0.00    0.27    0.25    0.00   99.20

Device            r/s     rkB/s   rrqm/s  %rrqm r_await rareq-sz     w/s     wkB/s   wrqm/s  %wrqm w_await wareq-sz     d/s     dkB/s   drqm/s  %drqm d_await dareq-sz     f/s f_await  aqu-sz  %util
vdb              3.24     73.27     0.01   0.27    0.04    22.61   78.22   3086.23   107.75  57.94    0.10    39.45    0.05  93077.70     0.00   0.00    0.00 1906316.00   51.57    0.11    0.01   0.74


avg-cpu:  %user   %nice %system %iowait  %steal   %idle
           0.00    0.00    4.15   20.21    0.00   75.65

Device            r/s     rkB/s   rrqm/s  %rrqm r_await rareq-sz     w/s     wkB/s   wrqm/s  %wrqm w_await wareq-sz     d/s     dkB/s   drqm/s  %drqm d_await dareq-sz     f/s f_await  aqu-sz  %util
vdb              0.00      0.00     0.00   0.00    0.00     0.00 10827.00 144344.00 14432.00  57.14    0.08    13.33    0.00      0.00     0.00   0.00    0.00     0.00 7219.00    0.08    1.38  76.40
```

A. Averages over everything since the system booted — one minute of burst drowns in that history
B. The first full 1-second interval, which landed between two of the writer's commit bursts
C. Only requests already in the device queue when iostat started; later arrivals count in report two
D. Startup noise — without -y, iostat prints an uninitialized first sample you are meant to discard

**Answer:** A

**Why:** The man page: the first report generated by iostat provides statistics covering the time since the system was booted; each subsequent report covers the interval since the previous one. The burst is real — report two shows 10,827 w/s at 76% util — but the since-boot average dilutes it to near-invisibility. Taking report one as "now" is the classic misread.

**Why not:**
- B) Interval accounting only begins with the second report; the first is never a 1-second window.
- C) iostat reads cumulative counters from /proc/diskstats; there is no queue-snapshot semantic.
- D) The first report is well-defined since-boot data, which is exactly why `-y` exists to omit it — not garbage.

## Appendix B: copy key inventory

Every learner-facing string key. The value is what the key means today; rewrite every one. `{x}` are placeholders. New keys are allowed.

| Key | Means today |
| --- | --- |
| `verdict.pass` | correct |
| `verdict.fail` | incorrect |
| `action.check` | Check |
| `action.next` | Next |
| `action.undo` | Undo |
| `action.reveal` | Show answer |
| `action.pass` | I knew it |
| `action.fail` | I didn't |
| `action.overrule` | I was right |
| `action.continue` | Continue |
| `action.startSession` | Start today's session |
| `action.back` | Back |
| `action.signIn` | Sign in |
| `action.sendCode` | Send code |
| `action.notNow` | Not now |
| `action.signOut` | Sign out |
| `action.signOutAnyway` | Sign out anyway |
| `action.deleteAccount` | Delete account |
| `action.deleteEverything` | Delete everything |
| `action.keepAccount` | Keep my account |
| `action.remove` | Remove |
| `section.why` | Why |
| `section.whyNot` | Why not |
| `section.handle` | Handle |
| `section.deeper` | Deeper |
| `section.probe` | Probe |
| `done.seal` | Done |
| `done.summary` | {time} · {accuracy}% accuracy |
| `done.today` | Done for today |
| `done.next` | Next session opens at {time} |
| `done.nothing` | Nothing due today |
| `onboarding.pick` | Pick your tracks |
| `onboarding.goals` | Set a goal for each |
| `onboarding.cap` | Up to {n} tracks |
| `onboarding.haveAccount` | Have an account? Sign in |
| `goal.learn` | Learn |
| `goal.refresh` | Refresh |
| `goal.polish` | Polish |
| `goal.learnMeaning` | new to me |
| `goal.refreshMeaning` | knew it once, decayed |
| `goal.polishMeaning` | use it daily, keep it sharp |
| `profile.title` | Profile |
| `profile.tracks` | Tracks |
| `profile.tracksSub` | Skills and goals |
| `profile.account` | Account |
| `profile.accountSub` | Sign in to back up your progress |
| `profile.privacy` | Privacy |
| `tracks.title` | Tracks |
| `tracks.add` | Add a track |
| `tracks.cap` | {n} of {n} active — remove one to add another |
| `tracks.note` | Changes apply from tomorrow's session |
| `signin.title` | Keep your progress safe |
| `signin.sub` | An account backs up your progress and moves it to a new phone |
| `signin.subWeb` | An account backs up your progress and moves it to another browser or device |
| `signin.apple` | Continue with Apple |
| `signin.google` | Continue with Google |
| `signin.orEmail` | or by email |
| `signin.codeSent` | Code sent to {email} |
| `signin.codePlaceholder` | 6-digit code |
| `signin.otherEmail` | Use another email |
| `signin.errSocial` | Sign-in failed, try again |
| `signin.errSend` | Could not send the code, check the address |
| `signin.errCode` | That code did not work, check it or send a new one |
| `signin.errServer` | The server did not answer, send a new code and try again |
| `keep.title` | Which progress do you keep? |
| `keep.sub` | This phone and your account both have progress. The one you don't pick is replaced. |
| `keep.subWeb` | This browser and your account both have progress. The one you don't pick is replaced. |
| `keep.phone` | This phone |
| `keep.browser` | This browser |
| `keep.account` | The account |
| `keep.days` | {n} {unit} done |
| `keep.day` | day |
| `keep.dayPlural` | days |
| `keep.noTracks` | No tracks |
| `keep.err` | The server did not answer, nothing was changed, try again |
| `account.title` | Account |
| `account.signedInAs` | Signed in as |
| `account.unsynced` | {n} {unit} not backed up yet. They stay on this phone and upload when you sign in again. |
| `account.unsyncedWeb` | {n} {unit} not backed up yet. They stay in this browser and upload when you sign in again. |
| `account.changeIs` | change is |
| `account.changesAre` | changes are |
| `account.deleteWarn` | This deletes your account and all its progress on the server and on this phone. It cannot be undone. |
| `account.deleteWarnWeb` | This deletes your account and all its progress on the server and in this browser. It cannot be undone. |
| `account.errSignOut` | Could not sign out, try again |
| `account.errDelete` | The account was not deleted, nothing on this phone changed, try again |
| `account.errDeleteWeb` | The account was not deleted, nothing in this browser changed, try again |
| `notice.update` | Update the app to keep your progress backed up |
| `avatar.glyph` | ○ |
| `glyph.back` | ‹ |
| `glyph.forward` | › |
| `glyph.diffMinus` | − |
| `glyph.diffPlus` | + |
| `glyph.rankEmpty` | · |
| `glyph.bullet` | • |
| `glyph.add` | + |
| `glyph.collapse` | − |
| `field.answerPlaceholder` | Your answer |
| `field.emailPlaceholder` | you@example.com |
| `door.pro.title` | Pro |
| `door.pro.body` | More than 3 tracks at once, full history, a review forecast |
| `door.team.title` | Bring your team |
| `door.team.body` | Seats for your team, shared tracks, a view of where the team is sharp |
| `door.more` | Tell me more |
| `door.soon` | Coming soon — want an invite? |
| `door.invite` | Invite me |
| `door.sent` | Thanks — we'll email {email} |
| `door.hide` | Don't show these again |
| `field.errEmail` | That doesn't look like an email |
| `work.title` | Work email? |
| `work.reason` | Optional. We keep only the domain, to see which teams use SkillStreak. |
| `work.placeholder` | you@company.com |
| `work.save` | Save |
| `work.skip` | Skip |
| `work.errFree` | That looks like a personal address — a work one, if you have it |
| `account.work` | Work email |
| `account.workNone` | None |
| `content.loading` | Loading {tracks} |
| `content.offlineFirst` | The first visit needs a connection |
| `content.err` | Could not load the content |
| `content.pending` | Content pending |
| `action.retry` | Retry |
| `action.reload` | Reload |
| `notice.reload` | Reload to keep your progress backed up |
| `guard.headers` | This page was served without the headers it needs, so progress cannot be stored |
| `guard.browser` | This browser cannot store your progress. Use a current Chrome, Edge, Firefox or Safari |
| `guard.otherTab` | SkillStreak is open in another tab |
| `signin.callback` | Signing in |
| `streak.uptime` | {days}-day streak |
| `streak.none` | No streak yet |
| `streak.longest` | Best {days} days |
| `streak.restarts` | {n} restarts |
| `streak.restarted` | Streak started over |
| `streak.freezes` | Freezes: {n} |
| `streak.earned` | Freeze earned |
| `streak.week` | This week |
| `streak.cell.done` | Done |
| `streak.cell.freeze` | Freeze |
| `streak.cell.missed` | Missed day |
| `streak.cell.empty` | Nothing due |
| `streak.cell.today` | Today |
| `streak.cell.future` | Upcoming |
| `streak.cell.none` | Before you started |
| `reminder.label` | Daily reminder |
| `reminder.on` | On |
| `reminder.off` | Off |
| `reminder.earlier` | 15 minutes earlier |
| `reminder.later` | 15 minutes later |
| `reminder.denied` | Notifications are off in system settings |
| `reminder.settings` | Open settings |
| `reminder.title` | Time for today's review |
| `reminder.body` | Your cards for today are ready |
| `widget.title` | SkillStreak |
| `widget.due` | {n} cards due |
| `widget.dueOne` | 1 card due |
| `widget.done` | Done for today |
| `widget.nothing` | Nothing due today |
| `widget.pending` | Today's session is ready |
| `widget.none` | Open to start |
| `widget.streak` | {n}-day streak |
