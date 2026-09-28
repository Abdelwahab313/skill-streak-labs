---
lesson: frontend-engineering-BR-02-state-architecture-defense
title: "State architecture: defend your choice"
skill: frontend-engineering
track: rendering-state
level: BR
status: verified
version-pin: "React 19.3.0, react-dom 19.3.0, esbuild 0.28.2, Node v22.22.3, Chromium 153.0.8010.12 via Playwright 1.63.0 (code items); @tanstack/react-query docs read 2026-09-28 (query-core 5.104.0); concepts unpinned"
question-count: 10
updated: 2026-09-28
---

## frontend-engineering-BR-02-state-architecture-defense-q01

```yaml
id: frontend-engineering-BR-02-state-architecture-defense-q01
format: mcq
difficulty: 4
tags: [server-state, client-state, query-cache]
source: https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults
last-verified: 2026-09-28
status: verified
```

### Stem

You chose a query cache for server data and kept the global store for UI
state only; the reviewer wants one Redux-style store "as a single source of
truth". Pick what you ship.

Constraints: 40 endpoints; lists must refresh on focus and reconnect, requests
must be deduplicated and retried; 4 devs, one quarter; UI state is filters,
selection and modals.

### Options

- A) Keep server data in the query cache and the store for UI state only
- B) One store with hand-written slices that fetch, cache and invalidate each endpoint's data
- C) One store that subscribes to the query cache and copies every result into a slice
- D) The query cache for everything, with UI state as queries whose `queryFn` returns local values

### Answer

A

### Why

The query cache's defaults are the behaviors the constraints list: stale
data "refetched automatically in the background when: New instances of the
query mount, The window is refocused, The network is reconnected", failed
queries "silently retried 3 times", results "structurally shared" (TanStack).
Server data has a lifecycle the store does not model, and UI state has no
server to refetch from; one truth per kind of state is the single source.
Probe: a selected row that must survive navigation is UI state with a URL
shape, so it goes into the route (or the store keyed by route), not the
cache, whose entries can be garbage-collected or refetched under it.

### Tradeoffs

- A) fits — accept: two state models to learn, and a rule for which data goes where that reviews must enforce.
- B) wins when server data is small and static, such as flags read once at boot — here 40 endpoints each need focus refetch, dedupe and retry written by hand.
- C) breaks at the copy — after a refetch the slice holds the old data until the subscription writes, and every consumer must know which copy is current.
- D) wins when UI state is itself server-persisted, such as saved views — here filters and modals have no server, and a garbage-collected "query" drops the open modal.

### Probe

The selected row must survive a navigation to the detail page and back. Where does it live?

## frontend-engineering-BR-02-state-architecture-defense-q02

```yaml
id: frontend-engineering-BR-02-state-architecture-defense-q02
format: what-breaks
difficulty: 4
tags: [context, re-renders, provider-value]
source: https://react.dev/reference/react/useContext
last-verified: 2026-09-28
status: verified
```

### Stem

You chose one `AppContext` holding `{ user, cart, addToCart }` for the
storefront; adding to the cart now re-renders all 200 product rows, which
read only `user`. Pick the change that keeps context defensible.

Constraints: rows read only `user`; the cart changes on every add; no new
library this sprint; the rows sit six levels below the provider.

### Scenario

The rerun below shows one add re-rendering 200 rows under the single
context; INP on "add" is 240 ms.

### Options

- A) Wrap each row in `memo` so rows whose props are unchanged skip the render
- B) Move the cart into an external store read through `useSyncExternalStore` with a selector per row
- C) Lift the cart to the rows' parent and pass it down as props through the six levels
- D) Split the context per concern (`UserContext`, `CartContext`) and memoize each provider's value

### Answer

D

### Why

