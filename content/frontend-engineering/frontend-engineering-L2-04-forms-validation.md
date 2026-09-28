---
lesson: frontend-engineering-L2-04-forms-validation
title: Forms & validation
skill: frontend-engineering
track: rendering-state
level: L2
status: verified
version-pin: "React 19.3.0, react-dom 19.3.0, @testing-library/react 16.3.3, @testing-library/user-event 14.6.7, vitest 5.0.2, jsdom 30.1.1, Node v22.22.3 — npm, 2026-09-28 (code items); HTML concepts unpinned"
question-count: 12
updated: 2026-09-28
---

## frontend-engineering-L2-04-forms-validation-q01

```yaml
id: frontend-engineering-L2-04-forms-validation-q01
format: mcq
difficulty: 2
tags: [client-validation, server-validation, defense-in-depth]
source: https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Forms/Form_validation
last-verified: 2026-09-28
status: verified
```

### Stem

The signup form's rules are: email required and well-formed, password at
least 12 characters, display name at most 40. A teammate proposes
enforcing them "once, in the HTML, so we don't duplicate logic". Pick
where the rules run.

Constraints: the same API is also called by a mobile app and by partners;
users should learn about a bad value before a round trip; 2 devs.

### Options

- A) HTML constraint attributes on the inputs for instant feedback, and the same rules enforced again on the server
- B) HTML constraint attributes only, since the browser blocks submission of an invalid form
- C) Server-side rules only, returning field errors that the page renders after each submit
- D) A JavaScript schema run on every keystroke in place of the HTML attributes, with the server trusting the client

### Answer

A

### Why

MDN's form-validation guide gives both halves: client-side checks avoid
"a round trip to the server and then back to the client-side to tell the
user to fix their data", but "client-side validation should not be
considered an exhaustive security measure", because it "is too easy to
bypass". With a mobile app and partners calling the same API, the server
is the only place every caller passes through.

### Tradeoffs

- A) fits — accept: the rules exist twice and must be kept in step, with the server's version the one that counts.
- B) breaks at the first direct API call — the mobile app, a partner, or a user with DevTools sends whatever they like, and nothing checks it.
- C) wins when every rule depends on server data, such as uniqueness — here required, length and format are local checks, and the round trip is what users should not wait for.
- D) breaks at the same direct call as B — a client-only check, however elaborate, guards only the browser form.

## frontend-engineering-L2-04-forms-validation-q02

```yaml
id: frontend-engineering-L2-04-forms-validation-q02
format: predict-output
difficulty: 2
tags: [request-submit, constraint-validation, invalid-event]
source: https://developer.mozilla.org/en-US/docs/Web/API/HTMLFormElement/requestSubmit
last-verified: 2026-09-28
status: verified
```

### Stem

A teammate wires the custom "Create account" control to
`form.requestSubmit()` and expects the `submit` handler to run and do its
own checks. The script calls it with both required fields empty; what does
it print?

### Code

```js
import { JSDOM } from 'jsdom'

const dom = new JSDOM(`
<form id="signup">
  <input id="name" name="name" required>
  <input id="email" name="email" type="email" required>
  <button type="submit">Create account</button>
</form>`)
const { document } = dom.window
const form = document.getElementById('signup')
const log = []
form.addEventListener('submit', (e) => { log.push('submit event'); e.preventDefault() })
// invalid events do not bubble, so listen in the capture phase
form.addEventListener('invalid', (e) => log.push(`invalid event on #${e.target.id}`), true)

form.requestSubmit()
console.log(`empty fields, requestSubmit() -> [${log.join(', ')}]`)
```

### Options

- A) `[submit event]`
- B) `[invalid event on #name]`
- C) `[invalid event on #name, invalid event on #email]`
- D) `[invalid event on #name, invalid event on #email, submit event]`

### Answer

C

### Why

MDN: with `requestSubmit()` "the form's content is validated, and the form
is submitted only if validation succeeds", in contrast to `submit()`,
which "submits the form, but that's all it does" and raises no `submit`
event. Interactive validation checks every control, firing `invalid` on
each failing one, and then aborts, so the `submit` handler never runs;
after filling both fields the same call logged only `submit event`.

### Why not

- A) That is what `submit()` would skip to; `requestSubmit()` validates first.
- B) Validation does not stop at the first failure; each invalid control gets its event.
- D) A form with invalid controls is not submitted, so no `submit` event follows.

### Verified-output

```
empty fields, requestSubmit() -> [invalid event on #name, invalid event on #email]
filled fields, requestSubmit() -> [submit event]
```

