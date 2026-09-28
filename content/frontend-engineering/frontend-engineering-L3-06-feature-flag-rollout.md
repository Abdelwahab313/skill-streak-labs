---
lesson: frontend-engineering-L3-06-feature-flag-rollout
title: Feature-flag rollouts
skill: frontend-engineering
track: delivery
level: L3
status: verified
version-pin: "@openfeature/web-sdk 1.10.0, React 19.3.0, react-dom 19.3.0, jsdom 30.1.1, Node v22.22.3 — npm, 2026-09-28 (code items); concepts unpinned"
question-count: 12
updated: 2026-09-28
---

## frontend-engineering-L3-06-feature-flag-rollout-q01

```yaml
id: frontend-engineering-L3-06-feature-flag-rollout-q01
format: predict-output
difficulty: 3
trap: true
tags: [provider-not-ready, default-value, openfeature]
source: https://raw.githubusercontent.com/open-feature/spec/main/specification/sections/01-flag-evaluation.md
last-verified: 2026-09-28
status: verified
```

### Stem

Your checkout bundle evaluates `new-checkout` at module load, right after
registering a provider that takes 300 ms to fetch its rule set. This script
replays that timing with a fake provider that puts `user-17` in the "on"
variant; what do the "at module load" and "after ready" lines print?

### Code

```js
import { OpenFeature, ProviderEvents } from '@openfeature/web-sdk'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const t0 = Date.now()
const log = (m) => console.log(`${String(Date.now() - t0).padStart(4)}ms ${m}`)
const provider = {
  metadata: { name: 'fake-remote' }, runsOn: 'client', hooks: [], context: {},
  async initialize(context) { this.context = context; await sleep(300) },   // rule-set fetch
  async onContextChange(oldCtx, newCtx) { this.context = newCtx; await sleep(50) },
  resolveBooleanEvaluation(flagKey, defaultValue, context) {
    const key = context?.targetingKey ?? this.context?.targetingKey
    if (flagKey !== 'new-checkout') return { value: defaultValue, reason: 'ERROR', errorCode: 'FLAG_NOT_FOUND' }
    if (!key) return { value: false, reason: 'DEFAULT' }
    return { value: key.endsWith('7'), reason: 'TARGETING_MATCH', variant: key.endsWith('7') ? 'on' : 'off' }
  },
  resolveStringEvaluation(k, d) { return { value: d, reason: 'DEFAULT' } },
  resolveNumberEvaluation(k, d) { return { value: d, reason: 'DEFAULT' } },
  resolveObjectEvaluation(k, d) { return { value: d, reason: 'DEFAULT' } },
}
OpenFeature.addHandler(ProviderEvents.Ready, () => log('event PROVIDER_READY'))
const client = OpenFeature.getClient()
OpenFeature.setProvider(provider, { targetingKey: 'user-17' })   // not awaited
let d = client.getBooleanDetails('new-checkout', false)
log(`at module load: value=${d.value} reason=${d.reason} errorCode=${d.errorCode}`)
await sleep(400)
d = client.getBooleanDetails('new-checkout', false)
log(`after ready:    value=${d.value} reason=${d.reason} variant=${d.variant}`)
await OpenFeature.setContext({ targetingKey: 'user-22' })
d = client.getBooleanDetails('new-checkout', false)
log(`after setContext(user-22): value=${d.value} reason=${d.reason} variant=${d.variant}`)
```

### Options

- A) `value=false reason=DEFAULT` at load, because the provider is not consulted yet, then `value=true reason=TARGETING_MATCH` after ready
- B) `value=false reason=ERROR errorCode=PROVIDER_NOT_READY` at load, then `value=true reason=TARGETING_MATCH variant=on` after ready
- C) The first call throws because `initialize` has not resolved, so nothing prints until the rejection is caught
- D) `value=true reason=TARGETING_MATCH` on both lines, because `setProvider` resolves flags synchronously from the initial context

### Answer

B

### Why