"React automatically re-renders all the children that use a particular
context starting from the provider that receives a different value", compared
with `Object.is`, and "Skipping re-renders with memo does not prevent the
children receiving fresh context values" (react.dev). A row that reads only
`UserContext` never sees the cart's value change; with the rerun's split
providers, one add re-rendered the cart badge and zero rows. Probe: a row
that also needs "in cart" reads a derived per-row value; a context still
re-renders every reader on each add, so that value comes as a prop from a
memoized parent, or from a store subscription with a per-row selector.

### Tradeoffs

- A) breaks at the first add — memoization covers props only, and the rows are context readers, so all 200 re-render anyway (rerun: `A.row=200`).
- B) wins when rows need slices of a fast-changing object, such as per-row drag positions — here the rows do not read the cart at all, and it means a store layer this sprint.
- C) wins when the tree is shallow — six levels of pass-through props re-render every intermediate on each add.
- D) fits — accept: one provider per concern and a `useMemo` around each value object, or the value's new identity re-renders every reader again.

### Verified-output

```
initial mount     : A.cart=1 A.row=200 B.cart=1 B.row=200
A: one context, add to cart : A.cart=1 A.row=200 B.cart=0 B.row=0
B: split contexts, add to cart: A.cart=0 A.row=0 B.cart=1 B.row=0
```

React 19.3.0 in Chromium 153.0.8010.12 via Playwright 1.63.0, bundled with
esbuild 0.28.2 on Node v22.22.3; `A` is one context with an unmemoized value,
`B` is `UserContext` plus a memoized `CartContext`, rows are `memo`
components reading only the user.

### Probe

Rows must now show an "in cart" badge. Which of the two contexts do they read, and what re-renders?

## frontend-engineering-BR-02-state-architecture-defense-q03

```yaml
id: frontend-engineering-BR-02-state-architecture-defense-q03
format: debug-snippet
difficulty: 4
tags: [use-sync-external-store, snapshot, infinite-loop]
source: https://react.dev/reference/react/useSyncExternalStore
last-verified: 2026-09-28
status: verified
```

### Stem

You chose `useSyncExternalStore` to read the app's plain-object store, and the
first component using it renders nothing and logs the error below. What is
the defect?

### Code

```jsx
const store = { state: { items: [1, 2, 3], filter: 'all' }, listeners: new Set(),
  subscribe: (l) => { store.listeners.add(l); return () => store.listeners.delete(l) } }
const getSnapshot = () => ({ ...store.state })
function View() { const s = useSyncExternalStore(store.subscribe, getSnapshot); return <p>{s.items.length} items</p> }
```

```
console.error: The result of getSnapshot should be cached to avoid an infinite loop
uncaught: Maximum update depth exceeded. This can happen when a component repeatedly calls setState inside componentWill
```

### Options

- A) `subscribe` must return the cleanup; returning it from an arrow with a body makes React resubscribe every render
- B) `getSnapshot` must be wrapped in `useCallback` so React receives a stable function identity across renders
- C) `getSnapshot` builds a new object on every call; return `store.state` itself and replace it immutably when the store changes
- D) `getServerSnapshot` is missing, so the hydration render and the client render disagree and loop

### Answer

C

### Why

"While the store has not changed, repeated calls to getSnapshot must return
the same value. If the store changes and the returned value is different (as
compared by Object.is), React re-renders the component" (react.dev). A spread
is a new object each call, so every check says "changed" and React
re-renders until it gives up. Returning the stored object makes the check
stable; the store then replaces `state` with a new object on each change.
Probe: a mutable store cannot hand out its live object, so the caveat applies:
"return a new immutable snapshot if the data has changed. Otherwise, return a
cached last snapshot".

### Why not

- A) The arrow returns the deletion closure; a fresh `subscribe` identity would resubscribe, not loop, and here it is a stable property.
- B) Function identity is not compared; the returned value is, so a memoized function returning a new object loops the same way.
- D) `getServerSnapshot` matters only for server rendering; this page is client-rendered, and its absence throws on the server rather than looping.

### Verified-output

