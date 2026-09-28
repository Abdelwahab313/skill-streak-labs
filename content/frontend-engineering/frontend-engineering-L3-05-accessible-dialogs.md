---
lesson: frontend-engineering-L3-05-accessible-dialogs
title: Accessible dialogs & overlays
skill: frontend-engineering
track: accessibility
level: L3
status: verified
version-pin: "Chromium 149.0.7827.3 via Playwright (code items); concepts unpinned"
question-count: 12
updated: 2026-09-28
---

## frontend-engineering-L3-05-accessible-dialogs-q01

```yaml
id: frontend-engineering-L3-05-accessible-dialogs-q01
format: mcq
difficulty: 3
tags: [native-dialog, showModal, popover]
source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog
last-verified: 2026-09-28
status: verified
```

### Stem

Your team is replacing a home-grown "Delete project?" confirmation that
fails an audit on focus and keyboard behaviour. Pick the implementation.

Constraints: the page behind must be blocked while it is open; Esc closes
it; focus returns to the Delete button afterwards; browsers from 2022 on;
2 devs, one sprint.

### Options

- A) A native `<dialog>` opened with `showModal()`, with `aria-labelledby` on it and `autofocus` on the Cancel button
- B) A `<div role="dialog" aria-modal="true">` with a focus-trap script, and `inert` toggled on the rest of the page while it is open
- C) A `<div popover>` opened with `showPopover()`, styled with a backdrop and closed by its own Cancel button
- D) A `<dialog open>` whose `open` attribute is added and removed by the click handlers of the Delete and Cancel buttons

### Answer

A

### Why

`showModal()` "displays the dialog as a modal dialog": it goes to the top
layer with a `::backdrop`, and "elements inside the same document as the
dialog, except the dialog and its descendants, become inert" (MDN). A
modal dialog "can be dismissed by pressing the Esc key" by default, is
exposed with `aria-modal="true"` implicitly, and the HTML spec records the
previously focused element to return focus to on close. The reproduction
below shows all three behaviours.

### Tradeoffs

- A) fits — accept: styling through `::backdrop` and the top layer, exit animations that need `allow-discrete`, and Esc closing it by default. The browser makes the rest of the document inert, exposes it as modal and returns focus to the opener.
- B) wins when the support matrix predates 2022 or a design system owns a div-based dialog — here it re-implements what the browser provides, with `inert` bookkeeping on every open and close.
- C) breaks at modality — popovers created with the Popover API "are always non-modal" (MDN), so the page behind stays clickable and focusable.
- D) wins when the dialog is meant to be a non-modal panel visible on page load with no script — shown through the `open` attribute it "is non-modal", so here nothing blocks the page and Esc does nothing.

### Verified-output

```
native open: activeElement=native-cancel
  Tab -> native-delete
  Tab -> body
  Tab -> native-cancel
  click outside (closedby default): open=true
  Escape: open=false, activeElement=open-native
```

Chromium 149.0.7827.3 (headless, via Playwright); a `<dialog aria-labelledby>` with Cancel and Delete buttons opened by `showModal()` from `#open-native`; Tab passes through the document (`body`) between the two buttons because everything else is inert.

## frontend-engineering-L3-05-accessible-dialogs-q02

```yaml
id: frontend-engineering-L3-05-accessible-dialogs-q02
format: predict-output
difficulty: 3
tags: [showModal, focus-order, escape-close]
source: https://html.spec.whatwg.org/multipage/interactive-elements.html
last-verified: 2026-09-28
status: verified
```

### Stem

Your Playwright test opens the native confirmation below, logs the focused
element, presses Tab three times, then Escape. What sequence does it log?

### Code

```html
<main id="app">
  <button id="open-native">Delete project (native)</button>
  <a id="bg-link" href="#">Background link</a>
</main>
<dialog id="native" aria-labelledby="native-title">
  <h2 id="native-title">Delete project?</h2>
  <p>This removes 42 files.</p>
  <button id="native-cancel">Cancel</button>
  <button id="native-delete">Delete</button>
</dialog>
<script>
  document.getElementById('open-native').addEventListener('click', () => native.showModal());
</script>
```