Node v22.22.3, jsdom 30.1.1; the second line is the same form after
setting `name` to `Ana` and `email` to `ana@example.com`.

## frontend-engineering-L2-04-forms-validation-q03

```yaml
id: frontend-engineering-L2-04-forms-validation-q03
format: debug-snippet
difficulty: 2
tags: [controlled-input, on-change, read-only-field]
source: https://react.dev/reference/react-dom/components/input
last-verified: 2026-09-28
status: verified
```

### Stem

QA cannot type into the display-name field of the profile form. The
component and the output of a test that types "Ana" into it are below.
What is the defect?

### Code

```jsx
function Profile() {
  const [name] = useState('')
  return <input aria-label="name" value={name} />
}
```

```
typed "Ana"; input.value=""
You provided a `value` prop to a form field without an `onChange` handler. This will render a read-only field. If the field should be mutable use `defaultValue`. Otherwise, set either `onChange` or `readOnly`.
```

### Options

- A) jsdom cannot simulate typing into React-controlled inputs; the field works as expected in a real browser
- B) `value` controls the input and nothing updates the state, so React re-renders `''`; add `onChange` or use `defaultValue`
- C) The input has no `name` attribute, so the browser has nowhere to store what the user has typed
- D) `useState('')` re-runs on every render and resets the value to empty; move the initial value outside the component

### Answer

B

### Why

react.dev: when you pass `value`, "you must also pass an `onChange` handler
that updates the passed value"; a controlled input always shows the prop,
so each keystroke is overwritten by the unchanged state and the field
reads as read-only, which is what React's warning says. To let the DOM own
the value, pass `defaultValue` instead and read it on submit.

### Why not

- A) The behaviour is React's, not the test runner's: the warning text is React's own.
- C) `name` matters for form submission, not for whether typing is reflected.
- D) The `useState` argument is used only on the first render; state is not reset by re-renders.

### Verified-output

```
typed "Ana"; input.value=""
You provided a `value` prop to a form field without an `onChange` handler. This will render a read-only field. If the field should be mutable use `defaultValue`. Otherwise, set either `onChange` or `readOnly`.
```

React 19.3.0, @testing-library/react 16.3.3, @testing-library/user-event
14.6.7, vitest 5.0.2, jsdom 30.1.1, Node v22.22.3; `console.error` captured,
first line shown.

## frontend-engineering-L2-04-forms-validation-q04

```yaml
id: frontend-engineering-L2-04-forms-validation-q04
format: cloze-config
difficulty: 2
tags: [autocomplete, one-time-code, autofill]
source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/autocomplete
last-verified: 2026-09-28
status: verified
```

### Stem

The two-factor step asks for the 6-digit verification code sent by SMS,
and phones do not offer to fill it in. Fill in the `autocomplete` token
that names the field's purpose.

### Config

```html
<label for="code">Verification code</label>
<input id="code" name="code" inputmode="numeric" pattern="[0-9]{6}" autocomplete="____" required>
```

### Answer

`one-time-code`

### Why

MDN's token list defines `one-time-code` as "a one-time password (OTP) for
verifying user identity that is used as an additional factor in a sign-in
flow"; the token is how the browser or OS knows the field may be filled
from an incoming message. The same page warns against `autocomplete="off"`
as a substitute, since it "removes a feature that many users depend on".

## frontend-engineering-L2-04-forms-validation-q05

```yaml
id: frontend-engineering-L2-04-forms-validation-q05
format: what-breaks
difficulty: 2
tags: [error-messages, aria-describedby, aria-invalid]
source: https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-invalid
last-verified: 2026-09-28
status: verified
```

### Stem

On submit, the checkout form moves focus to the first invalid field and
renders a red error line under it. Pick how the error is exposed.

Constraints: WCAG 2.2 level AA; a screen-reader user must hear the error
when the field receives focus; the error text is already rendered in a
`<p id="email-error">`.

### Scenario

A screen-reader user submits, focus lands on the email field, and they
hear only "Email, edit text"; the error line is never announced.

### Options

- A) Add `aria-describedby="email-error"` and `aria-invalid="true"` to the field
- B) Move the error text into an `aria-live="polite"` summary region at the top of the form
- C) Put the error text into the field's `placeholder` so it is read with the field
- D) Make the field's border red and thicker so the invalid state is visible

### Answer

A

### Why

MDN: "If a value is determined to be invalid or out-of-range, set
`aria-invalid="true"` and tell the user there is an error"; the telling
is `aria-describedby`, which "lists the ids of the elements that describe
the object", so the error paragraph is read as the field's description
when it takes focus. That satisfies WCAG 3.3.1, which requires that "the
item that is in error is identified and the error is described to the user
in text".