```
--- getSnapshot returns the stored object
  rendered: "3 items"
--- getSnapshot returns a new object each call
  console.error: The result of getSnapshot should be cached to avoid an infinite loop
  uncaught: Maximum update depth exceeded. This can happen when a component repeatedly calls setState inside componentWill
  rendered: ""
```

React 19.3.0 development build in Chromium 153.0.8010.12 via Playwright
1.63.0, bundled with esbuild 0.28.2 on Node v22.22.3.

### Probe

The store is a class with setters that mutate in place. What does `getSnapshot` return then?

## frontend-engineering-BR-02-state-architecture-defense-q04

```yaml
id: frontend-engineering-BR-02-state-architecture-defense-q04
format: order-steps
difficulty: 4
tags: [transitions, interruptible-render, use-transition]
source: https://react.dev/reference/react/useTransition
last-verified: 2026-09-28
status: verified
```

### Stem

A tab switch in your dashboard calls `startTransition(() => setTab(next))`,
which re-renders a 2,000-row grid, and the user starts typing in the search
box halfway through. Order what React does, first to last.

### Steps

- A) `startTransition` calls the function immediately, on the same tick
- B) The `setTab` update scheduled inside it is marked as a Transition
- C) React renders the new tab in the background; `isPending` is true
- D) The keystroke's update is handled first and the tab render is restarted afterwards
- E) The tab render completes and commits; `isPending` turns false

### Answer

A, B, C, D, E

### Why

"The function you pass to startTransition is called immediately, marking all
state updates that happen while it executes as Transitions", and "A state
update marked as a Transition will be interrupted by other state updates …
React will restart the rendering work on the chart component after handling
the input update" (react.dev). The grid render is interruptible work that
yields to the urgent keystroke and then starts over. Probe: the search box
itself cannot be driven by a transition, since "Transition updates can't be
used to control text inputs"; its value stays an urgent update, and the
expensive consumer reads it through `useDeferredValue`.

### Probe

A teammate wraps the search box's `setQuery` in the same `startTransition`. What happens to typing?

## frontend-engineering-BR-02-state-architecture-defense-q05

```yaml
id: frontend-engineering-BR-02-state-architecture-defense-q05
format: predict-output
difficulty: 4
tags: [context, memo, render-counts]
source: https://react.dev/reference/react/memo
last-verified: 2026-09-28
status: verified
```

### Stem

The review page renders two variants of the storefront side by side, counts
renders per component, and clicks "add to cart" in each. What are the two
lines after the initial mount?

### Code

```jsx
// A: one context, value rebuilt on every render of AppA
const AppCtx = createContext(null)
const RowA = memo(function RowA({ i }) { count('A.row'); const { user } = useContext(AppCtx); return <li>{user.name} {i}</li> })
const CartA = () => { count('A.cart'); const { cart } = useContext(AppCtx); return <span>{cart.length}</span> }
function AppA() {
  const [user] = useState({ name: 'ana' }); const [cart, setCart] = useState([])
  const value = { user, cart, addToCart: (sku) => setCart((c) => [...c, sku]) }
  return <AppCtx.Provider value={value}><button id="addA" onClick={() => value.addToCart('x')}>add</button><CartA /><ul>{Array.from({ length: 200 }, (_, i) => <RowA key={i} i={i} />)}</ul></AppCtx.Provider>
}
// B: one context per concern, memoized cart value
const UserCtx = createContext(null); const CartCtx = createContext(null)
const RowB = memo(function RowB({ i }) { count('B.row'); const user = useContext(UserCtx); return <li>{user.name} {i}</li> })
const CartB = () => { count('B.cart'); const { cart } = useContext(CartCtx); return <span>{cart.length}</span> }
function AppB() {
  const [user] = useState({ name: 'ana' }); const [cart, setCart] = useState([])
  const cartValue = useMemo(() => ({ cart, addToCart: (sku) => setCart((c) => [...c, sku]) }), [cart])
  return <UserCtx.Provider value={user}><CartCtx.Provider value={cartValue}><button id="addB" onClick={() => cartValue.addToCart('x')}>add</button><CartB /><ul>{Array.from({ length: 200 }, (_, i) => <RowB key={i} i={i} />)}</ul></CartCtx.Provider></UserCtx.Provider>
}
```

