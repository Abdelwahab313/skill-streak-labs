---
lesson: frontend-engineering-L1-03-semantic-html-a11y
title: Semantic HTML & accessibility
skill: frontend-engineering
track: accessibility
level: L1
status: verified
version-pin: "concepts unpinned; code items ran on Node v22.22.3 with jsdom 30.1.1 and dom-accessibility-api (via @testing-library/dom 10.4.2), 2026-09-28"
question-count: 12
updated: 2026-09-28
---

## frontend-engineering-L1-03-semantic-html-a11y-q01

```yaml
id: frontend-engineering-L1-03-semantic-html-a11y-q01
format: mcq
difficulty: 1
tags: [links-vs-buttons, native-elements, clickable-card]
source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/a
last-verified: 2026-09-28
status: verified
```

### Stem

Design wants the whole product card clickable, and the first build uses a
`<div onClick={() => navigate(url)}>`; the accessibility audit flags it and
a customer reports that middle-click does nothing. Pick the markup.

Constraints: clicking the card opens the product page; nothing else inside
the card is interactive; the fix ships this week.

### Options

- A) Wrap the card content in `<a href={url}>` and style the anchor as the card
- B) Use `<button onClick={() => navigate(url)}>` around the card content
- C) Keep the `<div>`, add `role="link"` and `tabindex="0"`, and handle Enter in a key listener
- D) Keep the `<div onClick>` and add `aria-label="Open product"` so it is announced

### Answer

A

### Why

The card's action is navigation, and an `<a>` with a real `href` gives the
browser everything it needs: focus, Enter activation, middle-click and
"open in new tab", the URL for crawlers and bookmarks. MDN warns that
anchors "abused as fake buttons" with bogus hrefs break copying, opening in
a new tab and bookmarking; a div with a click handler has none of those
behaviours to begin with, and adding a role does not add them.

### Tradeoffs

- A) fits — accept: the anchor's default link styling must be reset, and block-level content inside an `<a>` needs CSS to lay out as a card.
- B) wins when the click changes state on the same page rather than navigating — here it opens a URL, and a button has no href for middle-click or a new tab.
- C) breaks at middle-click and "open in new tab" — without an `href` the browser has no URL to open, whatever the role says.
- D) breaks at the Tab key — a `<div>` is not focusable, so the label is never reached by a keyboard user.

## frontend-engineering-L1-03-semantic-html-a11y-q02

```yaml
id: frontend-engineering-L1-03-semantic-html-a11y-q02
format: predict-output
difficulty: 2
tags: [accessible-name, accname, form-labels]
source: https://www.w3.org/WAI/ARIA/apg/practices/names-and-descriptions/
last-verified: 2026-09-28
status: verified
```

### Stem

A teammate says every control in this signup fragment already has a name
"because the text is right next to it". The script prints each element's
role and computed accessible name; what does it print?

### Code

```js
import { JSDOM } from 'jsdom'
import { computeAccessibleName, getRole } from 'dom-accessibility-api'

const dom = new JSDOM(`
<form>
  <label for="email">Email</label>
  <input id="email" type="email">
  <input id="promo" type="checkbox"> Send me offers
  <button type="button"><svg aria-hidden="true"><path d="M0 0h8"/></svg></button>
  <a href="/"><img src="logo.svg" alt="Acme home"></a>
  <img src="divider.svg" alt="">
</form>`)
const { document } = dom.window
for (const sel of ['#email', '#promo', 'button', 'a', 'img[alt=""]']) {
  const el = document.querySelector(sel)
  console.log(`${sel.padEnd(12)} role=${String(getRole(el)).padEnd(13)} name=${JSON.stringify(computeAccessibleName(el))}`)
}
```

### Options

- A) `#promo` is named `"Send me offers"` from the adjacent text; only `button` prints an empty name
- B) `button` is named from the SVG path; only `#promo` prints an empty name
- C) `#promo` and `button` print empty names; the `a` is named `"Acme home"` and the last `img` has role `presentation`
- D) `#promo`, `button` and `a` print empty names, because neither loose text nor an image can name a control

### Answer

C

### Why

A name comes from an association, not from proximity: the `<label for>`
names the email input, the link takes its name from the `alt` of the image
it contains, and `alt=""` turns the divider into `presentation`. The
checkbox has loose text beside it and no `<label>`, and the button's only
child is hidden from assistive technology, so both compute to `""`, which is
what the audit will report.

