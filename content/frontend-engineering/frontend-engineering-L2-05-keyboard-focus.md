---
lesson: frontend-engineering-L2-05-keyboard-focus
title: Keyboard access & focus
skill: frontend-engineering
track: accessibility
level: L2
status: verified
version-pin: "concepts unpinned; code items ran on Node v22.22.3 with jsdom 30.1.1, @testing-library/user-event 14.6.7 and vitest 5.0.2, 2026-09-28"
question-count: 12
updated: 2026-09-28
---

## frontend-engineering-L2-05-keyboard-focus-q01

```yaml
id: frontend-engineering-L2-05-keyboard-focus-q01
format: predict-output
difficulty: 2
tags: [tab-order, tabindex, focusable-elements]
source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/tabindex
last-verified: 2026-09-28
status: verified
```

### Stem

A teammate reviewing the header says "Tab goes through these in DOM
order". The test presses Tab six times from the page body and records the
focused element's id each time; what does it print?

### Code

```js
document.body.innerHTML = `
  <a id="logo" href="/">Acme</a>
  <div id="card" onclick="">Open product</div>
  <a id="help">Help</a>
  <button id="save">Save</button>
  <button id="delete" disabled>Delete</button>
  <input id="search" tabindex="3">
  <button id="menu" tabindex="-1">Menu</button>
  <button id="buy">Buy</button>`
const user = userEvent.setup()
const order = []
for (let i = 0; i < 6; i++) { await user.tab(); order.push(document.activeElement.id || document.activeElement.tagName) }
console.log('Tab x6 from body: ' + order.join(' -> '))
```

### Options

- A) `logo -> card -> help -> save -> search -> buy`
- B) `logo -> save -> search -> buy -> BODY -> logo`
- C) `search -> logo -> save -> buy -> BODY -> search`
- D) `search -> logo -> help -> save -> delete -> buy`

### Answer

C

### Why

MDN: a positive `tabindex` makes an element "focusable in sequential
keyboard navigation, with its order defined by the value of the number",
ahead of everything at `tabindex="0"` or with no attribute, so the search
box comes first. The `div` and the `href`-less anchor are not focusable,
the disabled button "cannot receive focus", and `tabindex="-1"` is "not
reachable via sequential keyboard navigation"; after the last stop focus
returns to the body and the cycle restarts at the search box.

### Why not

- A) Ignores the positive `tabindex` and treats a click-handled `div` and a bare `<a>` as tab stops.
- B) Drops the `search` box's jump to the front only on the second pass; the positive value applies every cycle.
- D) Includes a disabled button and an anchor without `href`, neither of which is in the sequence.

### Verified-output

```
--- Tab x6 from body: search -> logo -> save -> buy -> BODY -> search
```

jsdom 30.1.1, @testing-library/user-event 14.6.7, vitest 5.0.2, Node
v22.22.3.

## frontend-engineering-L2-05-keyboard-focus-q02

```yaml
id: frontend-engineering-L2-05-keyboard-focus-q02
format: mcq
difficulty: 2
tags: [tab-order, positive-tabindex, dom-order]
source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/tabindex
last-verified: 2026-09-28
status: verified
```

### Stem

Design wants the "Buy now" button to be the first thing a keyboard user
reaches on the product page, but it is rendered last in the DOM, after a
40-link header. Pick how to make it first.

Constraints: the visual layout stays; the header is a shared component
owned by another team; the page template is yours.

### Options

- A) Give the button `tabindex="1"` so it comes before everything else on the page
- B) Give the header links `tabindex="-1"` so Tab skips straight to the button
- C) Call `buyButton.focus()` when the page loads so the first Tab starts from it
- D) Render the button earlier in the DOM and position it visually with CSS

### Answer

D

### Why

MDN: "avoid using `tabindex` values greater than 0", because a positive
value pulls one element ahead of every unnumbered element, and elements
that share a value fall back to source order, so the fix scales badly and
surprises anyone reading the DOM. Sequential focus follows source order by
default, so placing the button first in the DOM and moving it with CSS
gives the order with no attributes to maintain.

### Tradeoffs

- A) breaks at the second positive value — every other control on the page now comes after the button, and the next team that wants something "first" starts an arms race of numbers (reproduced in q01: `tabindex="3"` jumped a late input to the front).
- B) breaks at the header itself — links with `tabindex="-1"` are "not reachable via sequential keyboard navigation", so keyboard users lose the navigation entirely.
- C) wins when the page is a single-purpose dialog where stealing focus on load is expected — here a screen reader user landing in the middle of a product page loses the page's context.
- D) fits — accept: DOM order now differs from visual order in one spot, which must be kept coherent so reading order still makes sense.