### Options

- A) `A: A.cart=1 A.row=0` · `B: B.cart=1 B.row=0`
- B) `A: A.cart=1 A.row=200` · `B: B.cart=1 B.row=0`
- C) `A: A.cart=1 A.row=200` · `B: B.cart=1 B.row=200`
- D) `A: A.cart=1 A.row=200` · `B: B.cart=0 B.row=0`

### Answer

B

### Why

"Even when a component is memoized, it will still re-render when a context
that it's using changes" (react.dev, memo). In A the provider value is a new
object on every render of `AppA`, so the add re-renders every reader, rows
included. In B the rows read `UserCtx`, whose value is the same `user` object
as before, so `Object.is` says unchanged; only `CartB` reads the changed
`CartCtx`. Probe: a re-render of `AppB` for an unrelated reason leaves both
values referentially intact (`user` from state, `cartValue` memoized on
`cart`), so no reader re-renders.

### Why not

- A) Assumes `memo` shields rows from context; it compares props only.
- C) Assumes any provider re-render re-renders its readers; readers re-render only when their context's value changes by `Object.is`.
- D) Assumes `useMemo` freezes the cart value; it recomputes when `cart` changes, so the badge does re-render.

### Verified-output

```
initial mount     : A.cart=1 A.row=200 B.cart=1 B.row=200
A: one context, add to cart : A.cart=1 A.row=200 B.cart=0 B.row=0
B: split contexts, add to cart: A.cart=0 A.row=0 B.cart=1 B.row=0
```

React 19.3.0 production build in Chromium 153.0.8010.12 via Playwright
1.63.0, bundled with esbuild 0.28.2 on Node v22.22.3; counters reset after
each line.

### Probe

`AppB` re-renders because a route parameter changed. Which rows render?

## frontend-engineering-BR-02-state-architecture-defense-q06

```yaml
id: frontend-engineering-BR-02-state-architecture-defense-q06
format: mcq
difficulty: 4
tags: [url-state, duplication, navigation]
source: https://react.dev/learn/choosing-the-state-structure
last-verified: 2026-09-28
status: verified
```

### Stem

You chose the URL query string as the home of the reports page's twelve
filters instead of the store; the reviewer says parsing the URL on every
render is slower and wants the store back. Pick what you ship.

Constraints: filtered views must be shareable by link; the back button must
restore the previous filters; every filter value is a short string; parsing
twelve parameters takes under a millisecond.

### Options

- A) Keep the twelve filters in the store only and reset them to their defaults on every page load
- B) Keep the filters in the store as the source of truth and mirror them into the URL query string with an effect after each change
- C) Read the filters from the URL on each render and change them by pushing a new URL, with no copy in the store
- D) Keep the filters in `sessionStorage` keyed by tab and restore them from there whenever the page loads

### Answer

C

### Why

The URL already satisfies both constraints by construction: a link carries
it and the history stack restores it. Keeping a second copy is the case
react.dev warns about: "When the same data is duplicated between multiple
state variables … it is difficult to keep them in sync", and a store-plus-URL
mirror disagrees exactly on back navigation, when the URL changes without
the store. Probe: a 500-item selection does not fit a URL, so it becomes a
server-saved view whose id is the URL parameter; the URL keeps holding the
identity, not the payload.

### Tradeoffs

- A) wins when links must not carry the filter values, such as filters that reveal secrets — here sharing is the requirement.
- B) breaks at the back button — the URL changes and the store does not, so the page shows the new URL with the old filters until something re-syncs them.
- C) fits — accept: every filter must serialize to a short string, and each change is a history entry.
- D) wins when per-tab persistence without sharing is wanted — here a colleague opening the link gets no filters.