### Why not

- A) Adjacent text is not part of the name computation; it needs a `<label>`, `aria-labelledby` or nesting.
- B) `aria-hidden="true"` removes the SVG from the computation, and a path has no text anyway.
- D) An image's `alt` does contribute to the name of the link that contains it.

### Verified-output

```
#email       role=textbox       name="Email"
#promo       role=checkbox      name=""
button       role=button        name=""
a            role=link          name="Acme home"
img[alt=""]  role=presentation  name=""
```

Node v22.22.3, jsdom 30.1.1, dom-accessibility-api as installed by
@testing-library/dom 10.4.2.

## frontend-engineering-L1-03-semantic-html-a11y-q03

```yaml
id: frontend-engineering-L1-03-semantic-html-a11y-q03
format: debug-snippet
difficulty: 1
tags: [label-association, form-labels, audit]
source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/label
last-verified: 2026-09-28
status: verified
```

### Stem

The audit reports "Form elements must have labels" on the newsletter field
below, even though the word Email is right above it. What is the defect?

### Code

```html
<form class="newsletter">
  <label>Email</label>
  <input type="email" name="email" required>
  <button>Subscribe</button>
</form>
```

```
Rule: label            Impact: critical
  <input type="email" name="email" required>
  Element does not have an implicit (wrapped) <label>
  Element does not have an explicit <label>
```

### Options

- A) The input needs `placeholder="Email"`; the placeholder is what browsers expose as the name of a text field
- B) The label is not associated: give the input an `id` and set the label's `for` to it, or nest the input inside the label
- C) The label sits before the input; browsers only associate a label that follows the control it describes
- D) The input needs `title="Email"`, since screen readers read the title attribute as a form field's name

### Answer

B

### Why

MDN: the labeled control is "the first element in the document with an id
attribute matching the value of the for attribute", or, when the input is
nested inside the label, the association is implicit and no attributes are
needed. A bare `<label>` next to an input is just text. The association also
makes a click on the label focus the input, which MDN notes as a benefit
for pointer users.

### Why not

- A) Placeholder is a last-resort source in the name computation and disappears once the user types; the audit rule asks for a label.
- C) Order is irrelevant; `for` and `id` associate in either direction.
- D) `title` is also a last-resort fallback that renders as a tooltip; the label element is the intended association.

## frontend-engineering-L1-03-semantic-html-a11y-q04

```yaml
id: frontend-engineering-L1-03-semantic-html-a11y-q04
format: cloze-config
difficulty: 1
tags: [aria-label, icon-button, accessible-name]
source: https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-label
last-verified: 2026-09-28
status: verified
```

### Stem

The audit flags the modal's icon-only close button with "Buttons must have
discernible text". Fill in the ARIA attribute that gives it the name
`Close` without adding visible text.

### Config

```html
<button type="button" class="icon-btn" ____="Close">
  <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20">
    <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2"/>
  </svg>
</button>
```

### Answer

`aria-label`

### Why

MDN describes `aria-label` for the case where "the default accessible name
of an element is missing" and "there is no content visible in the DOM that
can be associated with the object": the SVG is hidden from assistive
technology, so the button has nothing to compute a name from. A string
value goes in `aria-label`; `aria-labelledby` would instead reference the
`id` of another element holding the text.

## frontend-engineering-L1-03-semantic-html-a11y-q05

```yaml
id: frontend-engineering-L1-03-semantic-html-a11y-q05
format: mcq
difficulty: 1
tags: [headings, document-outline, css-vs-semantics]
source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/Heading_Elements
last-verified: 2026-09-28
status: verified
```

### Stem

The page has one `<h1>`, and the designer wants the section titles under it
to look small and grey. A PR implements them as `<h4>` "because h4 is the
right size". Pick the markup for the section titles.

Constraints: screen-reader users navigate the page by heading list; you own
the markup and the CSS.

### Options

- A) `<h4>` for each section title, since its default size matches the design
- B) `<div class="section-title">` styled to match, keeping headings for the h1 only
- C) `<div role="heading" aria-level="2" class="section-title">` for each title
- D) `<h2 class="section-title">` for each title, with the size and color set in CSS

### Answer

D

### Why