## frontend-engineering-L2-05-keyboard-focus-q03

```yaml
id: frontend-engineering-L2-05-keyboard-focus-q03
format: debug-snippet
difficulty: 2
tags: [focus-loss, dom-removal, focus-management]
source: https://developer.mozilla.org/en-US/docs/Web/API/HTMLElement/focus
last-verified: 2026-09-28
status: verified
```

### Stem

Keyboard users deleting invoices report that after each delete the next
Tab starts again from the top of the page. The handler removes the row
that contains the focused Delete button; the script and its output are
below. What is the defect?

### Code

```js
document.body.innerHTML = `
  <h1 id="title" tabindex="-1">Invoices</h1>
  <ul><li><button id="del-1">Delete 1</button></li><li><button id="del-2">Delete 2</button></li></ul>`
const b = document.getElementById('del-1')
b.focus()
const before = document.activeElement.id
b.closest('li').remove()                       // what the delete handler does
const after = document.activeElement.id || document.activeElement.tagName
console.log(`focus on #${before}, its <li> removed -> activeElement=${after}`)
```

```
focus on #del-1, its <li> removed -> activeElement=BODY
```

### Options

- A) The test runner drops focus on DOM changes; a real browser keeps it on the removed button's position
- B) Removing the focused element sends focus to the body; focus the next row's button or the heading first
- C) The `<li>` needs `tabindex="0"` so focus can stay on the list item when its button goes away
- D) The Delete button needs `autofocus` so focus returns to it each time the list re-renders

### Answer

B

### Why

Focus belongs to an element; once that element leaves the document there
is nothing to hold it, and `activeElement` falls back to the body, so the
next Tab starts from the beginning. The fix is to decide where focus goes
before the removal and call `focus()` on it, such as the following row's
button or the list heading, which is why the heading carries
`tabindex="-1"`: MDN notes that value makes an element focusable by script
without adding it to the Tab sequence.

### Why not

- A) Browsers behave the same: a removed element cannot stay the active element; some keep a hidden starting point for the next Tab, but nothing is focused and screen readers announce nothing.
- C) A focusable `<li>` would still be removed with its button.
- D) `autofocus` applies when a page or dialog is first shown, not on later re-renders.

### Verified-output

```
--- focus on #del-1, its <li> removed -> activeElement=BODY
```

jsdom 30.1.1, vitest 5.0.2, Node v22.22.3.

## frontend-engineering-L2-05-keyboard-focus-q04

```yaml
id: frontend-engineering-L2-05-keyboard-focus-q04
format: cloze-config
difficulty: 2
tags: [focus-visible, focus-ring, css]
source: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/:focus-visible
last-verified: 2026-09-28
status: verified
```

### Stem

Design accepts a focus ring on buttons for keyboard users but not the
ring that appears after a mouse click. Fill in the pseudo-class.

### Config

```css
.btn:____ {
  outline: 3px solid #005fcc;
  outline-offset: 2px;
}
```

### Answer

`focus-visible`

### Why

MDN: `:focus-visible` applies "while an element matches the `:focus`
pseudo-class and the UA determines via heuristics that the focus should
be made evident on the element", which is the keyboard case; MDN adds that
"focus styles are not required when the user knows where they are putting
focus, such as when they use a pointing device such as a mouse". `:focus`
alone matches after a click too, which is the ring the design rejects.

## frontend-engineering-L2-05-keyboard-focus-q05

```yaml
id: frontend-engineering-L2-05-keyboard-focus-q05
format: what-breaks
difficulty: 2
tags: [focus-visible, outline-none, wcag-2-4-7]
source: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/:focus-visible
last-verified: 2026-09-28
status: verified
```

### Stem

A global stylesheet rule `*:focus { outline: none }` was added years ago
to remove "ugly rings", and the accessibility audit now fails the whole
app under Focus Visible. Pick the change.

Constraints: WCAG 2.2 level AA; design accepts rings for keyboard users
only; supported browsers all implement `:focus-visible`.

### Scenario

A keyboard user tabs through the settings page and cannot tell which
control is focused; pressing Enter toggles a setting they did not mean to.

### Options

- A) Delete the rule and style `:focus-visible` with a visible outline on every interactive element
- B) Keep the rule and add a custom `:focus` style with a visible outline on every interactive element
- C) Keep the rule and toggle a class from `keydown` and `mousedown` listeners that shows an outline only after keyboard use
- D) Keep the rule and set `tabindex="-1"` on decorative controls so fewer elements need a ring

### Answer

A

### Why

WCAG 2.4.7 requires "a mode of operation where the keyboard focus
indicator is visible", and MDN warns that "removing focus styles makes
keyboard navigation inaccessible for sighted users". `:focus-visible`
is the browser's own heuristic for "focus should be made evident", so a
ring appears for keyboard focus and not after a mouse click, which is the
design's requirement with no script.

### Tradeoffs

- A) fits — accept: an outline style to design per component, and rings that also appear when focus is moved by script, which MDN counts as a case where they are required.
- B) wins when the design accepts the ring after mouse clicks as well — here it does not, and `:focus` matches both.
- C) wins when a supported browser lacks `:focus-visible` — MDN's example keeps a `:focus` fallback for that case; here every browser supports it, so the listeners reimplement the built-in heuristic.
- D) breaks at the controls that stay — removing elements from the Tab sequence hides nothing about the rule, and the remaining controls still show no indicator.

## frontend-engineering-L2-05-keyboard-focus-q06

```yaml
id: frontend-engineering-L2-05-keyboard-focus-q06
format: mcq
difficulty: 3
tags: [roving-tabindex, toolbar, composite-widgets]
source: https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/
last-verified: 2026-09-28
status: verified
```

### Stem

The editor's formatting toolbar has 8 `<button>`s (bold, italic, lists,
alignment), and keyboard users complain that reaching the text area takes
8 Tab presses each time. Pick the keyboard design.

Constraints: the buttons stay native `<button>` elements; the toolbar is
one group of related controls; users need every button reachable.

### Options

- A) One Tab stop: the current button gets `tabindex="0"`, the rest `tabindex="-1"`, and arrows move between them
- B) Keep all 8 buttons in the Tab sequence and add a "skip toolbar" link in front of the group
- C) Number the buttons `tabindex="1"` to `tabindex="8"` so they are grouped at the start of the page's sequence
- D) Give each button an `accesskey` so users press one shortcut instead of tabbing through the group

### Answer

A

### Why

The APG toolbar pattern: "Implement focus management so the keyboard tab
sequence includes one stop for the toolbar and arrow keys move focus among
the controls in the toolbar", and notes that grouping controls into
toolbars "can also be an effective way of reducing the number of tab
stops". The roving tabindex is the APG's technique for it: one element
carries `tabindex="0"` and the rest `tabindex="-1"`, updated as focus
moves.

### Tradeoffs

- A) fits — accept: script to move `tabindex` and handle arrow keys, and users must learn that arrows, not Tab, move inside the group.
- B) wins when the controls are unrelated actions rather than one composite — the APG's single-stop convention is for grouped controls; here they form one toolbar, and a skip link still leaves 8 stops for anyone who enters it.
- C) breaks at the rest of the page — positive values put the 8 buttons ahead of every other control on the page, including the editor and the navigation.
- D) breaks at the platform — MDN advises against `accesskey` for general websites because a shortcut that works in one browser and assistive-technology combination may not work in another.

## frontend-engineering-L2-05-keyboard-focus-q07

```yaml
id: frontend-engineering-L2-05-keyboard-focus-q07
format: order-steps
difficulty: 2
tags: [menu-button, keyboard-interaction, focus-return]
source: https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/
last-verified: 2026-09-28
status: verified
```

### Stem

Your "Actions" menu button follows the APG menu button pattern. Order what
happens for a keyboard user who opens the menu, picks the second item, and
ends where they started.

### Steps

- A) Tab moves focus to the "Actions" button
- B) Enter or Down Arrow opens the menu and places focus on the first menu item
- C) Down Arrow moves focus to the second menu item
- D) Enter activates the focused item and the menu closes
- E) Focus returns to the "Actions" button

### Answer

A, B, C, D, E

### Why

The APG menu button pattern: with focus on the button, "Enter: opens the
menu and places focus on the first menu item" and "Down Arrow: opens the
menu and moves focus to the first menu item"; inside the menu the APG's
menu pattern moves focus with the arrow keys and, on Escape or on
activating an item, "may return focus to the invoking context". Focus
returning to the button is what lets the user continue tabbing from where
they were instead of from the top of the page.

## frontend-engineering-L2-05-keyboard-focus-q08

```yaml
id: frontend-engineering-L2-05-keyboard-focus-q08
format: mcq
difficulty: 2
tags: [skip-link, bypass-blocks, wcag-2-4-1]
source: https://www.w3.org/WAI/WCAG22/Techniques/general/G1
last-verified: 2026-09-28
status: verified
```

### Stem

Every page starts with a 60-link header, and the audit fails the site
under Bypass Blocks. Pick the change.

Constraints: WCAG 2.2 level AA; the fix must serve sighted keyboard users
as well as screen-reader users; the header is shared by every page.

### Options

- A) Wrap the header in `<nav>` and the content in `<main>` so landmark navigation can jump past the links
- B) Add a "Skip to content" link as the first focusable element, shown on focus, targeting `<main>`
- C) Give every header link `tabindex="-1"` so the first Tab press lands in the page content
- D) Add `accesskey="m"` to `<main>` so a keyboard shortcut jumps straight to the content

### Answer

B

### Why

WCAG technique G1: "The first interactive item in the web page is a link
to the beginning of the main content", and Bypass Blocks "does not require
that they be visible when they do not have focus", so a link that appears
on focus passes. Sighted keyboard users have no landmark navigation, which
is why the link, not the landmarks alone, is the answer here; the
`tabindex="-1"` on the target lets `focus()` land on it without adding it
to the Tab sequence.

### Tradeoffs

- A) wins when every keyboard user has landmark navigation, as screen readers do — sighted keyboard users tabbing with a browser have none, so 60 links stand between them and the content.
- B) fits — accept: a link that must be styled to appear on focus, and a target that accepts focus.
- C) breaks at the header — links removed from the Tab sequence cannot be reached by keyboard at all, failing 2.1.1 to pass 2.4.1.
- D) breaks at the platform — MDN advises against `accesskey` for general websites, since the shortcut varies by browser and assistive technology and may not work at all.

## frontend-engineering-L2-05-keyboard-focus-q09

```yaml
id: frontend-engineering-L2-05-keyboard-focus-q09
format: debug-snippet
difficulty: 2
tags: [disabled-controls, aria-disabled, focusability]
source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/disabled
last-verified: 2026-09-28
status: verified
```

### Stem

The table's Delete button is `disabled` until a row is selected and shows
a tooltip "Select a row first" on hover; keyboard users say the button
"does not exist". The markup and the Tab sequence from the header test are
below. What is the defect?

### Code

```html
<button id="save">Save</button>
<button id="delete" disabled title="Select a row first">Delete</button>
<input id="search" tabindex="3">
```

```
Tab x6 from body: search -> logo -> save -> buy -> BODY -> search
```

### Options

- A) The button needs `tabindex="0"` so a disabled control is added back to the Tab sequence
- B) The tooltip needs `aria-describedby` so the reason is read when the button is announced
- C) The button is placed after `Save` in the DOM, so the positive `tabindex` on the search box hides it
- D) `disabled` removes it from focus; use `aria-disabled="true"` and ignore clicks until a row is selected

### Answer

D

### Why

MDN: disabled controls "cannot receive focus and are not submitted with
the form", and receive no browsing events "like mouse clicks or
focus-related ones", which is why `delete` is absent from the sequence and
its tooltip unreachable. `aria-disabled="true"` conveys the state to
assistive technology while the element stays focusable; the handler then
ignores activation until a row is selected.

### Why not

- A) `tabindex` does not override `disabled`; a disabled control is skipped whatever its value.
- B) A description is read only when the element is reached, and a disabled button is never reached by Tab.
- C) The positive `tabindex` moves the search box first; it removes nothing, and `Save` right before Delete is in the sequence.

## frontend-engineering-L2-05-keyboard-focus-q10

```yaml
id: frontend-engineering-L2-05-keyboard-focus-q10
format: mcq
difficulty: 2
tags: [spa-navigation, focus-management, route-change]
source: https://web.dev/articles/control-focus-with-tabindex
last-verified: 2026-09-28
status: verified
```

### Stem

In the single-page app, activating a sidebar link swaps the main view, but
screen-reader users hear nothing and the next Tab continues from the
sidebar, so they do not know the page changed. Pick the behaviour after a
client-side navigation.

Constraints: no full reload; each view starts with an `<h1>`; the sidebar
stays mounted across views.

### Options

- A) Scroll the window to the top after the new view renders
- B) Update `document.title` to the new view's name after the swap
- C) Move focus to the new view's `<h1 tabindex="-1">` after it renders
- D) Reload the page on each navigation so the browser resets focus itself

### Answer

C

### Why

A full page load starts focus at the top of the new document; a
client-side swap leaves focus where it was, so nothing tells a screen
reader that new content exists. web.dev: `tabindex="-1"` "removes an
element from the natural tab order, but the element can still be focused
by calling its `focus()` method", which lets the view's heading receive
focus, be announced, and become the starting point for the next Tab.

### Tradeoffs

- A) breaks at the screen reader — scrolling moves the viewport, not focus, so nothing is announced and Tab still continues from the sidebar link.
- B) breaks at the announcement — a title change is not read aloud on its own, and focus is unchanged.
- C) fits — accept: an `<h1>` that accepts focus needs a focus style decision, and every view must render its heading before focus moves.
- D) wins when the app can afford a full document load per navigation — here the constraint rules out reloads, and it discards the sidebar's state.

## frontend-engineering-L2-05-keyboard-focus-q11

```yaml
id: frontend-engineering-L2-05-keyboard-focus-q11
format: what-breaks
difficulty: 2
tags: [keyboard-trap, wcag-2-1-2, rich-text-editor]
source: https://www.w3.org/TR/WCAG22/
last-verified: 2026-09-28
status: verified
```

### Stem

The comment editor captures the Tab key to indent list items, and the
audit fails it under No Keyboard Trap. Pick the change.

Constraints: WCAG 2.2 level AA; product accepts any indent shortcut; the
team's form standard requires Tab and Shift+Tab to move between fields
everywhere, the editor included; the editor is a `contenteditable` region
reached by Tab from the form above.

### Scenario

A keyboard user tabs into the editor and cannot tab out: every Tab inserts
an indent, and Shift+Tab outdents.

### Options

- A) Keep capturing Tab and show "Press Escape, then Tab to leave" inside, with Escape releasing it
- B) Stop capturing Tab; indent and outdent with a different shortcut such as Ctrl+] and Ctrl+[
- C) Keep capturing Tab and add a "click anywhere outside the editor" handler that moves focus out
- D) Give the editor `tabindex="-1"` so keyboard users are never tabbed into it by accident

### Answer

B

### Why

WCAG 2.1.2: if focus can move to a component by keyboard, "then focus can
be moved away from that component using only a keyboard interface, and,
if it requires more than unmodified arrow or tab keys or other standard
exit methods, the user is advised of the method". Leaving Tab alone keeps
the standard exit, and since product accepts any indent shortcut, nothing
justifies the custom exit method and its instructions.

### Tradeoffs

- A) wins when Tab-to-indent is a hard product requirement — 2.1.2 allows a non-standard exit if the user is advised of it; here the form standard requires Tab to move between fields, which an Escape-then-Tab exit breaks.
- B) fits — accept: users of other editors expect Tab to indent and must learn the new shortcut.
- C) breaks at the criterion — a click is not "a keyboard interface", so the trap remains for keyboard-only users.
- D) breaks at 2.1.1 — an editor that cannot be reached by Tab is not operable through a keyboard interface at all.

## frontend-engineering-L2-05-keyboard-focus-q12

```yaml
id: frontend-engineering-L2-05-keyboard-focus-q12
format: mcq
difficulty: 3
tags: [inert, side-drawer, focus-containment]
source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/inert
last-verified: 2026-09-28
status: verified
```

### Stem

While the filter drawer is open over the product list, keyboard users can
tab into the dimmed list behind it and activate "Add to cart" without
seeing it. Pick how the page behind the drawer is handled.

Constraints: the drawer is not a `<dialog>`; the list behind keeps its
DOM; supported browsers all implement the `inert` attribute; screen-reader
users must not reach the list either.

### Options

- A) Set `aria-hidden="true"` on the page content behind the drawer while it is open
- B) Set `tabindex="-1"` on every focusable element behind the drawer while it is open
- C) Set the `inert` attribute on the page content behind the drawer while it is open
- D) Add a focus-trap script that cycles focus among the drawer's controls

### Answer

C

### Why

MDN: when an element is inert, "it along with all of the element's
descendants, including normally interactive elements such as links,
buttons, and form controls are disabled because they cannot receive focus
or be clicked", and they "are hidden from assistive technologies as they
are excluded from the accessibility tree". One attribute on the wrapper
removes the whole list from Tab, click and screen-reader navigation, and
removing it restores everything.

### Tradeoffs

- A) breaks at the Tab key — `aria-hidden` removes the content from the accessibility tree but not from focus, which is why MDN warns "do not use `aria-hidden="true"` on focusable elements".
- B) breaks at the next render — any element added to the list later is focusable again, and the list is still exposed to screen readers.
- C) fits — accept: MDN notes "there is no visual way to tell whether or not an element or its subtree is inert", so the dimming must stay, and the attribute must be removed when the drawer closes.
- D) wins when a supported browser lacks `inert` — here all support it, and a trap only redirects focus without hiding the list from assistive technology.
