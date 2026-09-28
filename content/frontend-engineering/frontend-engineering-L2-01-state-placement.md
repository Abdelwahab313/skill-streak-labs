---
lesson: frontend-engineering-L2-01-state-placement
title: Where state lives
skill: frontend-engineering
track: rendering-state
level: L2
status: verified
version-pin: "React 19.3.0, react-dom 19.3.0, @testing-library/react 16.3.3, vitest 5.0.2, jsdom 30.1.1, Node v22.22.3 — npm, 2026-09-28 (code items); concepts unpinned"
question-count: 12
updated: 2026-09-28
---

## frontend-engineering-L2-01-state-placement-q01

```yaml
id: frontend-engineering-L2-01-state-placement-q01
format: mcq
difficulty: 2
tags: [lifting-state, single-source-of-truth, siblings]
source: https://react.dev/learn/sharing-state-between-components
last-verified: 2026-09-28
status: verified
```

### Stem

The orders page renders `<FilterBar>` and `<OrderTable>` side by side under
`<OrdersPage>`, and each keeps its own copy of the status filter; QA finds
the table sometimes shows "shipped" rows while the bar says "pending".
Where do you put the filter?

Constraints: the two components share `<OrdersPage>` as their direct
parent; nothing else on the page reads the filter; 1 dev, today.

### Options

- A) Keep a copy in each component and sync the table's copy from the bar's with an effect
- B) Move the filter into `<OrdersPage>` and pass it down with its setter as props
- C) Put the filter in a context provided at the app root and read it in both
- D) Put the filter in the global store the checkout flow already uses

### Answer

B

### Why

react.dev calls this "lifting state up": when two components need the same
state, "remove it from both of them, move it to their closest common parent,
and then pass it down to them via props", so that there is "a single source
of truth" for each piece of state. The mismatch QA saw is what two copies
produce; with one copy in the parent, both children render the same value
in the same render.

### Tradeoffs

- A) breaks at the render after a change — the effect copies the bar's value into the table one render later, so one frame shows the mismatched pair QA reported, and two sources of truth remain.
- B) fits — accept: `<OrdersPage>` gains a state variable and two props to thread, and re-renders when the filter changes.
- C) wins when readers are spread across distant subtrees — here both are direct children of one parent, so a root provider is indirection for two props.
- D) wins when the filter must survive route changes or be read outside React — here nothing else reads it.

## frontend-engineering-L2-01-state-placement-q02

```yaml
id: frontend-engineering-L2-01-state-placement-q02
format: mcq
difficulty: 2
tags: [derived-state, redundant-state, render-time-calculation]
source: https://react.dev/learn/you-might-not-need-an-effect
last-verified: 2026-09-28
status: verified
```

### Stem

A profile form keeps `firstName`, `lastName` and a third state variable
`fullName`, updated by an effect whenever either name changes; a reviewer
notes the preview lags one keystroke behind. Pick how `fullName` should be
produced.

Constraints: `fullName` is the two strings joined with a space; it is
rendered in the preview and nowhere else.

### Options

- A) Keep the `fullName` state and update it in the same effect, adding both names to its dependency array
- B) Keep the `fullName` state and set it inside both `onChange` handlers instead of in an effect
- C) Drop the state and the effect; compute `fullName` from the two names during render
- D) Drop the effect and cache `fullName` with `useMemo` keyed on the two names

### Answer

C

### Why

react.dev: "If you can calculate some information from the component's
props or its existing state variables during rendering, you should not put
that information into that component's state", and setting it from an
effect "does an entire render pass with a stale value for `fullName`, then
immediately re-renders with the updated value", which is the lag the
reviewer saw. A join of two strings is computed during render.

### Tradeoffs

- A) breaks at every keystroke — the effect runs after the render that showed the stale name, so the extra render and the one-frame lag remain.
- B) breaks at the next writer — any other code path that sets a name (a reset button, a loaded profile) must remember to update `fullName` too, and the two fall out of sync.
- C) fits — accept: the join runs on every render of the form, which for two strings costs nothing measurable.
- D) wins when the derivation is expensive enough to measure — here it is a string join, and the memo adds a comparison per render for no saving.

## frontend-engineering-L2-01-state-placement-q03

```yaml
id: frontend-engineering-L2-01-state-placement-q03
format: debug-snippet
difficulty: 3
tags: [reset-on-prop-change, key-reset, effect-reset]
source: https://react.dev/learn/you-might-not-need-an-effect
last-verified: 2026-09-28
status: verified
```

### Stem