### Tradeoffs

- A) fits — accept: the attributes must be added and removed with the error state, and the description is read only when the field is focused.
- B) wins when focus cannot move to the field, so a summary is how errors reach the user — here focus does move, and a summary at the top says nothing when the field itself is focused.
- C) breaks at the first keystroke — a placeholder disappears once the user types, and it is a name fallback, not a description.
- D) breaks at WCAG 1.4.1 — colour "is not used as the only visual means of conveying information", and a border is silent to a screen reader.

## frontend-engineering-L2-04-forms-validation-q06

```yaml
id: frontend-engineering-L2-04-forms-validation-q06
format: mcq
difficulty: 2
tags: [uncontrolled-inputs, form-data, controlled-inputs]
source: https://react.dev/reference/react-dom/components/form
last-verified: 2026-09-28
status: verified
```

### Stem

The settings page is one form with 40 fields, and the app only needs their
values when the user clicks Save. A teammate proposes 40 `useState` calls
with `onChange` handlers. Pick the approach.

Constraints: no field changes another field while typing; the form is
React 19; 1 dev, two days.

### Options

- A) A controlled input per field, each with its own `useState` and `onChange`
- B) One `useReducer` holding all 40 values, with every input controlled from that state
- C) A `ref` on each of the 40 inputs, read one by one inside the submit handler
- D) Uncontrolled inputs with `defaultValue`, read with `new FormData(form)` on submit

### Answer

D

### Why