Client methods "MUST NOT throw exceptions" and "must always return the
`default value` in the event of abnormal execution" (OpenFeature spec,
Requirement 1.4.10); a provider that is still initializing is such a case,
reported with the `PROVIDER_NOT_READY` error code. The rule set arrives at
about 300 ms, `PROVIDER_READY` fires, and only then does the same call reach
the targeting rule. The web SDK's README says it outright: evaluate flags
only after the provider is ready, via `setProviderAndWait` or the READY event.

### Why not

- A) The provider is consulted and reports the failure; `DEFAULT` is the reason for a rule set that yields no result, not for a provider that is not ready.
- C) The spec forbids throwing from evaluation; the default comes back with error details instead.
- D) `setProvider` starts an asynchronous `initialize`; nothing is resolvable before it completes.

### Verified-output

```
   1ms at module load: value=false reason=ERROR errorCode=PROVIDER_NOT_READY
 302ms event PROVIDER_READY
 404ms after ready:    value=true reason=TARGETING_MATCH variant=on
 455ms after setContext(user-22): value=false reason=TARGETING_MATCH variant=off
```

Node v22.22.3, @openfeature/web-sdk 1.10.0 (darwin/arm64).

## frontend-engineering-L3-06-feature-flag-rollout-q02

```yaml
id: frontend-engineering-L3-06-feature-flag-rollout-q02
format: mcq
difficulty: 3
tags: [flag-flicker, bootstrapping, ssr]
source: https://launchdarkly.com/docs/sdk/client-side/javascript
last-verified: 2026-09-28
status: verified
```

### Stem

Your server-rendered checkout page tests a new layout behind `new-checkout`,
and QA's recording shows the old layout for about 300 ms before the new one
snaps in. Pick the fix.

Constraints: Node SSR with a server-side flag SDK available; p75 LCP is
2.3 s against a 2.5 s target; CLS budget 0.05.

### Options

- A) Evaluate the flags on the server, embed the values in the HTML and bootstrap the client SDK with them so it is ready at once
- B) Hide the checkout body with `visibility: hidden` until the client SDK emits ready, then reveal whichever layout was assigned
- C) Render nothing for the flagged region on the server and mount it on the client once the SDK has finished initializing
- D) Keep client-side evaluation and cache the last known flag values in localStorage so returning users skip the wait

### Answer

A

### Why

Initializing a client SDK "makes a remote request", and "if you evaluate
flags before the client has finished connecting, the evaluation returns the
fallback values" (LaunchDarkly, JavaScript SDK); that fallback is the old
layout QA filmed. Bootstrapping the client with values evaluated on the
server makes it "emit the ready event immediately", so the first paint is
already the assigned layout, with no hidden or empty region.

### Tradeoffs

- A) fits — accept: the HTML carries per-user flag values, so a shared cache cannot hold it as one document, and the server must evaluate for the same context the client will use. The client is ready before the first evaluation.
- B) breaks at LCP — hiding the page until the SDK answers moves about 300 ms into element render delay, the "A/B testing library" case web.dev lists, on a page 200 ms from its budget.
- C) wins when the flagged region sits below the fold and may mount late without moving anything above it — here it is the checkout body, so it appears after hydration and pushes the content below it, web.dev's dynamically injected content case, against a 0.05 budget.
- D) wins when there is no server to inject values (static hosting) — the LaunchDarkly docs note a cached value can be stale after a change made while the user was away, so first visits and changed flags still flicker.

## frontend-engineering-L3-06-feature-flag-rollout-q03

```yaml
id: frontend-engineering-L3-06-feature-flag-rollout-q03
format: what-breaks
difficulty: 4
tags: [cdn-cache-key, vary, variant-caching]
source: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Vary
last-verified: 2026-09-28
status: verified
also: [system-design-L2-03-cdn-static]
```

### Stem

Your product pages are server-rendered behind a CDN at a 92% hit rate with a
10-minute TTL, and a 10% rollout now renders the new gallery into the HTML.
Pick the change.