Support sees a comment typed for one user briefly appear under the next
user's profile before clearing. The component and the render log from a
test that switches `userId` from 1 to 2 are below. What is the fix?

### Code

```jsx
function CommentEffect({ userId }) {
  const [comment, setComment] = useState('')
  useEffect(() => { setComment('') }, [userId])
  log(`user=${userId} comment=${JSON.stringify(comment)}`)
  return <input value={comment} onChange={(e) => setComment(e.target.value)} />
}
```

```
--- renders after userId 1 -> 2
user=2 comment="hi ana"
user=2 comment=""
```

### Options

- A) Add `comment` to the effect's dependency array so the reset runs whenever either value changes
- B) Call `setComment('')` from the parent's user-picker `onChange`, before the new `userId` is passed down
- C) Wrap the input in `useMemo` keyed on `userId` so the old value is not rendered for the new user
- D) Render `<CommentEffect key={userId} userId={userId} />` so React recreates the component with fresh state

### Answer

D

### Why

An effect runs after the commit, so react.dev warns the component "will
first render with the stale value, and then render again": the log shows
user 2 rendered with "hi ana" before the reset. react.dev's answer is a
`key` from the outer component: "Whenever the key changes, React will
recreate the DOM and reset the state", so the first render for user 2
already has an empty comment, as the keyed sibling in the rerun shows.

### Why not

- A) The dependency list decides when the effect runs, not when; it still runs after the stale render.
- B) The parent has no access to the child's state, and even a prop-driven reset would still be a render behind.
- C) `useMemo` caches a value; it does not reset state or skip a render.

### Verified-output

```
--- renders after userId 1 -> 2
effect  user=2 comment="hi ana"
key     user=2 comment=""
effect  user=2 comment=""
```

React 19.3.0, @testing-library/react 16.3.3, vitest 5.0.2, jsdom 30.1.1,
Node v22.22.3; `effect` is the component above, `key` is an identical
component without the effect, rendered as `<CommentKeyed key={userId}>`;
both had "hi ana" typed before the switch.

## frontend-engineering-L2-01-state-placement-q04

```yaml
id: frontend-engineering-L2-01-state-placement-q04
format: predict-output
difficulty: 2
tags: [state-preservation, tree-position, conditional-render]
source: https://react.dev/learn/preserving-and-resetting-state
last-verified: 2026-09-28
status: verified
```

### Stem

A teammate expects the score to reset when the scoreboard switches from
Ana to Bo, since "a different Counter is rendered". The test clicks Ana's
button twice, then switches; what does it print?

### Code

```jsx
function Counter({ person }) {
  const [n, setN] = useState(0)
  return <button onClick={() => setN(n + 1)}>{person}: {n}</button>
}
function App({ isAna }) {
  return <div>{isAna ? <Counter person="Ana" /> : <Counter person="Bo" />}</div>
}

const { rerender, container } = render(<App isAna />)
fireEvent.click(container.querySelector('button'))
fireEvent.click(container.querySelector('button'))
const before = container.textContent
rerender(<App isAna={false} />)
console.log(`before: ${before}\nafter:  ${container.textContent}`)
```

### Options

- A) `before: Ana: 2` then `after:  Bo: 2`
- B) `before: Ana: 2` then `after:  Bo: 0`
- C) `before: Ana: 2` then `after:  Ana: 2`
- D) `before: Ana: 2` then an error about two components at one position

### Answer

A

### Why

react.dev: "Same component at the same position preserves state". Both
branches put a `Counter` as the first child of the same `div`, so React
sees the same component at the same position and keeps its state; only the
`person` prop changes. To reset, render the two with different `key`s,
which react.dev describes as making the key "part of the position".

### Why not

- B) Assumes a different JSX element means a different instance; position in the tree decides, not the source line.
- C) The `person` prop did change, so the label re-renders as Bo.
- D) Rendering one of two components conditionally at a position is ordinary React.

### Verified-output

```
--- same position
before: Ana: 2
after:  Bo: 2
```

React 19.3.0, @testing-library/react 16.3.3, vitest 5.0.2, jsdom 30.1.1,
Node v22.22.3.

## frontend-engineering-L2-01-state-placement-q05

```yaml
id: frontend-engineering-L2-01-state-placement-q05
format: what-breaks
difficulty: 2
tags: [props-to-state, stale-copy, initial-state]
source: https://react.dev/learn/choosing-the-state-structure
last-verified: 2026-09-28
status: verified
```

### Stem

`<InvoiceList items={items}>` copies its prop into state with
`useState(items)` so it can track which row is selected. Pick the fix.