```js
const active = () => page.evaluate(() => document.activeElement.id || document.activeElement.tagName.toLowerCase())
await page.click('#open-native');            log(await active())
for (let i = 0; i < 3; i++) { await page.keyboard.press('Tab'); log(await active()) }
await page.keyboard.press('Escape');         log(`open=${await page.evaluate(() => native.open)} ${await active()}`)
```

### Options

- A) `native-cancel`, then `native-delete`, `open-native`, `bg-link`; Escape leaves the dialog open because no key handler was registered
- B) `native-delete`, then `native-cancel`, `body`, `native-delete`; Escape closes the dialog and focus lands on `body`
- C) `native-cancel`, then `native-delete`, `native-cancel`, `native-delete`; Escape closes the dialog and focus lands on `body`
- D) `native-cancel`, then `native-delete`, `body`, `native-cancel`; Escape closes the dialog and focus returns to `open-native`

### Answer

D

### Why

The spec's show-modal steps set the document "to be blocked by the modal
dialog", record the "previously focused element" and run the dialog
focusing steps, which pick the first focusable descendant when nothing has
`autofocus`. With the page inert, Tab cycles through the dialog's two
buttons, passing through the document between them; Esc is a close request
(the default `closedby` is `closerequest` for `showModal()`), and on close
the spec runs the focusing steps for the previously focused element, the
opener.

### Why not

- A) The background link is inert while the dialog is open, and Esc is handled by the browser's close watcher, not by page code.
- B) Initial focus goes to the first focusable element in tree order, Cancel, not to the primary action.
- C) Focus is returned to the recorded opener, not dropped on `body`.

### Verified-output

```
native open: activeElement=native-cancel
  Tab -> native-delete
  Tab -> body
  Tab -> native-cancel
  Escape: open=false, activeElement=open-native
```

Chromium 149.0.7827.3 (headless, via Playwright), the markup above loaded from a local file.

## frontend-engineering-L3-05-accessible-dialogs-q03

```yaml
id: frontend-engineering-L3-05-accessible-dialogs-q03
format: debug-snippet
difficulty: 4
tags: [inert, focus-escape, aria-modal]
source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/inert
last-verified: 2026-09-28
status: verified
```

### Stem

An audit finding on your custom dialog reads "Tab moves focus to the page
behind the dialog"; the markup and a Playwright log of Tab presses are
below. What is the fix?

### Code

```html
<main id="app">
  <button id="open-custom">Delete project (custom)</button>
  <a id="bg-link" href="#">Background link</a>
</main>
<div id="custom" role="dialog" aria-modal="true" aria-labelledby="custom-title" hidden>
  <h2 id="custom-title">Delete project?</h2>
  <button id="custom-cancel">Cancel</button>
  <button id="custom-delete">Delete</button>
</div>
<script>
  document.getElementById('open-custom').addEventListener('click', () => {
    custom.hidden = false;
    document.getElementById('custom-cancel').focus();
  });
  custom.addEventListener('keydown', (e) => { if (e.key === 'Escape') custom.hidden = true; });
</script>
```

```
custom open: activeElement=custom-cancel
  Tab -> custom-delete
  Tab -> body
  Tab -> open-custom
```

### Options

- A) Add `aria-hidden="true"` to `#app` while the dialog is open so assistive technology and the keyboard skip the background
- B) Set the `inert` attribute on `#app` while the dialog is open, so its controls leave the tab order and the accessibility tree
- C) Add `tabindex="0"` to the dialog container so the browser treats it as the focus scope for Tab and Shift+Tab presses
- D) Rely on the `aria-modal="true"` already on the container and drop the key handler; browsers confine Tab for modal roles

### Answer

B

### Why

An inert element and its descendants "cannot be focused", "do not have
click events fired" and "are hidden from assistive technologies as they are
excluded from the accessibility tree" (MDN); MDN's dialog guidance says that
"when implementing modal dialogs, everything other than the `<dialog>` and
its contents should be rendered inert using the `inert` attribute". With
`inert` on `#app`, the rerun cycled Cancel and Delete only.