MDN: "Do not skip heading levels: always start from `<h1>`, followed by
`<h2>` and so on", because heading levels are the structure that
screen-reader users navigate; a jump from 1 to 4 implies missing sections.
Size is presentation, so the CSS class carries the design while the `<h2>`
carries the outline.

### Tradeoffs

- A) breaks at the heading list — level 4 directly under level 1 announces two missing levels, and users who jump by level 2 find nothing.
- B) breaks at heading navigation — a styled `<div>` is not a heading, so the sections vanish from the list entirely.
- C) wins when a component library emits the wrapper and you cannot change the tag — here you own the markup, and the native element needs no ARIA.
- D) fits — accept: a CSS rule that overrides the browser's default `<h2>` size for these titles.

## frontend-engineering-L1-03-semantic-html-a11y-q06

```yaml
id: frontend-engineering-L1-03-semantic-html-a11y-q06
format: mcq
difficulty: 1
tags: [button-element, fake-links, activation]
source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/a
last-verified: 2026-09-28
status: verified
```

### Stem

The header's "Menu" control opens a dropdown in place and navigates nowhere.
A teammate wrote it as `<a href="#" onClick={openMenu}>` and users report
the page scrolling to the top when they use it. Pick the element.

Constraints: the control must work from the keyboard with Enter and Space;
no navigation may happen.

### Options

- A) `<button type="button" onClick={openMenu}>Menu</button>`
- B) `<a href="#" onClick={openMenu}>Menu</a>` with `preventDefault` in the handler
- C) `<a role="button" tabindex="0" onClick={openMenu}>Menu</a>` plus a key handler for Space
- D) `<span class="link" onClick={openMenu}>Menu</span>` with a pointer cursor in CSS

### Answer

A

### Why

MDN calls anchors with `href="#"` "fake buttons" and lists what the bogus
href breaks: copying and dragging links, opening in a new tab, bookmarking,
and behaviour while JavaScript is loading or has failed. A native button is
focusable, activates on Enter and Space, and navigates nowhere, which is
exactly the contract of a control that opens a menu.

### Tradeoffs

- A) fits — accept: the browser's default button styling has to be reset to look like the header's links.
- B) breaks at the copy or new-tab gesture — the anchor still advertises `#` as a destination, and a `preventDefault` only covers the plain click.
- C) wins when a design system forces the element to stay an anchor and you take on the Space handling that links lack — here nothing forces it.
- D) breaks at the Tab key — a `<span>` is not focusable, so keyboard users cannot reach the control at all.

## frontend-engineering-L1-03-semantic-html-a11y-q07

```yaml
id: frontend-engineering-L1-03-semantic-html-a11y-q07
format: what-breaks
difficulty: 2
tags: [tables, th-scope, data-relationships]
source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/th
last-verified: 2026-09-28
status: verified
```

### Stem

The pricing page compares four plans across nine features in a CSS grid of
nested `<div>`s. Pick how to mark up the comparison.

Constraints: the visual grid layout stays; the fix must let a screen reader
say which plan and which feature a cell belongs to; 1 dev, 2 days.

### Scenario

A screen-reader user moving through the grid hears "Pro, 49, yes, yes,
no, no" with no plan or feature names attached to the values.

### Options

- A) Keep the `<div>`s and add an `aria-label` to every cell, such as `aria-label="Pro plan, priority support: yes"`
- B) Use `<table>` with `<th scope="col">` for plan names and `<th scope="row">` for features, and style it as the grid
- C) Keep the `<div>`s and add `role="table"`, `role="row"`, `role="columnheader"` and `role="cell"` to them
- D) Keep the grid and add a visually hidden paragraph that describes each plan's features in prose

### Answer

B

### Why

MDN: `scope` "defines the cells that the header (defined in the `<th>`)
element relates to", which is the association a screen reader uses to
announce the plan and feature for each value; MDN adds that this helps
people using assistive technology understand the table's content. The
native table carries those relationships with no extra attributes to keep
in sync, and CSS can still lay it out as the grid.

### Tradeoffs

- A) breaks at the first content edit — 36 hand-written labels duplicate the headers, and any renamed plan or feature leaves cells announcing stale names.
- B) fits — accept: the table's default layout must be restyled, and responsive rearrangement of a table is more work than of a grid.
- C) wins when a virtualized grid component renders the rows and cannot emit table elements — here it is static markup, and the ARIA roles only imitate what the native elements already provide.
- D) breaks at cell navigation — the prose is a second copy of the data; moving through the grid still announces bare values.