Constraints: the rollout is keyed by user id; most visitors are anonymous;
the CDN supports custom cache keys; origin capacity is sized for the current
miss rate.

### Scenario

The CDN caches the first response per URL, so whichever variant rendered
first is served to everyone for 10 minutes, and the rollout dashboard shows
0% or 100% exposure per page instead of 10%.

### Options

- A) Add `Vary: Cookie` to the HTML responses so the CDN keeps one cached entry per distinct cookie header it receives
- B) Mark the HTML `Cache-Control: private, no-store` for the whole rollout and restore shared caching once it has reached 100%
- C) Set the variant in a small cookie on the first request and add its value to the CDN cache key, one entry per variant
- D) Render both variants into the HTML and pick one on the client once the SDK is ready, hiding the other with CSS

### Answer

C

### Why

`Vary` "ensures that responses are separately cached based on the headers
listed" (MDN), which is the right idea and the wrong header: the full
cookie header differs per session, so the cache would fragment to one entry
per visitor. Keying on just the assignment value keeps the cache at two
entries per URL, and anonymous visitors still hit it; the assignment must
exist before render, which the cookie provides.

### Tradeoffs

- A) breaks at the hit rate — a session cookie makes nearly every request's cookie header unique, so the 92% hit rate falls toward zero and the origin takes the traffic.
- B) wins when the rollout is short and origin capacity can absorb every request — here misses go from 8% to 100% of requests, about 12.5 times today's origin load, for the whole rollout.
- C) fits — accept: two cache entries per URL, an assignment cookie to set and honour, and the variant decided before the flag SDK runs. The cache stays warm and each visitor sees one variant.
- D) wins when the variants differ in a few small elements that can toggle after hydration without moving the layout — here the galleries differ, so the swap is a visible flip and a layout shift.

## frontend-engineering-L3-06-feature-flag-rollout-q04

```yaml
id: frontend-engineering-L3-06-feature-flag-rollout-q04
format: order-steps
difficulty: 3
tags: [progressive-rollout, canary, flag-cleanup]
source: https://sre.google/workbook/canarying-releases/
last-verified: 2026-09-28
status: verified
```

### Stem

Your team ships a redesigned checkout behind a flag. Order the rollout,
first to last.

Constraints: the code deploys before anyone sees it; guardrail metrics are
error rate and checkout conversion, split by variant.

### Steps

- A) Deploy the code with the flag serving the old checkout to everyone, and confirm the code default is the old path when the flag service is unreachable
- B) Target the flag to internal users and verify the new checkout end to end in production
- C) Serve the new checkout to a 1% slice keyed by user id and compare its error rate and conversion against the control over a full window
- D) Widen in stages, 10%, 50%, 100%, holding each while the guardrail metrics stay level with the control
- E) Once 100% has held, remove the flag and the old checkout code and archive the flag

### Answer

A, B, C, D, E

### Why

Canarying is "a partial and time-limited deployment of a change" evaluated
against a control, and the workbook's gradual canary starts with a small
stage where only the clearest signals count, then widens "to increase
confidence" (sre.google). A dark deploy and an internal stage put the code
in production before any customer sees it. The last step is the flag's end
of life: LaunchDarkly's technical-debt guide says a flag serving 100% "has
reached the end of its lifecycle and should be archived", because a
lingering flag can fall back to the old UI on an SDK failure.

## frontend-engineering-L3-06-feature-flag-rollout-q05

```yaml
id: frontend-engineering-L3-06-feature-flag-rollout-q05
format: debug-snippet
difficulty: 4
tags: [module-load-evaluation, provider-not-ready, openfeature]
source: https://raw.githubusercontent.com/open-feature/js-sdk/main/packages/web/README.md
last-verified: 2026-09-28
status: verified
```

### Stem

The `new-checkout` rollout is set to 50%, analytics shows 0% of sessions on
the new checkout, and `getBooleanDetails` placed at the same spot as the
evaluation prints the line below the code. What is the defect?

### Code