### Why not

- A) `aria-hidden` changes only the accessibility tree; the links and buttons stay focusable and clickable for keyboard users.
- C) A tabindex on the container adds one more stop; it does not remove the background from the sequence.
- D) "ARIA doesn't change anything about an element's function or behavior"; `aria-modal` only tells assistive tech the outside is not part of the modal.

### Verified-output

```
custom open: activeElement=custom-cancel
  Tab -> custom-delete
  Tab -> body
  Tab -> open-custom
custom + inert on #app: activeElement=custom-cancel
  Tab -> custom-delete
  Tab -> custom-cancel
  Tab -> custom-delete
```

Chromium 149.0.7827.3 (headless, via Playwright); second block after `document.getElementById('app').setAttribute('inert', '')`.

## frontend-engineering-L3-05-accessible-dialogs-q04

```yaml
id: frontend-engineering-L3-05-accessible-dialogs-q04
format: cloze-config
difficulty: 3
tags: [closedby, light-dismiss, native-dialog]
source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog
last-verified: 2026-09-28
status: verified
```

### Stem

Your "Keyboard shortcuts" help sheet opens with `showModal()`; users expect
a click on the dimmed page to close it, and today only Esc and the Close
button do. Fill in the attribute value.

Constraints: Esc must keep working; no extra JavaScript.

### Config

```html
<dialog id="help" closedby="____" aria-labelledby="help-title">
  <h2 id="help-title">Keyboard shortcuts</h2>
  <dl>…</dl>
  <button autofocus>Close</button>
</dialog>
```

### Answer

`any`

### Why

`closedby` "specifies the types of user actions that can be used to close
the `<dialog>`": `any` allows light dismiss (a click or tap outside),
platform actions such as Esc, and developer-specified mechanisms;
`closerequest` allows the last two; `none` only the last. A dialog opened
with `showModal()` and no valid value "behaves as if the value was
`closerequest`" (MDN), which is why the backdrop click did nothing. In the
run below the outside click closed the dialog only with `any`.

### Verified-output

```
  click outside (closedby default): open=true
closedby=any, click outside: open=false, activeElement=open-native
```

Chromium 149.0.7827.3 (headless, via Playwright); `page.mouse.click(5, 5)` on the backdrop with the dialog open.

## frontend-engineering-L3-05-accessible-dialogs-q05

```yaml
id: frontend-engineering-L3-05-accessible-dialogs-q05
format: what-breaks
difficulty: 4
tags: [focus-return, removed-opener, apg]
source: https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/
last-verified: 2026-09-28
status: verified
```

### Stem

Each row of your projects table has a Delete button that opens a native
confirmation; after confirming, the row is removed and screen reader users
report being "lost" afterwards. Pick the change.

Constraints: native `<dialog>` with `showModal()`; the row and its button
are removed on confirm; the table has a caption and other rows.

### Scenario

The confirm handler removes the row, then calls `dialog.close()`; the
browser tries to return focus to the row's Delete button, which is no longer
in the document.

### Options

- A) After a confirmed delete, move focus explicitly to the next row's Delete button, or to the table caption when it was the last row
- B) Rely on the browser: `<dialog>` records the opener and returns focus to it on close, so no extra focus code is needed
- C) Close the dialog first so focus returns to the row's Delete button, and remove the row from the table right after that
- D) Return focus to the page `<h1>` (given `tabindex="-1"`) after every confirmed delete, whatever row was removed

### Answer

A

### Why

The APG: "When a dialog closes, focus returns to the element that invoked
the dialog unless" the invoking element "no longer exists. Then, focus is
set on another element that provides logical work flow"; its own example is
a dialog that adds rows, after which "focus is placed in the first cell of
the first new row". The next row's control is that element here. In the run
below, closing after removing the opener left focus on the hidden dialog's
button.

### Tradeoffs