react.dev's form reference reads submitted values "with `new
FormData(e.target)`, which collects every field by its name", and treats
controlling an input with state as the alternative for when the page
needs the value while typing. Nothing here reads a value before Save, so
the DOM can own the 40 values and the component re-renders on no
keystroke at all.

### Tradeoffs

- A) wins when fields format or validate each other as the user types — here they do not, and it is 40 state variables re-rendering the form per keystroke.
- B) wins when many fields interact and one reducer keeps the transitions in one place — here nothing interacts, and every input still re-renders on each change.
- C) breaks at the 41st field — each new input needs a ref declared, attached and read by hand, where `FormData` collects by `name` automatically.
- D) fits — accept: values are known only at submit, so any live check needs its own event listener, and each field needs a `name`.

## frontend-engineering-L2-04-forms-validation-q07

```yaml
id: frontend-engineering-L2-04-forms-validation-q07
format: order-steps
difficulty: 2
tags: [constraint-validation, submit-flow, invalid-event]
source: https://developer.mozilla.org/en-US/docs/Web/HTML/Guides/Constraint_validation
last-verified: 2026-09-28
status: verified
```

### Stem

A form without `novalidate` has one empty `required` field. Order what
happens from the user's first click on Submit to a successful submission.

### Steps

- A) The user clicks the submit button
- B) The browser validates the constraints of every control in the form
- C) An `invalid` event fires on the empty required control
- D) The browser reports the problem on that control and aborts the submission
- E) The user fills the field and clicks Submit again
- F) Validation passes and the `submit` event fires

### Answer

A, B, C, D, E, F

### Why

MDN calls submitting the form "interactively validating the constraints":
the browser checks every control, fires `invalid` on those that fail,
reports the first problem to the user and stops. Nothing reaches the
`submit` handler until a submission passes, which is why a `submit`
listener is the wrong place to look for why a form "does nothing"; with
`novalidate` set, MDN notes, "interactive validation of the constraints
doesn't happen".

## frontend-engineering-L2-04-forms-validation-q08

```yaml
id: frontend-engineering-L2-04-forms-validation-q08
format: mcq
difficulty: 3
tags: [set-custom-validity, async-validation, native-ui]
source: https://developer.mozilla.org/en-US/docs/Web/API/HTMLInputElement/setCustomValidity
last-verified: 2026-09-28
status: verified
```

### Stem

Usernames must be unique, which only the server knows, and the team wants
the "taken" error to appear in the same native validation bubble as the
`required` error. Pick the mechanism.

Constraints: native validation UI stays; the availability check is a
request made on blur; a name typed after a rejection must be checkable
again.

### Options

- A) Build a `pattern` from the current list of taken names so the browser rejects them by itself
- B) Call `setCustomValidity('That name is taken')` on a "taken" reply and `setCustomValidity('')` on input
- C) Add `novalidate` to the form and render the server's error in your own markup under the field
- D) Show the server's error in a toast after the submit and leave the field's validity state untouched

### Answer

B

### Why

`setCustomValidity` puts a message into the same constraint machinery as
the built-in checks, so the native bubble shows it and the form will not
submit while it is set; MDN: "it's vital to set the message to an empty
string if there are no errors", because "as long as the error message is
not empty, the form will not pass validation and will not be submitted".
Clearing on input is what lets the next name be checked (reproduced
below: the message survived a value change until reset).

### Tradeoffs

- A) breaks at the next signup — the list of taken names changes on the server, and a pattern shipped in the HTML is stale as soon as it is sent.
- B) fits — accept: two extra calls to keep the message in step with the field, and a rejected name blocks submission until the user types again.
- C) wins when the team is replacing native validation UI altogether — here it must stay, and `novalidate` also switches off the `required` check.
- D) breaks at the next submit — the field is still valid to the browser, so the same taken name is submitted again.

### Verified-output

```
--- setCustomValidity
after set:   valid=false customError=true message="That name is taken"
new value:   valid=false (message still "That name is taken")
after reset: valid=true
```

Node v22.22.3, jsdom 30.1.1; a `required` text input given a value, a
custom message, then a new value, then `setCustomValidity('')`.

## frontend-engineering-L2-04-forms-validation-q09

```yaml
id: frontend-engineering-L2-04-forms-validation-q09
format: debug-snippet
difficulty: 2
tags: [email-input, type-mismatch, html-validation]
source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/email
last-verified: 2026-09-28
status: verified
```

### Stem

Support finds accounts registered with addresses like `ana@example`, which
never receive mail, although the field is `<input type="email" required>`.
The script sets several values and reads validity; what does it show?

### Code

```js
const email = document.getElementById('email')   // <input id="email" name="email" type="email" required>
for (const v of ['ana@example.com', 'ana@example', 'ana@', 'ana example.com']) {
  email.value = v
  console.log(`${v.padEnd(18)} valid=${email.validity.valid} typeMismatch=${email.validity.typeMismatch}`)
}
```

```
ana@example.com    valid=true typeMismatch=false
ana@example        valid=true typeMismatch=false
ana@               valid=false typeMismatch=true
ana example.com    valid=false typeMismatch=true
```

### Options

- A) The email type accepts `username@domain` with no dot; add a `pattern` or server check that requires one
- B) Validity is only computed on submit, so reading `validity.valid` right after setting `value` returns a stale result
- C) The `multiple` attribute is missing, so the browser applies a looser check meant for single addresses
- D) `type="email"` disables `pattern`, so the field must become `type="text"` with a regular expression instead

### Answer

A

### Why

MDN: a valid value for the email type "means `username@domain` or
`username@domain.tld`", so `ana@example` passes the built-in check even
though no public mail domain lacks a dot. The built-in constraint decides
only what the browser rejects; a stricter shape needs a `pattern`
attribute on the same field, and the server must apply the same rule
since the API has other callers.

### Why not

- B) `validity` reflects the current value immediately; the output shows it changing with each assignment.
- C) `multiple` allows comma-separated lists; it does not tighten the per-address check.
- D) `pattern` applies to email inputs alongside the type check; there is no need to give up the type.

### Verified-output

```
--- type="email" checks
ana@example.com    valid=true typeMismatch=false
ana@example        valid=true typeMismatch=false
ana@               valid=false typeMismatch=true
ana example.com    valid=false typeMismatch=true
```

Node v22.22.3, jsdom 30.1.1.

## frontend-engineering-L2-04-forms-validation-q10

```yaml
id: frontend-engineering-L2-04-forms-validation-q10
format: mcq
difficulty: 2
tags: [double-submit, pending-state, use-form-status]
source: https://react.dev/reference/react-dom/hooks/useFormStatus
last-verified: 2026-09-28
status: verified
```

### Stem

The support form's POST takes about 1.5 s, and the server log shows
duplicate tickets created 300 to 800 ms apart from double clicks on
Submit. Pick the fix.

Constraints: React 19 form with an `action`; the ticket API belongs to
another team and accepts no new headers or dedupe rules this quarter; the
network is reliable enough that timeouts are not the source of duplicates;
ships today.

### Options

- A) Debounce the submit handler by 300 ms so a second click inside that window is dropped
- B) Send an idempotency key with each submission so the server replays the first response for a repeat
- C) Render the submit button disabled while `useFormStatus().pending` is true
- D) Have the server reject a ticket whose body matches one created in the last 10 seconds

### Answer

C

### Why

react.dev's `useFormStatus` example renders `<button disabled={pending}>`:
the hook "provides status information of the last form submission" for
the form that wraps the component, so the button is disabled for the whole
1.5 s the action runs and re-enabled when it settles. A disabled button
takes no clicks (MDN), so the second click has nothing to submit.

### Tradeoffs

- A) breaks at the 301st millisecond — the log shows duplicates up to 800 ms apart, and a second click after the debounce window submits again.
- B) wins when the API can honor an idempotency key, which also covers retries after timeouts — here the ticket API is another team's and accepts no new headers this quarter.
- C) fits — accept: the button must re-enable on error, and a user who wants to submit twice on purpose has to wait for the first to finish.
- D) breaks at the legitimate repeat — two identical "Please reset my password" tickets from different users inside 10 seconds collide.

## frontend-engineering-L2-04-forms-validation-q11

```yaml
id: frontend-engineering-L2-04-forms-validation-q11
format: mcq
difficulty: 2
tags: [autocomplete, input-purpose, wcag-1-3-5]
source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/autocomplete
last-verified: 2026-09-28
status: verified
```

### Stem

The checkout address form is filled by hand on every order, and the
accessibility audit fails it under "Identify Input Purpose". Pick the
change.

Constraints: WCAG 2.2 level AA; the form has shipping fields only; the
field names in the API are fixed (`addr1`, `pc`, `cty`).

### Options

- A) Set `autocomplete="off"` on every address field so the browser never fills a wrong address
- B) Add `autocomplete` purpose tokens such as `street-address` and `postal-code` to the fields
- C) Replace the fields with a postcode-lookup widget that fills the address from your own API
- D) Rename the inputs' `name` attributes to `address` and `zip` so browsers recognize them

### Answer

B

### Why

WCAG 1.3.5 requires that "the purpose of each input field collecting
information about the user can be programmatically determined", and the
`autocomplete` tokens are the mechanism: MDN lists `street-address`,
`postal-code` and the rest, and notes the browser uses them to offer
stored data. The API's field names stay as they are, since the token is a
separate attribute.

### Tradeoffs

- A) breaks at the criterion itself — MDN says `autocomplete="off"` "removes a feature that many users depend on", and it declares no purpose at all.
- B) fits — accept: each token must match the field's real purpose, and a form with both shipping and billing addresses needs the section prefixes.
- C) wins when the business wants validated addresses from its own data source — the tokens still belong on the resulting fields, so it does not replace them.
- D) breaks at the audit — a `name` is a hint browsers may guess from; the criterion asks for a programmatic purpose.

## frontend-engineering-L2-04-forms-validation-q12

```yaml
id: frontend-engineering-L2-04-forms-validation-q12
format: mcq
difficulty: 2
tags: [disabled-submit, error-identification, user-invalid]
source: https://www.w3.org/TR/WCAG22/
last-verified: 2026-09-28
status: verified
```

### Stem

The registration form keeps its Submit button disabled until every field
is valid, and support keeps getting "the button does not work" tickets
from users who cannot tell what is missing. Pick the behaviour.

Constraints: WCAG 2.2 level AA; errors must be shown as text next to the
field; the form uses the browser's `required` and `type` checks.

### Options

- A) Keep the button disabled until valid and add a tooltip on hover explaining which fields remain
- B) Show every field's error text from page load, before the user has typed anything
- C) Keep the button disabled until valid and style invalid fields with `:invalid` in red
- D) Keep the button enabled; on submit, focus the first invalid field and show its error beside it

### Answer

D

### Why

WCAG 3.3.1: "If an input error is automatically detected, the item that is
in error is identified and the error is described to the user in text". A
disabled button never lets the check run, so nothing is identified; MDN
adds that disabled controls "cannot receive focus" and receive no mouse
events, so the tooltip is unreachable from the keyboard too. Submitting
runs interactive validation, and the focused field with its text is the
identification the criterion asks for.

### Tradeoffs

- A) breaks at the keyboard — a disabled button is not focusable, so the tooltip never appears for keyboard users, and it still names no field in text next to it.
- B) wins when the form is re-shown with values the server rejected, so every field already holds user input — here the fields start empty, and MDN notes an empty `required` field "will also be considered invalid, matching the `:invalid` pseudo-class", so users would see errors before typing; `:user-invalid` waits for interaction.
- C) breaks at WCAG 1.4.1 and 3.3.1 — red alone conveys the state by colour, with no text describing the error.
- D) fits — accept: an invalid submit is a visible failed attempt, and the error text and focus move must be implemented per field.