```jsx
import { OpenFeature } from '@openfeature/web-sdk'
import { RemoteProvider } from './flags/provider'

OpenFeature.setProvider(new RemoteProvider(), { targetingKey: getUserId() })
const client = OpenFeature.getClient()
export const showNewCheckout = client.getBooleanValue('new-checkout', false)

export function Checkout() {
  return showNewCheckout ? <NewCheckout /> : <OldCheckout />
}
```

```
   1ms at module load: value=false reason=ERROR errorCode=PROVIDER_NOT_READY
```

### Options

- A) `getBooleanValue` needs the evaluation context passed on each call; without a per-call `targetingKey` the provider returns the code default value
- B) The flag key is missing from the provider's rule set, so every evaluation falls back to the `false` default the call passes
- C) `setProvider` registers the provider under a domain, and `getClient()` without that domain reads an empty default provider instead
- D) The flag is evaluated once at module load, before `initialize` has resolved, so the SDK returns the default; evaluate after ready, inside render

### Answer

D

### Why

The web SDK's README explains the static-context paradigm: the provider
fetches all flag values for the context once, and "in order to prevent flag
evaluations from defaulting while the provider is initializing, it is highly
recommended to evaluate flags only after the provider is ready", using
`setProviderAndWait` or the READY event. A module-level constant is
evaluated exactly once, during that window, and frozen for the page's
lifetime; the q01 rerun shows the same call returning the real variant 400 ms
later.

### Why not

- A) Context is global in the web SDK and was supplied at registration; the error code names readiness, not a missing key.
- B) A missing flag reports `FLAG_NOT_FOUND`, and the rule set has not even been loaded when this line runs.
- C) `setProvider` without a domain sets the default provider, which is exactly what a domainless `getClient()` uses (spec, Requirement 1.1.2.1).

## frontend-engineering-L3-06-feature-flag-rollout-q06

```yaml
id: frontend-engineering-L3-06-feature-flag-rollout-q06
format: cloze-config
difficulty: 3
tags: [targeting-key, evaluation-context, sticky-bucketing]
source: https://raw.githubusercontent.com/open-feature/spec/main/specification/sections/03-evaluation-context.md
last-verified: 2026-09-28
status: verified
```

### Stem

Your 10% rollout shows the same users flipping between variants across page
loads, and the provider's docs say fractional rollouts need the subject to be
identified. Fill in the context field that identifies the subject.

### Config

```js
await OpenFeature.setProviderAndWait(new RemoteProvider())
await OpenFeature.setContext({ ____: session.userId, plan: session.plan })
```

### Answer

`targetingKey`

### Why

The evaluation context "MUST define an optional `targeting key` field of
type string, identifying the subject of the flag evaluation"; it "uniquely
identifies the subject", and "providers may require this field for
fractional flag evaluation" and "may behave unpredictably if a targeting key
is not specified" (OpenFeature spec, evaluation context). Without it the
provider has nothing stable to hash the percentage split on.

## frontend-engineering-L3-06-feature-flag-rollout-q07

```yaml
id: frontend-engineering-L3-06-feature-flag-rollout-q07
format: mcq
difficulty: 4
tags: [anonymous-users, targeting-key, sticky-bucketing]
source: https://raw.githubusercontent.com/open-feature/spec/main/specification/sections/03-evaluation-context.md
last-verified: 2026-09-28
status: verified
```

### Stem

Most visitors to your storefront browse and add to cart before they log in,
and the new checkout is on a 10% rollout. Pick what the targeting key is for
a visitor before and after login.

Constraints: the same person must see the same variant across page loads and
across visits; first-party cookies are available; login may move a user to
the other variant at most once.

### Options

- A) Keep an anonymous id in a first-party cookie as the targeting key, and switch to the user id through `setContext` on login
- B) Use the session id as the targeting key, so each session gets one variant from its first page to its last
- C) Use a fresh random id on every page load so exposure spreads evenly across the 10% slice over time
- D) Use a device fingerprint (user agent plus screen size) as the targeting key, so no cookie has to be set or read

### Answer