- A) fits — accept: a focus target decision per outcome (next row, previous row, caption) and `tabindex="-1"` on the caption. Focus lands on the next thing to do.
- B) wins when the opener is still in the document — the spec returns focus to the previously focused element; here it was removed, and the run shows focus stuck on the closed dialog's Cancel button.
- C) breaks at the removal — focus does return to the row's button, which is deleted a moment later, and focus falls to the document again.
- D) wins when no logical next element exists — the APG's fallback is an element that provides logical work flow, and here the next row does.

### Verified-output

```
opener removed then close(): activeElement=native-cancel
```

Chromium 149.0.7827.3 (headless, via Playwright); `showModal()` from `#open-native`, then `document.getElementById('open-native').remove()` and `native.close()`; the reported element is inside the now-closed dialog.

## frontend-engineering-L3-05-accessible-dialogs-q06

```yaml
id: frontend-engineering-L3-05-accessible-dialogs-q06
format: order-steps
difficulty: 3
tags: [showModal, focus-return, close-request]
source: https://html.spec.whatwg.org/multipage/interactive-elements.html
last-verified: 2026-09-28
status: verified
```

### Stem

A user opens your native confirmation with `showModal()` from the Delete
button, then dismisses it with Esc; no script handles the `cancel` event.
Order what happens, first to last.

### Steps

- A) `showModal()` makes the page inert, puts the dialog in the top layer and records the Delete button, which still has focus, as the element to restore
- B) Focus moves into the dialog, to its `autofocus` Cancel button
- C) The Esc key press is a close request, so a cancelable `cancel` event fires on the dialog
- D) Nothing cancels the event, so the dialog closes, leaves the top layer and the rest of the page stops being inert
- E) Focus returns to the recorded Delete button, which can take focus again now that the page is no longer inert

### Answer

A, B, C, D, E

### Why

The spec's show-modal steps block the document, add the dialog to the top
layer and "set subject's previously focused element to the focused element"
before they "run the dialog focusing steps", so the opener is captured
before focus moves in (html.spec.whatwg.org). Esc is a close request, and
the `cancel` event "fires on a `<dialog>` element when the user triggers a
close request" and is cancelable (MDN). Closing removes the dialog from the
top layer, and only then does the spec focus the previously focused element,
which an inert page would not have accepted.

## frontend-engineering-L3-05-accessible-dialogs-q07

```yaml
id: frontend-engineering-L3-05-accessible-dialogs-q07
format: mcq
difficulty: 3
tags: [initial-focus, long-content, apg]
source: https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/
last-verified: 2026-09-28
status: verified
```

### Stem

Your terms-of-service dialog holds 40 paragraphs with a Decline button at
the top and an Accept button at the end; screen reader users say it "starts
in the middle". Pick where initial focus goes.

Constraints: native `<dialog>` whose terms are in the markup before it
opens; the content must be read from the top; initial focus must not land on
an action button, so a stray Enter can neither decline nor accept; the
buttons stay where they are.

### Options

- A) Focus the first tabbable element, the Decline button at the top of the dialog, which is what the browser's focusing steps do by default
- B) Focus the Accept button at the end, since accepting is the action most users take and Enter should reach it at once
- C) Add `tabindex="-1"` to the dialog's heading and put `autofocus` on it, so reading starts at the top and nothing scrolls out of view
- D) Focus the `<dialog>` element itself so the screen reader announces the label and description in one pass

### Answer

C

### Why

The APG: when a dialog's content "includes semantic structures, such as
lists, tables, or multiple paragraphs, that need to be perceived in order to
easily understand the content", "it is advisable to add `tabindex="-1"` to a
static element at the start of the content and initially focus that
element", and likewise when focusing the first interactive element "could
cause the beginning of content to scroll out of view". The HTML spec's
focusing steps honour `autofocus` on any descendant.

### Tradeoffs