## frontend-engineering-L1-03-semantic-html-a11y-q08

```yaml
id: frontend-engineering-L1-03-semantic-html-a11y-q08
format: order-steps
difficulty: 2
tags: [accessible-name, name-computation, precedence]
source: https://www.w3.org/WAI/ARIA/apg/practices/names-and-descriptions/
last-verified: 2026-09-28
status: verified
```

### Stem

A button in the codebase ended up with all four of these name sources at
once. Order them from the one the accessible name computation uses first
to the one it falls back to last.

### Steps

- A) `aria-labelledby` pointing at another element's text
- B) `aria-label="Save draft"`
- C) The button's own text content
- D) `title="Save draft"`

### Answer

A, B, C, D

### Why

The APG describes `aria-labelledby` as the reference-based name that takes
precedence over `aria-label`, both of which override a name computed from
content for roles that support it, such as button; the "HTML title and
placeholder attributes are used as last resort sources of content for
accessible names". Knowing the order explains why an `aria-label` on a
button silently hides its visible text from screen readers.

## frontend-engineering-L1-03-semantic-html-a11y-q09

```yaml
id: frontend-engineering-L1-03-semantic-html-a11y-q09
format: mcq
difficulty: 2
tags: [color-contrast, wcag-1-4-3, design-tokens]
source: https://www.w3.org/TR/WCAG22/
last-verified: 2026-09-28
status: verified
```

### Stem

The audit fails the body text in the settings page: `#999999` on white,
14 px regular, contrast 2.85:1. Pick the fix.

Constraints: WCAG 2.2 level AA is the contract; the type size stays at
14 px; the design system's grey scale can gain a token.

### Options

- A) Keep `#999999` and add a "high contrast" toggle in settings that switches the text to black
- B) Keep `#999999` and set the text bold at 18 pt, so the large-text threshold of 3:1 applies
- C) Darken the token to `#767676` or darker, which reaches 4.5:1 on white
- D) Keep `#999999` and add an `aria-label` carrying the same text to each paragraph

### Answer

C

### Why

WCAG 2.2 SC 1.4.3 requires a contrast ratio of at least 4.5:1 for text,
with 3:1 only for large-scale text of "at least 18 point or 14 point bold".
`#999999` on white is 2.85:1, under both bars, so changing the size cannot
rescue it; `#767676` on white is 4.54:1 and passes at 14 px.

### Tradeoffs

- A) wins when the default presentation already conforms and the toggle adds extra contrast on top — here the default fails, and it is the default that is audited.
- B) breaks at the large-text bar itself — 2.85:1 is under the 3:1 minimum for large text, and the constraint keeps 14 px anyway.
- C) fits — accept: a new, darker grey token that visibly changes the design's secondary text.
- D) breaks at sighted low-vision readers — an ARIA label changes what is announced, not what is seen.

## frontend-engineering-L1-03-semantic-html-a11y-q10

```yaml
id: frontend-engineering-L1-03-semantic-html-a11y-q10
format: mcq
difficulty: 1
tags: [landmarks, main-element, page-structure]
source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/main
last-verified: 2026-09-28
status: verified
```

### Stem

The audit reports "Document should have one main landmark" on a page whose
content lives in `<div id="content">` between the header and footer. Pick
the change.

Constraints: you control the page template; one primary content area per
page.

### Options

- A) Change the wrapper to `<section id="content">`
- B) Change the wrapper to `<article id="content">`
- C) Keep the `<div>` and add `role="main"` to it
- D) Change the wrapper to `<main id="content">`

### Answer

D

### Why

MDN: "The `<main>` element behaves like a main landmark role", which is
what screen readers jump to with a single command, and "a document mustn't
have more than one `<main>` element that doesn't have the hidden attribute".
The native element gives the landmark with no attribute to maintain, so
the role attribute is only worth adding where the tag cannot change.

### Tradeoffs

- A) breaks at the landmark list — MDN gives `<section>` the implicit role `region` only when it has an accessible name, and `generic` otherwise, so the finding remains.
- B) breaks at the landmark list — `<article>` is not a landmark role, so the audit still finds no main.
- C) wins when the tag is fixed by a template you cannot edit — `role="main"` yields the same landmark; here you control the template.
- D) fits — accept: exactly one visible `<main>` per document, so any second content area must use another element.