A

### Why

The targeting key "uniquely identifies the subject" and providers use it for
fractional evaluation (OpenFeature spec), so the split is only as stable as
the key. A cookie-held anonymous id survives page loads and visits; on
login the web SDK's `setContext` re-resolves for the new key (README:
providers implement `onContextChange` and fetch new values), which is the
one permitted move.

### Tradeoffs

- A) fits — accept: a cookie to set and read, and one possible variant change at login when the user id lands in the other bucket. The key is stable across page loads and visits.
- B) wins when the test spans one session, such as a landing page — across visits the same person is re-bucketed and sees both variants.
- C) breaks at consistency — a 10% rollout becomes a coin flip per page load, so a user sees the new checkout on one page and the old on the next, and exposure counts the same person on both sides.
- D) wins when cookies are blocked and a rough split is acceptable — the fingerprint is shared by everyone on the same model and browser, so a bucket lands on whole cohorts at once.

## frontend-engineering-L3-06-feature-flag-rollout-q08

```yaml
id: frontend-engineering-L3-06-feature-flag-rollout-q08
format: what-breaks
difficulty: 4
tags: [code-defaults, provider-outage, fail-safe]
source: https://raw.githubusercontent.com/open-feature/spec/main/specification/sections/01-flag-evaluation.md
last-verified: 2026-09-28
status: verified
```

### Stem

Your flag service had a 20-minute outage, and during it every visitor got the
new checkout, including the users it had been turned off for after a bug
report. Pick the change.

Constraints: single-page app on static hosting, no server of your own; the
SDK follows the OpenFeature evaluation rules.

### Scenario

During the outage the SDK returned the code defaults; `new-checkout` had
`true` as its default in code, so 100% of visitors took the new path.

### Options

- A) Block rendering until the provider reports READY and show a spinner, so no default is ever displayed
- B) Make every flag's code default the old, known-good behaviour and treat provider errors as "off"
- C) Persist the last received flag values in localStorage and serve them while the provider is unreachable
- D) Evaluate the flags on a server and inline the values into the HTML, so the client never depends on the flag service

### Answer

B

### Why

Evaluation "must always return the `default value` in the event of abnormal
execution" (OpenFeature spec, Requirement 1.4.10), so under an outage the
code default is the behaviour, for everyone. The default therefore has to be
the path you would choose when you know nothing: the old checkout. Q01's
rerun shows the same default coming back with `PROVIDER_NOT_READY` at
startup, the ordinary version of the same window.

### Tradeoffs

- A) breaks at the outage itself — the provider never reaches READY, so the page shows a spinner for the 20 minutes.
- B) fits — accept: a rollout in progress falls back to the old path for everyone while the service is down, and the default must be flipped when the new path becomes the standard. Errors mean "off".
- C) wins when stale-but-consistent beats safe, such as a pricing flag that must not flip mid-session — here a value cached before the bug report keeps that user on the broken path, and first visits still get the code default.
- D) wins when there is a server to evaluate on — here the site is static hosting, so there is nothing to inline the values from.

## frontend-engineering-L3-06-feature-flag-rollout-q09

```yaml
id: frontend-engineering-L3-06-feature-flag-rollout-q09
format: mcq
difficulty: 3
tags: [canary-metrics, variant-split, metric-window]
source: https://sre.google/workbook/canarying-releases/
last-verified: 2026-09-28
status: verified
also: [sre-L3-01-error-budget-burn]
```

### Stem

You are widening `new-checkout` from 1% to 10%; the 1% stage ran for 30
minutes and its go decision used the site-wide error rate, which stayed flat
while support tickets about checkout rose. Pick the evaluation for the next
stage.

Constraints: the guardrail must catch a 20% failure rate inside the new path
within a 30-minute stage; conversion is already split by variant.

### Options

- A) Keep the site-wide error rate but run the stage for 2 hours so a change in the new path has time to show
- B) Compare the site-wide error rate before and after the stage started, over two equal 30-minute windows
- C) Compare the variant's error rate against the control's, on per-minute windows shorter than the stage
- D) Use errors per hour split by variant and keep the stage at 30 minutes, comparing the two hourly totals