- A) wins when the content is short and a stray Enter on the first control is harmless — here focus would sit on Decline, an action button the constraint rules out, and the APG advises a static element when 40 paragraphs of structure must be perceived.
- B) breaks at scrolling — focusing a control at the end scrolls the start of the terms out of view, and Enter by habit accepts terms nobody has read.
- C) fits — accept: a static heading at the start of the tab sequence and no `aria-describedby` (the APG advises omitting it for structured content). Reading starts at the top.
- D) wins when the content is rendered dynamically when the dialog is invoked, so no better target is known at open time — MDN suggests the dialog itself then; here the terms are in the markup before opening and the heading is a known static target.

## frontend-engineering-L3-05-accessible-dialogs-q08

```yaml
id: frontend-engineering-L3-05-accessible-dialogs-q08
format: debug-snippet
difficulty: 3
tags: [accessible-name, aria-labelledby, accessibility-tree]
source: https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/
last-verified: 2026-09-28
status: verified
```

### Stem

Your accessibility test snapshots the open confirmation and reports a
`dialog` with no name, so screen readers announce only "dialog". What is
the fix?

### Code

```html
<dialog id="unnamed">
  <p>Are you sure?</p>
  <button id="unnamed-ok">OK</button>
</dialog>
```

```
--- <dialog id="unnamed">
- dialog:
  - paragraph: Are you sure?
  - button "OK"
--- <dialog id="native" aria-labelledby="native-title">
- dialog "Delete project?":
  - heading "Delete project?" [level=2]
  - paragraph: This removes 42 files.
  - button "Cancel"
  - button "Delete"
```

### Options

- A) Add `aria-describedby` pointing at the paragraph so the message text becomes the dialog's accessible name
- B) Add a visible heading and point `aria-labelledby` at it, or use `aria-label` when there is no visible title
- C) Add `aria-modal="true"`, which makes assistive technology announce the dialog's text content as its name
- D) Switch the element to `role="alertdialog"`, which assistive technology names from the dialog's text content

### Answer

B

### Why

The APG requires that the dialog "has either: a value set for the
`aria-labelledby` property that refers to a visible dialog title", or "a
label specified by `aria-label`". The second snapshot shows the effect: the
same element type gains the name "Delete project?" from its `<h2>`.
`aria-describedby` is optional and supplies the description, which is read
after the name.

### Why not

- A) The description is announced along with the name; it does not replace a missing name.
- C) `aria-modal` tells assistive technology that content outside is inert; it has nothing to do with naming.
- D) Dialog roles do not take their name from content; an `alertdialog` needs `aria-labelledby` or `aria-label` too, plus `aria-describedby`.

### Verified-output

```
--- <dialog id="unnamed">
- dialog:
  - paragraph: Are you sure?
  - button "OK"
--- <dialog id="native" aria-labelledby>
- dialog "Delete project?":
  - heading "Delete project?" [level=2]
  - paragraph: This removes 42 files.
  - button "Cancel"
  - button "Delete"
```

Chromium 149.0.7827.3 via Playwright, `locator.ariaSnapshot()` with each dialog open through `showModal()`.

## frontend-engineering-L3-05-accessible-dialogs-q09

```yaml
id: frontend-engineering-L3-05-accessible-dialogs-q09
format: what-breaks
difficulty: 3
tags: [non-modal, popover, top-layer]
source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/popover
last-verified: 2026-09-28
status: verified
```

### Stem

Your search page's filters drawer was built with `showModal()`, and users
complain they cannot click the results while it is open. Pick the change.

Constraints: the drawer must stay open while results are clicked; it must
paint above a sticky map layer that has its own stacking context; Esc
closes it; browsers from 2024 on.

### Scenario

While the drawer is open, the results list is inert: clicks do nothing and
Tab cannot reach it, because `showModal()` blocks the whole document.

### Options

- A) Open the drawer with `dialog.show()` and add a keydown handler that closes it when Esc is pressed
- B) Give the drawer `popover="auto"` and open it with `showPopover()`, which also closes it on Esc for free
- C) Give the drawer `popover="manual"`, open it with `showPopover()`, and add a keydown handler that closes it on Esc
- D) Keep `showModal()` but set `closedby="any"`, so a click on the results closes the drawer and the user reopens it later

### Answer

C

### Why