### Probe

Product adds a "selected rows" filter with up to 500 ids. Does the URL still own it?

## frontend-engineering-BR-02-state-architecture-defense-q07

```yaml
id: frontend-engineering-BR-02-state-architecture-defense-q07
format: what-breaks
difficulty: 4
tags: [redundant-state, derived-state, selection]
source: https://react.dev/learn/choosing-the-state-structure
last-verified: 2026-09-28
status: verified
```

### Stem

You chose to keep `selectedItem` (a copy of the row) in state next to
`items`; after a background refetch renames the row, the detail panel still
shows the old title. Pick the change.

Constraints: `items` refetches on focus and after mutations; the panel must
show current data; selection must survive refetches.

### Scenario

A colleague renames the item on the server; the list refetches and shows the
new name while the panel keeps the copied object.

### Options

- A) Keep `selectedId` in state and derive the selected row from `items` during render
- B) Keep the copied object in state and re-sync it from `items` in an effect whenever `items` changes
- C) Write the selection into the `['items']` cache entry with `setQueryData`
- D) Snapshot `items` into local state on selection and refetch only on demand

### Answer

A

### Why

"If you can calculate some information from the component's props or its
existing state variables during rendering, you should not put that
information into that component's state" (react.dev). The selected row is
computable from `items` and an id, so the id is the only state; every
refetch flows into the panel through the derivation. Probe: when the id no
longer appears in `items`, the derivation returns `undefined`, which is the
signal to render "no longer available" and clear the id, rather than a stale
copy that the server no longer has.

### Tradeoffs

- A) fits — accept: a lookup per render and a defined empty state for an id that is gone.
- B) breaks at the render between the refetch and the effect — one frame shows the new list with the old panel, and the effect is a second source of truth to keep correct.
- C) wins when the selection is itself server state, such as a saved "current item" — here it is local UI state, and a cache refetch overwrites what was written into it.
- D) wins when the list must not change under the user, such as a wizard — here the panel must show current data, which the snapshot hides.

### Probe

The selected item is deleted by someone else and the refetch drops it. What does the panel show, and who clears the selection?

## frontend-engineering-BR-02-state-architecture-defense-q08

```yaml
id: frontend-engineering-BR-02-state-architecture-defense-q08
format: cloze-config
difficulty: 4
tags: [select, derived-data, re-renders]
source: https://tanstack.com/query/latest/docs/framework/react/guides/render-optimizations
last-verified: 2026-09-28
status: verified
```

### Stem

The header badge shows the number of open tasks and re-renders on every task
edit, though only the count matters. Fill in the query option that
subscribes the badge to the derived number.

### Config

```ts
const { data: openCount } = useQuery({
  queryKey: ['tasks'],
  queryFn: fetchTasks,
  ____: (rows) => rows.filter((r) => r.status === 'open').length,
})
```

### Answer

`select`

### Why

`select` lets a component "select a subset of the data that your component
should subscribe to"; a component using such a hook "will only re-render if
the length of the todos changes. It will not re-render if e.g. the name of a
todo changed" (TanStack). The cache still holds the full list for the other
readers; the badge's `data` is the number. Probe: an inline function is a
new identity each render, and the docs list function identity among the
things that make `select` re-run, so it is defined outside the component or
memoized with `useCallback` to keep the memoization.

### Probe

The function is written inline in the component. Does the memoization of `select` still hold?

## frontend-engineering-BR-02-state-architecture-defense-q09

```yaml
id: frontend-engineering-BR-02-state-architecture-defense-q09
format: what-breaks
difficulty: 4
tags: [form-state, state-colocation, lifting-state]
source: https://react.dev/learn/sharing-state-between-components
last-verified: 2026-09-28
status: verified
```

### Stem