### Answer

C

### Why

A canary on 5% of traffic failing 20% of requests shows as "an overall error
rate of only 1%", which "might be indistinguishable from other sources of
errors"; the fix is to "break down metrics by population servicing the
request" (SRE workbook, canarying releases). The workbook also asks that
"the intervals of your metrics are either the same as or less than your
canary duration". At 1% the diluted signal was 0.2%, at 10% it is 2%.

### Tradeoffs

- A) wins when the new path carries most of the traffic, such as a 90% stage where a 20% failure is an 18% site-wide rise — at 10% it is a 2% rise, and running longer does not separate it from ordinary noise.
- B) wins when the population cannot be split at all — a before/after canary segments time instead of users, and the workbook warns time is one of the biggest sources of change in metrics.
- C) fits — accept: every guardrail must be keyed by variant, not only conversion. Canary and control are compared directly, on windows no longer than the stage.
- D) breaks at the window — an hourly metric evaluated on a 30-minute stage is the workbook's errors-per-hour timeline, a muddied signal.

## frontend-engineering-L3-06-feature-flag-rollout-q10

```yaml
id: frontend-engineering-L3-06-feature-flag-rollout-q10
format: what-breaks
difficulty: 3
tags: [cls, injected-content, flag-timing]
source: https://web.dev/articles/optimize-cls
last-verified: 2026-09-28
status: verified
```

### Stem

A 20% variant shows a 64 px promotion banner at the top of your
server-rendered article pages; the flag is evaluated on the client after
hydration and CLS p75 has moved from 0.04 to 0.12. Pick the change.

Constraints: no blank 64 px band for the 80% who get no banner; the banner
must not cover content; a server-side flag SDK is available.

### Scenario

The banner mounts about 400 ms after first paint and pushes the whole page
down by 64 px, a shift that lands in the CLS session window of every variant
page view.

### Options

- A) Animate the banner's entry with a `transform` transition so the movement counts as an expected, user-visible transition instead
- B) Mount the banner as `position: fixed` at the bottom of the viewport, layered over the content instead of in the flow
- C) Give the banner container `min-height: 64px` in the HTML for every visitor, whether the slot is filled or empty
- D) Decide the variant on the server and render the banner into the initial HTML for the 20%, so the first frame contains it

### Answer

D

### Why

"Dynamically injected content" and content "without space reserved" are
web.dev's named CLS causes, and the remedy is to reserve the space or have
the content in the initial layout (optimize CLS). Since only the variant
gets the banner, reserving space for everyone contradicts the constraint;
deciding before render puts the banner in the first frame, so nothing moves
between frames and the layout shift score is zero.

### Tradeoffs

- A) breaks at the score — CLS measures the content below moving between frames, and animating the banner's own entry does not stop the paragraph beneath it from jumping 64 px; only shifts within 500 ms of user input are excluded.
- B) wins when the banner may cover content — as an overlay it shifts nothing, but it obscures whatever sits at the bottom of the viewport, including focused controls.
- C) wins when an empty 64 px band is acceptable for the 80% — it removes the shift for everyone at the cost of blank space on every page.
- D) fits — accept: the assignment has to exist before the HTML renders, so the server SDK evaluates per request and the page is no longer one cacheable document. The banner is in the first frame.

## frontend-engineering-L3-06-feature-flag-rollout-q11

```yaml
id: frontend-engineering-L3-06-feature-flag-rollout-q11
format: debug-snippet
difficulty: 3
tags: [set-context, login, static-context]
source: https://raw.githubusercontent.com/open-feature/js-sdk/main/packages/web/README.md
last-verified: 2026-09-28
status: verified
```

### Stem

After logging in, users who belong to the 10% cohort still see the old
checkout until they reload; the log below the code comes from a test that
calls `setContext` by hand. What is the defect?

### Code