"Popovers created using the Popover API are always non-modal" and, when
open, "appear above all other elements in the top layer, and won't be
influenced by parent elements' position or overflow styling" (MDN). An
`auto` popover "can be light dismissed" by "clicking outside it", which a
click on a result is; "manual popovers cannot be light dismissed" and must
be closed explicitly, so Esc is yours to wire. The spec's `show()` steps
add no element to the top layer, only `showModal()` does.

### Tradeoffs

- A) wins when the drawer sits in the same stacking context as everything it must cover — `show()` does not use the top layer, so here the sticky map paints over it.
- B) breaks at the first click on a result — an `auto` popover is light dismissed by a click outside it, so the drawer closes on every result click.
- C) fits — accept: Esc and the close button are wired by hand, since manual popovers do not respond to close requests. It sits in the top layer above the map, is non-modal and stays open while results are clicked.
- D) wins when users set filters first and browse afterwards, so closing on the first outside click is acceptable — here results must be clicked with the drawer open, and everything outside a `showModal()` dialog is inert until it closes.

## frontend-engineering-L3-05-accessible-dialogs-q10

```yaml
id: frontend-engineering-L3-05-accessible-dialogs-q10
format: mcq
difficulty: 3
tags: [aria-hidden, inert, legacy-dialog]
source: https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/
last-verified: 2026-09-28
status: verified
```

### Stem

In a legacy app the settings dialog is rendered as a `<div role="dialog">`
inside `#app`, and screen reader users hear the page behind it while it is
open. Pick the change.

Constraints: the dialog cannot be moved outside `#app` (the view layer
renders it in place), but its element may change; a notifications feed in
the dialog's parent section inserts new sibling elements while the dialog is
open; browsers from 2023 on; the fix ships this sprint.

### Options

- A) Set `aria-hidden="true"` on `#app` while the dialog is open, and remove it again when the dialog closes
- B) Set `inert` on `#app` while the dialog is open, and remove it again when the dialog closes on Cancel or Esc
- C) Set `inert` on every sibling of the dialog and of each of its ancestors up to `#app`, and remove them on close
- D) Replace the container with a native `<dialog>` opened by `showModal()`, which escapes inertness where it sits

### Answer

D

### Why

`inert` makes "the element and all of its flat tree descendants" inert, and
only "modal `<dialog>`s generated with `showModal()` escape inertness,
meaning that they don't inherit inertness from their ancestors" (MDN); the
APG requires that "the dialog element is not a descendant of any element
that has `aria-hidden` set to true". A `showModal()` dialog inside `#app`
blocks the whole document, so an element inserted after it opened is inert
too; attributes set at open time only cover the elements that existed then,
as the rerun below shows.

### Tradeoffs

- A) wins when the dialog is outside the hidden subtree, the APG's legacy layout — here it is a descendant of `#app`, so it is hidden along with the page.
- B) breaks at the dialog itself — `inert` applies to `#app` and everything inside it, dialog included; only a `showModal()` dialog escapes.
- C) wins when the page behind the dialog is static while it is open — inert on every sibling along the ancestor chain leaves the dialog live, but here the feed inserts siblings after open, and those arrive without `inert` and stay focusable (reproduced below).
- D) fits — accept: dialog styling moves to `::backdrop` and the top layer, and Esc closes it by default, which forms with unsaved input must handle. The rest of the document is inert wherever the element sits, including nodes added later.

### Verified-output

```
C: siblings marked inert=2, nav focusable=false
C: sibling inserted after open, focusable=true
D: sibling inserted after showModal(), focusable=false, dialog button focusable=true
```

Chromium 149.0.7827.3 (headless, via Playwright); a `role="dialog"` div inside `#app > section`, a button inserted into the section after opening; for D the div was replaced with a `<dialog>` opened by `showModal()`.

## frontend-engineering-L3-05-accessible-dialogs-q11

```yaml
id: frontend-engineering-L3-05-accessible-dialogs-q11
format: what-breaks
difficulty: 4
tags: [dialog-animation, allow-discrete, overlay]
source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog
last-verified: 2026-09-28
status: verified
```