Constraints: the parent refetches `items` every 30 seconds; the list only
reads the rows and highlights one; the selected row must survive a refetch.

### Scenario

The parent refetches and passes 3 items; the list keeps showing the 2 it
mounted with.

### Options

- A) Render the rows from the `items` prop directly and keep only `selectedId` in state
- B) Keep the copy and add `useEffect(() => setRows(items), [items])` to refresh it
- C) Give the list `key={items.length}` so it remounts with the new rows
- D) Lift the `rows` copy into the parent and pass it down with the fetch result

### Answer

A

### Why

react.dev's rule against redundant state: information that can be
calculated from props during rendering should not be put into state. The
`useState` argument is used only on the first render, so the copy froze
at 2 rows (reproduced below), while a component that reads the prop showed
3. The one thing the list owns, the selection, stays in state as an id.

### Tradeoffs

- A) fits — accept: `selectedId` can point at a row the refetch removed, so the render must handle a missing match.
- B) breaks at the render after each refetch — the copy is one render behind, and any local edit to `rows` is overwritten every 30 seconds.
- C) wins when a full reset on each refetch is wanted — here a remount discards the selection the constraint says must survive.
- D) wins when the child must edit a draft of the rows before saving — here it only reads them, and a copy in the parent still needs syncing with the fetch.

### Verified-output

```
--- parent refetched [a,b] -> [a,b,c]
copy: a,b
prop: a,b,c selected=a
```

React 19.3.0, @testing-library/react 16.3.3, vitest 5.0.2, jsdom 30.1.1,
Node v22.22.3; `copy` uses `useState(items)`, `prop` renders `items` and
keeps only the selection in state.

## frontend-engineering-L2-01-state-placement-q06

```yaml
id: frontend-engineering-L2-01-state-placement-q06
format: mcq
difficulty: 2
tags: [url-state, query-string, shareable-links]
source: https://developer.mozilla.org/en-US/docs/Web/API/URLSearchParams
last-verified: 2026-09-28
status: verified
```

### Stem

Sales reps filter the customer list by region and plan, then paste the
link to a colleague, who lands on the unfiltered list; a reload also drops
the filters. Where do the filters live?

Constraints: filters must survive reload and be shareable by link; the app
uses a client-side router; 2 devs, one sprint.

### Options

- A) In `useState` inside the list page, initialized from defaults on mount
- B) In the URL query string, read with `URLSearchParams` and rewritten on change
- C) In `localStorage`, read on mount and written on every change
- D) In a context provider at the app root, so other pages can read them too

### Answer

B

### Why

A pasted link carries only the URL, and a reload starts from it, so state
that must survive both has to be in the URL. `URLSearchParams` "defines
utility methods to work with the query string of a URL" (MDN): the page
reads `region` and `plan` from it on load and updates it as the user
filters, so the address bar is the single source of truth for the filter.

### Tradeoffs

- A) breaks at reload — component state is discarded with the component, and the colleague's copy of the link has no way to carry it.
- B) fits — accept: every filter value must serialize to a string and be parsed and validated on load.
- C) wins when the setting is personal and not meant to travel, such as a theme — here the colleague's browser has a different localStorage.
- D) breaks at the pasted link — context lives in one tab's memory; the colleague's tab starts empty.

## frontend-engineering-L2-01-state-placement-q07

```yaml
id: frontend-engineering-L2-01-state-placement-q07
format: cloze-config
difficulty: 2
tags: [key-reset, prop-change, component-identity]
source: https://react.dev/learn/you-might-not-need-an-effect
last-verified: 2026-09-28
status: verified
```

### Stem

`<Profile>` holds a draft comment in state, and the draft must be thrown
away whenever the page switches to another user. Fill in the prop that
makes React discard `Profile` and its state when `userId` changes.

### Config

```jsx
export default function ProfilePage({ userId }) {
  return <Profile userId={userId} ____={userId} />
}

function Profile({ userId }) {
  const [comment, setComment] = useState('')
  // ...
}
```

### Answer

`key`

### Why

react.dev's recipe for resetting all state when a prop changes is to split
the component in two and "pass a `key` attribute from the outer component
to the inner one": when the key changes, "React will recreate the DOM and
reset the state of the `Profile` component and all of its children". The
key becomes part of the component's identity, so a new user means a new
instance rather than a reused one.

## frontend-engineering-L2-01-state-placement-q08

```yaml
id: frontend-engineering-L2-01-state-placement-q08
format: order-steps
difficulty: 2
tags: [lifting-state, refactor-steps, props]
source: https://react.dev/learn/sharing-state-between-components
last-verified: 2026-09-28
status: verified
```