```js
async function onLogin(user) {
  session.user = user
  analytics.identify(user.id)
  router.push('/account')          // flags still resolve for the anonymous context
}
```

```
 404ms after ready:    value=true reason=TARGETING_MATCH variant=on
 455ms after setContext(user-22): value=false reason=TARGETING_MATCH variant=off
```

### Options

- A) Login never calls `OpenFeature.setContext` with the user's key, so the provider keeps resolving for the anonymous context until a reload
- B) The provider caches evaluations for the page's lifetime, so nothing short of a reload can change a flag value once resolved
- C) `getBooleanValue` returns the value captured at the first evaluation of a flag key for the rest of the browsing session
- D) The web SDK evaluates flags on the server at page load, so only a new page load can fetch values for the logged-in user

### Answer

A

### Why

In the web SDK "context is global and setting it is `async`"; "providers
may implement an `onContextChange` method that receives the old and newer
contexts" and, when the cached values are no longer valid, "a request will
be made to the provider with the new context in order to get the correct
flag values" (web SDK README). The log shows exactly that: the same flag
resolves to the other variant right after `setContext`. Nothing in the login
handler tells the SDK the subject has changed.

### Why not

- B) The cache is per context, not per page; the log shows a new value 51 ms after the context change.
- C) Each call resolves from the provider's current values; the module-level constant in q05 freezes a value, this code does not.
- D) The web SDK resolves on the client from values fetched for the current context; a reload only helps because it registers the provider with the logged-in context.

## frontend-engineering-L3-06-feature-flag-rollout-q12

```yaml
id: frontend-engineering-L3-06-feature-flag-rollout-q12
format: mcq
difficulty: 4
tags: [server-evaluation, hydration-mismatch, flag-consistency]
source: https://react.dev/reference/react-dom/client/hydrateRoot
last-verified: 2026-09-28
status: verified
```

### Stem

Your server-rendered landing page tests a new hero image behind `hero-v2`,
and the hero is the LCP element. Pick where the flag is evaluated.

Constraints: flag SDKs are available on the server and in the browser; no
edge compute; a hydration error alerts the team; exposure must be reported
from the browser.

### Options

- A) Evaluate on the client after hydration and swap the hero once the SDK is ready, reporting exposure at that moment
- B) Evaluate on the server, render the assigned hero into the HTML, and pass the assignment to the client for hydration and exposure
- C) Evaluate on the server for the HTML and again on the client with its own SDK call, each side reporting independently
- D) Route each request at the edge to one of two prerendered variant pages by a cookie, and report exposure from that page

### Answer

B

### Why

The tree passed to `hydrateRoot` must produce the same output as the server
did, and the hydration error lists "external changing data without sending
a snapshot of it along with the HTML" as a cause (react.dev). A flag value
is such data: sent along, both passes render the same hero; decided twice,
the two SDK calls can disagree, and the rerun below shows a server `true`
against a client `false` producing the mismatch error.

### Tradeoffs

- A) wins when the flagged element is outside the first viewport and its swap costs nothing visible — here it is the LCP hero, so the first paint shows the wrong variant before the swap.
- B) fits — accept: the assignment travels in the HTML as a bootstrap value or prop, so the client cannot re-decide, and the page is per-user until variants are cached separately. Both passes render the same hero.
- C) breaks at hydration — two independent evaluations can disagree (a context difference, a change between the calls), and a different hero on the client is the mismatch reproduced below.
- D) wins when edge compute is available and the page can be prerendered per variant — here there is no edge and the page renders per request.

### Verified-output

```
--- flag
server html: <h1>New hero</h1>
client dom : <h1>Old hero</h1>
errors     : 1 Error: Hydration failed because the server rendered text didn't match the client. As a result this tree will be regenerated on the client. This can happen if a SSR-ed Client Component used:
```

Node v22.22.3, react 19.3.0, react-dom 19.3.0, jsdom 30.1.1; `renderToString` of `<Hero flag={true} />`, then `hydrateRoot` with `<Hero flag={false} />` under jsdom.