### Stem

Design wants the native settings dialog to fade out over 200 ms; the first
attempt transitions `opacity` on `dialog`, and the dialog still vanishes
instantly on Close and on Esc. Pick the change.

Constraints: browsers from 2024 on; Esc must keep closing the dialog; the
dialog must stay above the page until the fade ends.

### Scenario

`close()` and the Esc close request set `display: none` and remove the
dialog from the top layer at once, so the `opacity` transition never gets
a frame to run.

### Options

- A) Transition `opacity`, `display` and `overlay` with `transition-behavior: allow-discrete`, with open-state start values in `@starting-style`
- B) Transition `opacity` only and set `display: block` on `dialog:not([open])` so the element stays rendered after it closes
- C) Listen for the `cancel` event and the Close click, `preventDefault()` the close, add a `closing` class and call `close()` from `transitionend`
- D) Animate only the entry with a CSS `animation` on `dialog[open]` and accept that the exit happens instantly

### Answer

A

### Why

MDN's dialog page: for transitions you need `@starting-style` for the
open-state start values, "add `display` to the transitions list so that the
`<dialog>` will remain as `display: block`" during the transition, "include
`overlay` in the transitions list to ensure the removal of the `<dialog>`
from the top layer is deferred until the transition completes", and "set
`transition-behavior: allow-discrete` on the `display` and `overlay`
transitions". `transition-behavior` is Baseline 2024, inside the constraint.

### Tradeoffs

- A) fits — accept: four properties in the transition list and a starting-style block, on browsers from 2024 on. The dialog stays in the top layer and visible until the fade ends, for Close and Esc alike.
- B) breaks at the top layer — `display` is not the only thing that changes on close; the element is removed from the top layer at once, so it drops behind the page even if still rendered.
- C) wins when the browser matrix predates `allow-discrete` — the `cancel` event "fires on a `<dialog>` when the user triggers a close request" and is cancelable (MDN), so a JS fade is possible, at the cost of re-implementing both close paths.
- D) wins when only the entry needs animating — the exit still snaps because `display: none` and the top-layer removal apply immediately.

## frontend-engineering-L3-05-accessible-dialogs-q12

```yaml
id: frontend-engineering-L3-05-accessible-dialogs-q12
format: mcq
difficulty: 3
tags: [alertdialog, session-expiry, interrupting-messages]
source: https://www.w3.org/WAI/ARIA/apg/patterns/alertdialog/
last-verified: 2026-09-28
status: verified
```

### Stem

Your app must warn users mid-form that their session expires in 60 seconds
and let them stay signed in. Pick the pattern.

Constraints: the warning must interrupt and require a response; screen
readers must announce it at once; no auto-dismiss.

### Options

- A) A `role="alert"` live region toast that says the session expires in 60 seconds, shown without any focus change
- B) A modal `<dialog role="alertdialog">` with `aria-labelledby` and `aria-describedby`, and initial focus on "Stay signed in"
- C) A modal `<dialog>` with its default role, `aria-describedby` on the message, and initial focus on the first control
- D) A `role="status"` message inside the form that updates every second with the number of seconds remaining

### Answer

B

### Why

"An alert dialog is a modal dialog that interrupts the user's workflow to
communicate an important message and acquire a response", and the role
"enables assistive technologies and browsers to distinguish alert dialogs
from other dialogs so they have the option of giving alert dialogs special
treatment, such as playing a system alert sound" (APG). The pattern requires
`aria-modal`, a name and `aria-describedby` for the message; a native
`<dialog>` with `showModal()` supplies the modality.

### Tradeoffs

- A) wins when no response is required — a live region announces but does not interrupt, so the user can keep typing past expiry.
- B) fits — accept: a modal that blocks the form for the duration and a required `aria-describedby` for the message. Assistive technology can treat it as an interrupt, and the response is the only way on.
- C) wins when the dialog is routine rather than an interruption — assistive technology cannot tell it from an ordinary dialog, so it gets no special treatment.
- D) breaks at the response — a status message never blocks, so the form keeps accepting input while the session expires.