### Stem

Two accordion panels each own an `isActive` flag, and product wants only
one open at a time. Order the refactor that lifts the flag into the
`Accordion` parent, as react.dev walks it.

### Steps

- A) Remove the `isActive` state from each `Panel`
- B) Pass a hardcoded `isActive` value from `Accordion` to each `Panel` as a prop
- C) Add an `activeIndex` state variable to `Accordion`
- D) Pass `isActive` and an `onShow` handler from that state down to each `Panel`

### Answer

A, B, C, D

### Why

react.dev's steps are: "Remove state from the child components", "Pass
hardcoded data from the common parent", then "Add state to the common
parent and pass it down together with the event handlers". Hardcoding
first proves the children render correctly from props before the parent
owns the logic; the handlers come last because the child needs a way to
ask the parent to change what it can no longer change itself.

## frontend-engineering-L2-01-state-placement-q09

```yaml
id: frontend-engineering-L2-01-state-placement-q09
format: mcq
difficulty: 2
tags: [context, prop-drilling, theme]
source: https://react.dev/learn/passing-data-deeply-with-context
last-verified: 2026-09-28
status: verified
```

### Stem

The current `theme` is passed as a prop through six component levels to
reach about 30 leaf components that read it; adding a new leaf means
editing every layer above it. Pick how `theme` reaches its readers.

Constraints: the theme changes only when the user toggles it; the
intermediate components never use it; 2 devs.

### Options

- A) Keep passing `theme` as a prop through the six levels, adding it to each new layer as needed
- B) Extract the intermediate components and pass the leaves in as `children`, so no layer forwards `theme`
- C) Provide `theme` through a context at the top and read it with `useContext` in the leaves
- D) Store `theme` in a module-level variable that the leaves read during render

### Answer

C

### Why

react.dev names "the current color theme" as a case for context, which
lets a component "pass down any information needed by the entire subtree"
without threading it through components that do not use it. The page also
asks you to try props or `children` first; with six levels and 30 readers
that never share a wrapper, neither removes the forwarding. A rarely
changing value keeps context's re-render cost negligible.

### Tradeoffs

- A) breaks at the next new leaf — every layer above it must be edited to forward a prop it never reads, and one missed layer renders the leaf with `undefined`.
- B) wins when one or two wrapper layers are in the way — react.dev suggests it before context; here the 30 leaves sit under different wrappers six levels deep.
- C) fits — accept: every reader re-renders on a theme toggle, and the dependency on the provider is invisible in the leaf's props.
- D) breaks at the toggle — a module variable does not trigger re-renders, so leaves that are not otherwise re-rendered keep the old theme.

## frontend-engineering-L2-01-state-placement-q10

```yaml
id: frontend-engineering-L2-01-state-placement-q10
format: mcq
difficulty: 3
tags: [context-rerender, split-contexts, memo]
source: https://react.dev/reference/react/useContext
last-verified: 2026-09-28
status: verified
```

### Stem

One `AppContext` carries `{ user, cart }`; about 200 components read only
`user`, and profiling shows all of them re-rendering on every cart change,
several times a second during checkout. Pick the fix.

Constraints: the `user` readers are spread across the app; `cart` changes
on every quantity click; the provider is yours to change.

### Options

- A) Wrap the provider's value in `useMemo` keyed on `user` and `cart`, so the object identity is stable
- B) Wrap the 200 `user` readers in `React.memo` so they skip renders whose props are unchanged
- C) Move `cart` into a store with selector subscriptions and keep `user` in the context
- D) Split into a `UserContext` and a `CartContext`, so `user` readers subscribe only to `user`

### Answer

D

### Why

react.dev: "React automatically re-renders all the children that use a
particular context starting from the provider that receives a different
value", and "skipping re-renders with `memo` does not prevent the children
receiving fresh context values". A context is one subscription, so any
change to the object reaches every reader; two contexts give `user`
readers a value that does not change on cart clicks. In the rerun a memoized
reader of the combined context rendered 3 times for 3 cart updates, and a
reader of a user-only context 0 times.

### Tradeoffs

- A) breaks at the first quantity click — the memoized object is recomputed because `cart` changed, so its identity changes and every reader re-renders.
- B) breaks at the same click — `memo` compares props, and context values bypass props (reproduced: the memoized reader re-rendered 3 times).
- C) wins when cart updates are so frequent that even cart readers need per-field selectors — here the readers to protect are the `user` ones, and a second context does that with no new library.
- D) fits — accept: two providers to nest and two hooks to import; components that need both read both.