## frontend-engineering-L1-03-semantic-html-a11y-q11

```yaml
id: frontend-engineering-L1-03-semantic-html-a11y-q11
format: debug-snippet
difficulty: 1
tags: [button-type, form-submit, default-behaviour]
source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/button
last-verified: 2026-09-28
status: verified
```

### Stem

QA reports that clicking "Show password" on the signup form submits it
with an empty username. The script replays a click on each button and
counts `submit` events; what is the defect?

### Code

```js
import { JSDOM } from 'jsdom'

const dom = new JSDOM(`
<form id="signup">
  <input name="password" type="password" value="hunter2">
  <button id="toggle">Show password</button>
  <button id="save" type="submit">Create account</button>
</form>`)
const { document } = dom.window
const form = document.getElementById('signup')
let submits = 0
form.addEventListener('submit', (e) => { submits++; e.preventDefault() })
for (const id of ['toggle', 'save']) {
  const b = document.getElementById(id)
  const before = submits
  b.click()
  console.log(`click #${id.padEnd(6)} button.type=${b.type.padEnd(6)} submit events: ${submits - before}`)
}
```

```
click #toggle button.type=submit submit events: 1
click #save   button.type=submit submit events: 1
```

### Options

- A) The password input's `value` fires a change on click that the form treats as a submit; clear the value first
- B) A `<button>` inside a form is a submit button unless it says `type="button"`, so the toggle submits; add the attribute
- C) Two buttons in one form both act as submitters; give the toggle a different `name` so the form can tell them apart
- D) The click bubbles from the button to the form element; call `stopPropagation()` in the toggle's handler

### Answer

B

### Why

MDN describes a button as a submit button when "it's inside/associated
with a `<form>` and doesn't have `type="button"`", which is why the toggle
reports `type=submit` and fires a submit on click. `type="button"` opts
it out; the same default is why a stray `<button>` in a search bar reloads
the page.

### Why not

- A) Inputs do not submit forms on value changes; the event counted here comes from the button.
- C) Forms may hold several submit buttons; the name only labels which one submitted, it does not stop submission.
- D) A submit is not a bubbled click: the button's activation behaviour requests submission, so stopping propagation leaves it intact.

### Verified-output

```
click #toggle button.type=submit submit events: 1
click #save   button.type=submit submit events: 1
```

Node v22.22.3, jsdom 30.1.1; with `type="button"` on `#toggle` the same
script prints `submit events: 0` for it.

## frontend-engineering-L1-03-semantic-html-a11y-q12

```yaml
id: frontend-engineering-L1-03-semantic-html-a11y-q12
format: mcq
difficulty: 2
tags: [live-regions, status-role, announcements]
source: https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-live
last-verified: 2026-09-28
status: verified
```

### Stem

The editor autosaves every 30 seconds and shows a small "Saved 14:02"
note; a screen-reader user says they never hear it and keep leaving the
page unsure. Pick how the note is exposed.

Constraints: the user is usually typing in the document when a save
completes; the note must not interrupt them mid-sentence; the message is
informational.

### Options

- A) Insert a new `<div aria-live="polite">Saved 14:02</div>` into the DOM each time a save completes
- B) Put the note in a `<div aria-live="assertive">` that is updated on each save
- C) Keep a `<div role="status">` in the page from load and replace its text content on each save
- D) Move keyboard focus to the note element when a save completes, so it is read aloud

### Answer

C

### Why

MDN: elements with `role="status"` have "an implicit `aria-live` value of
`polite`", and polite updates are presented "at the next graceful
opportunity, such as at the end of speaking the current sentence or when
the user pauses typing". MDN's own example sets the live attribute on an
empty element that already exists and then changes its content; a region
that is present from load and updated in place is the pattern screen
readers announce reliably.

### Tradeoffs

- A) breaks at the insertion — MDN's pattern is a region that already exists and whose content changes; a region inserted together with its text gives assistive technology no change inside a known region to announce, so the message is often missed.
- B) wins when the message is imperative, such as "Save failed, changes lost" — MDN warns against `assertive` unless the interruption is imperative, and this is informational.
- C) fits — accept: an always-present element to reserve in the layout, and the text must actually change for a repeat message to be announced.
- D) breaks at the keystroke — moving focus out of the document mid-sentence drops the user's typing position, the interruption the constraint forbids.