You chose to keep the 30-field onboarding form's values in the global store,
"so anything can read them"; INP p75 on `keydown` is 300 ms. Pick the change.

Constraints: 60 components subscribe to the store across the app; no screen
other than the form reads the draft; the submit handler needs all values;
one sprint.

### Scenario

Each keystroke writes the store, and 60 subscribers run their selectors and
re-render the app shell.

### Options

- A) Throttle store writes to one per 100 ms so bursts of keystrokes are batched into one write
- B) Wrap all 60 subscribers in `memo` and give each a narrower selector over the form
- C) Move the form's values into their own store slice and subscribe only the form's fields to that slice
- D) Keep field values local to the form and write them to the store once, on submit

### Answer

D

### Why

State is lifted only when components must share it: react.dev's rule is to
move state "to their closest common parent" when two components need it, and
here nothing outside the form reads the draft, so the closest common parent
of the fields is the form. Local field state re-renders the field, and submit
is the one moment the rest of the app needs the values. Probe: an "unsaved
changes" banner in the app shell needs a boolean, not the draft; lifting
`isDirty` alone keeps 29 fields' keystrokes out of the store.

### Tradeoffs

- A) wins when other screens need near-live values, such as a preview pane — here nobody reads the draft, and each batch still re-renders 60 subscribers.
- B) breaks at the selectors themselves — 60 selector runs per keystroke remain, and any subscriber that selects the form object still re-renders.
- C) wins when a second screen must read the draft live — here that screen does not exist, and a slice is still a store write and a selector pass per keystroke.
- D) fits — accept: the draft is lost on unmount unless the form saves it, and the store learns the values only at submit.

### Probe

The app shell must show an "unsaved changes" banner while the form is dirty. What gets lifted?

## frontend-engineering-BR-02-state-architecture-defense-q10

```yaml
id: frontend-engineering-BR-02-state-architecture-defense-q10
format: what-breaks
difficulty: 5
tags: [external-store, tearing, transitions]
source: https://react.dev/reference/react/useSyncExternalStore
last-verified: 2026-09-28
status: verified
```

### Stem

Your grid page reads a mutable in-house store from React through
`useEffect` subscriptions that copy into `useState`, and tab switches run in
a transition. Pick the change.

Constraints: the store stays (it is shared with non-React code); the grid
render is expensive and must stay interruptible; a header badge and the grid
must never disagree.

### Scenario

During a transition that re-renders the 2,000-row grid, a store update
lands; the committed screen shows 41 items in the header and 40 in the grid.

### Options

- A) Keep the effect subscriptions and add a version counter so each component re-renders on the next tick
- B) Read the store in each component through `useSyncExternalStore` with a cached, immutable snapshot
- C) Copy the store into React state at the root on each change and pass the values down as props
- D) Run store-driven updates outside transitions so that every render touching the store is blocking

### Answer

B

### Why

"If the store is mutated during a non-blocking Transition update, React will
fall back to performing that update as blocking. Specifically, for every
Transition update, React will call getSnapshot a second time just before
applying changes to the DOM. If it returns a different value than when it
was called originally, React will restart the update from scratch … to
ensure that every component on screen is reflecting the same version of the
store" (react.dev). Effect-based copies have no such check, so two components
can commit two versions. Probe: the cost is that a store write during a
heavy transition turns that transition into a blocking render; the
interruptibility is kept only while the store is quiet.

### Tradeoffs

- A) breaks at the next transition — the counter re-renders later, but the interrupted render still commits with two versions on screen.
- B) fits — accept: a store mutation mid-transition restarts that render as blocking, and the store must provide a stable snapshot (q03).
- C) wins when the store is small and rarely updated — here it is mutated by non-React code during renders, and the root copy is one more effect-driven mirror.
- D) wins when there are no expensive renders to keep interruptible — here the grid render is the reason the transition exists.

### Probe

The store now updates ten times a second while the user switches tabs. What happens to the transition?