### Verified-output

```
--- 3 cart updates
memo consumer of {user, cart} context re-rendered: 3
memo consumer of user-only context re-rendered: 0
```

React 19.3.0, @testing-library/react 16.3.3, vitest 5.0.2, jsdom 30.1.1,
Node v22.22.3; both consumers are wrapped in `memo` and take no props.

## frontend-engineering-L2-01-state-placement-q11

```yaml
id: frontend-engineering-L2-01-state-placement-q11
format: debug-snippet
difficulty: 2
tags: [duplicated-state, selected-id, state-structure]
source: https://react.dev/learn/choosing-the-state-structure
last-verified: 2026-09-28
status: verified
```

### Stem

Renaming a snack in the list below updates the list but not the "Selected"
panel, which keeps the old title. What is the defect?

### Code

```jsx
function Menu() {
  const [items, setItems] = useState(initialItems)          // [{ id, title }]
  const [selectedItem, setSelectedItem] = useState(items[0])

  function handleItemChange(id, e) {
    setItems(items.map((it) => (it.id === id ? { ...it, title: e.target.value } : it)))
  }
  return (
    <>
      {items.map((it) => (
        <li key={it.id}>
          <input value={it.title} onChange={(e) => handleItemChange(it.id, e)} />
          <button onClick={() => setSelectedItem(it)}>Choose</button>
        </li>
      ))}
      <p>Selected: {selectedItem.title}</p>
    </>
  )
}
```

### Options

- A) `handleItemChange` must also call `setSelectedItem` with the updated object when the edited id matches
- B) `selectedItem` duplicates an object from `items`; hold `selectedId` and find the item during render
- C) The `items.map` in `handleItemChange` must be replaced with an in-place assignment so both references update
- D) `useState(items[0])` must be `useState(() => items[0])` so the selection is derived lazily on each render

### Answer

B

### Why

react.dev's "Avoid duplication in state" uses this very menu: a
`selectedItem` object "creates a duplication with objects inside `items`",
so an edit to the list leaves the copy stale. Its fix is to "hold the
`selectedId` in state, and then get the `selectedItem` by searching the
`items` array" during render, which cannot fall out of sync because there
is only one copy of the title.

### Why not

- A) Patches one writer; any other edit path, or a reorder, has to remember the same patch, and two copies remain.
- C) Mutating state in place is the bug react.dev's immutability rules exist to prevent; React would not re-render at all.
- D) A lazy initializer runs once on mount, same as the eager form; it does not re-derive anything.

## frontend-engineering-L2-01-state-placement-q12

```yaml
id: frontend-engineering-L2-01-state-placement-q12
format: mcq
difficulty: 2
tags: [state-lifetime, unmount, tabs]
source: https://react.dev/learn/preserving-and-resetting-state
last-verified: 2026-09-28
status: verified
```

### Stem

The ticket editor has "Reply" and "Notes" tabs rendered as
`{tab === 'reply' ? <Reply /> : <Notes />}`; users lose a half-written
reply when they peek at Notes. Pick where the draft text lives.

Constraints: the draft must survive tab switches but not a page reload;
while mounted, `Reply` holds open a typing-indicator connection that must
close when the agent switches to Notes; the `Reply` textarea keeps its own
state today; 1 dev, this week.

### Options

- A) Lift the draft text into the component that renders the tabs and pass it to `Reply` as props
- B) Keep `Reply` mounted and hide it with `display: none` while Notes is shown
- C) Write the draft to `localStorage` on every keystroke and read it back when `Reply` mounts
- D) Give `<Reply key="reply" />` a stable key so React keeps its state while Notes is shown

### Answer

A

### Why

react.dev: state is tied to a component's position in the tree, and "if it
gets removed, or a different component gets rendered at the same position,
React discards its state". Switching tabs renders `Notes` at `Reply`'s
position, so `Reply` and its draft are gone; state that must outlive a
component belongs in an ancestor that stays mounted across the switch.

### Tradeoffs

- A) fits — accept: the tabs component re-renders on every keystroke in the reply, and `Reply` becomes a controlled component.
- B) wins when the tab's DOM must persist too, such as scroll position or a picked file, and nothing it runs must stop — here a hidden but mounted `Reply` keeps its typing-indicator connection open, which the constraint forbids.
- C) wins when the draft must survive a reload or a closed tab — here it must not, and writing storage per keystroke is more machinery than lifting one string.
- D) breaks at the tab switch — a key only distinguishes siblings that are rendered; a component that is not rendered at all has its state discarded whatever its key.
