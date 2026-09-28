---
lesson: frontend-engineering-L1-02-core-web-vitals
title: Core Web Vitals
skill: frontend-engineering
track: performance
level: L1
status: verified
version-pin: "concepts unpinned; measured items ran in Chromium 149 via Playwright, 2026-09-28"
question-count: 12
updated: 2026-09-28
---

## frontend-engineering-L1-02-core-web-vitals-q01

```yaml
id: frontend-engineering-L1-02-core-web-vitals-q01
format: mcq
difficulty: 2
tags: [inp, field-data, lab-data]
source: https://web.dev/articles/lab-and-field-data-differences
last-verified: 2026-09-28
status: verified
```

### Stem

Lighthouse scores the checkout page green in CI, yet the field report for
the same URL shows INP at 380 ms at the 75th percentile on mobile. Your team
has one sprint to bring it under 200 ms; where do you start?

Constraints: 3 devs; you do not yet know which interaction is slow; 70% of
traffic is mobile.

### Options

- A) Rerun Lighthouse with mobile CPU throttling until the slow interaction shows up in the report
- B) Collect field INP with attribution and fix the interaction that reports the longest time
- C) Script one click on the main checkout button in the lab and measure its response time on each build
- D) Defer every third-party script on the page, since those are the usual cause of slow interactions

### Answer

B

### Why

web.dev: "INP requires real-user interaction", measured "at the time when
users actually chose to interact with it"; a lab run makes no interactions,
so a green Lighthouse says nothing about INP. Field attribution names the
element and the phase (input delay, processing, presentation) of the slowest
interaction, which is the information the sprint needs before touching any
code.

### Tradeoffs

- A) breaks at the report itself — Lighthouse loads the page without interacting, so no throttling setting produces an INP value.
- B) fits — accept: a field collection library on the page and a few days of samples before the slow interaction is identified.
- C) wins when the slow interaction is already known and you need a regression guard per build — here you do not know which one it is.
- D) wins when field attribution has already pointed at a third-party script — here it is a guess applied to every script.

## frontend-engineering-L1-02-core-web-vitals-q02

```yaml
id: frontend-engineering-L1-02-core-web-vitals-q02
format: mcq
difficulty: 2
tags: [percentile-75, reporting, field-data]
source: https://web.dev/articles/vitals
last-verified: 2026-09-28
status: verified
```

### Stem

Your product manager wants one LCP number per week for the landing page.
Last week's eight sampled loads, in seconds, were 1.1, 1.4, 1.9, 2.2, 2.6,
3.1, 3.4 and 4.0, with the slow ones all on mobile. Which statistic do you
report as the pass/fail number?

Constraints: the number must match how Core Web Vitals assessments judge the
page; desktop and mobile traffic is split about evenly.

### Options

- A) The mean of all loads, here about 2.46 s, so the page passes the 2.5 s target
- B) The median of all loads, here about 2.4 s, so the page passes the 2.5 s target
- C) The 75th percentile per device; mobile is over 2.5 s, so the page fails
- D) The 95th percentile of all loads, here 4.0 s, so the page fails by a wide margin

### Answer

C

### Why

web.dev sets the bar at "the 75th percentile of page loads, segmented across
mobile and desktop devices", and says assessment tools should consider a
page passing only if it meets the targets at that percentile. The 75th
percentile of these eight loads is 3.1 s, and the mobile segment is worse,
so the page fails even though the mean sits under 2.5 s.

### Tradeoffs

- A) breaks at a split device mix — fast desktop loads pull the mean to 2.46 s while the mobile half is over threshold.
- B) breaks at the definition — half of all loads can be over 2.5 s while the median passes.
- C) fits — accept: a quarter of loads may still be slower than the reported number, and each device segment needs its own sample.
- D) wins when the team wants a stricter internal bar and has enough samples for a few outliers not to move the number — here it is not the assessment definition.

## frontend-engineering-L1-02-core-web-vitals-q03

```yaml
id: frontend-engineering-L1-02-core-web-vitals-q03
format: cloze-config
difficulty: 1
tags: [lcp, threshold, performance-budget]
source: https://web.dev/articles/lcp
last-verified: 2026-09-28
status: verified
```

### Stem

Your team is adding a Lighthouse CI assertion that fails the build when the
landing page's LCP leaves the "good" band. Fill in the threshold, in
milliseconds.

### Config

```json
{
  "ci": {
    "assert": {
      "assertions": {
        "largest-contentful-paint": ["error", { "maxNumericValue": ____ }],
        "cumulative-layout-shift": ["error", { "maxNumericValue": 0.1 }]
      }
    }
  }
}
```

### Answer

`2500`

### Why

web.dev: "LCP should occur within 2.5 seconds of when the page first starts
loading" to count as good; Lighthouse reports the metric in milliseconds,
so the assertion value is 2500. The CLS line beside it uses the unitless
0.1 threshold from the same set of targets.

## frontend-engineering-L1-02-core-web-vitals-q04

```yaml
id: frontend-engineering-L1-02-core-web-vitals-q04
format: predict-output
difficulty: 2
tags: [cls, had-recent-input, layout-shift]
source: https://web.dev/articles/cls
last-verified: 2026-09-28
status: verified
```

### Stem

QA reports that the checkout page moves twice: a cookie notice appears on
its own at about 300 ms, and a promo banner appears 100 ms after the user
clicks "Apply promo". The page below logs every layout shift and prints the
CLS as the metric defines it; what does it print after the click?

### Code

```html
<script>
  window.__shifts = [];
  new PerformanceObserver((list) => {
    for (const e of list.getEntries())
      window.__shifts.push({ t: Math.round(e.startTime), value: Number(e.value.toFixed(4)), hadRecentInput: e.hadRecentInput });
  }).observe({ type: 'layout-shift', buffered: true });
  function addBanner(text) { const b = document.createElement('div'); b.className = 'banner'; b.textContent = text; document.body.prepend(b); }
  setTimeout(() => addBanner('Cookie notice (injected at 300 ms, no user input)'), 300);
  // CLS = sum of shifts without recent input (single burst here)
  const cls = () => window.__shifts.filter((s) => !s.hadRecentInput).reduce((a, s) => a + s.value, 0).toFixed(4);
</script>
<main>
  <h1>Checkout</h1>
  <button id="promo" onclick="setTimeout(() => addBanner('Promo applied (injected 100 ms after click)'), 100)">Apply promo</button>
</main>
```

### Options

- A) Two entries, both with `hadRecentInput: false`, so both count; CLS `0.1398`
- B) Two entries, both counted, but only the larger one is kept, so CLS `0.0800`
- C) Two entries, both `hadRecentInput: true` since a click happened on the page; CLS `0.0000`
- D) Two entries; the click-triggered one has `hadRecentInput: true`; CLS `0.0598`

### Answer

D

### Why

web.dev: "Layout shifts that occur within 500 milliseconds of user input will
have the `hadRecentInput` flag set, so they can be excluded from
calculations." The promo banner lands 100 ms after a click, so its entry is
flagged and dropped; the cookie notice had no input before it, so its 0.0598
stands as the CLS. A shift is only "expected" relative to a recent discrete
input, not to any click that ever happened on the page.

### Why not

- A) Ignores the flag; a shift 100 ms after a click is user-initiated and excluded.
- B) CLS sums the shifts in a burst; it does not keep only the largest entry.
- C) The flag is per entry and per 500 ms window; the cookie notice moved content before any input.

### Verified-output

```
--- cls-banner.html, viewport 390x844, dpr 1
after load (no input): [{"t":366,"value":0.0598,"hadRecentInput":false}]
after click on Apply promo: [{"t":366,"value":0.0598,"hadRecentInput":false},{"t":1464,"value":0.08,"hadRecentInput":true}]
CLS (entries without recent input): 0.0598
```

Chromium 149 via Playwright (headless, 390×844 viewport), page served from
a local Node v22.22.3 http server.

## frontend-engineering-L1-02-core-web-vitals-q05

```yaml
id: frontend-engineering-L1-02-core-web-vitals-q05
format: debug-snippet
difficulty: 1
tags: [thresholds, field-data, inp]
source: https://web.dev/articles/vitals
last-verified: 2026-09-28
status: verified
```

### Stem

The mobile field data below arrived for the pricing page. Which reading
tells the team what to fix?

### Code

```json
{
  "url": "https://example.com/pricing",
  "formFactor": "PHONE",
  "p75": {
    "largest_contentful_paint": 2100,
    "interaction_to_next_paint": 260,
    "cumulative_layout_shift": 0.05
  }
}
```

### Options

- A) INP fails: 260 ms is over the 200 ms good threshold, while LCP and CLS both pass
- B) CLS fails: the good threshold is 0.01, so 0.05 is five times over
- C) LCP fails: 2,100 ms is over the 2-second mark, while the other two pass
- D) Nothing fails: 260 ms is under the 500 ms poor line, so INP only needs improvement

### Answer

A

### Why

web.dev's targets at the 75th percentile are LCP within 2.5 seconds, INP of
200 milliseconds or less, and CLS of 0.1 or less. 2,100 ms and 0.05 sit
inside their bands; 260 ms does not. A page is judged against the "good"
threshold, so "needs improvement" is a failed assessment, not a pass.

### Why not

- B) The CLS good threshold is 0.1, not 0.01.
- C) The LCP good threshold is 2.5 s; 2.1 s passes.
- D) "Not poor" is the middle band; assessments require the good band.

## frontend-engineering-L1-02-core-web-vitals-q06

```yaml
id: frontend-engineering-L1-02-core-web-vitals-q06
format: what-breaks
difficulty: 2
tags: [cls, injected-content, cookie-banner]
source: https://web.dev/articles/optimize-cls
last-verified: 2026-09-28
status: verified
```

### Stem

Legal needs a cookie notice on every page, and the first version pushed
CLS from 0.02 to 0.14. Pick how the notice is shown.

Constraints: whether the visitor already consented is stored in
localStorage, so the server cannot know it; the notice must be visible on
first paint or shortly after; the CLS budget is 0.1.

### Scenario

The notice is inserted at the top of `<body>` about 300 ms after load,
pushing the whole page down by 120 px.

### Options

- A) Show the notice as a `position: fixed` overlay at the bottom of the viewport, outside the flow
- B) Delay inserting the notice until 3 seconds after load, so the shift happens after the LCP is recorded
- C) Slide the notice in with a CSS transition on `height` from 0 to 120 px, so the content moves gradually
- D) Render the notice in the initial HTML above the content, so it is in place before the first paint

### Answer

A

### Why

web.dev lists banners and forms that "shift the rest of the page's content"
under dynamic content without space reserved, and advises against inserting
new content without a user interaction. An overlay takes no space in the
flow, so nothing below it moves; in the rerun for q04 the same in-flow
insertion produced a 0.0598 shift on a phone viewport. The in-flow option is
sound only when the server can decide in advance whether to render the
notice, which localStorage prevents.

### Tradeoffs

- A) fits — accept: the overlay covers the bottom of the page until dismissed, and needs its own dismiss control that keyboard users can reach.
- B) breaks at the 3-second mark — CLS counts unexpected shifts for the page's whole lifetime, not only before LCP, so the same 120 px shift is recorded later.
- C) breaks at every frame of the transition — animating `height` re-lays out the content below on each step; web.dev's guidance is to animate with `transform`, which moves nothing in the flow.
- D) wins when the server knows the consent state, such as from a cookie, and can omit or include the notice before first paint — here it is in localStorage, so the server would render it for everyone, including visitors who already consented.

## frontend-engineering-L1-02-core-web-vitals-q07

```yaml
id: frontend-engineering-L1-02-core-web-vitals-q07
format: order-steps
difficulty: 1
tags: [page-load, lcp, inp, cls]
source: https://web.dev/articles/lcp
last-verified: 2026-09-28
status: verified
```

### Stem

Order the milestones of one page visit as the vitals see them, from the
navigation to the moment the final CLS is reported.

### Steps

- A) The first byte of the HTML response arrives
- B) The first text or image is painted
- C) The largest image in the viewport finishes painting and becomes the LCP candidate
- D) The user taps a button; the browser stops recording LCP candidates and measures the interaction for INP
- E) The tab is hidden; the accumulated CLS is reported

### Answer

A, B, C, D, E

### Why

TTFB precedes every paint metric, and web.dev notes the browser "will stop
reporting new entries as soon as the user interacts with the page", so LCP
is fixed at the first tap while INP starts from it. CLS keeps accumulating
unexpected shifts for the page's lifetime and is reported when the page is
no longer visible, which is why it comes last.

## frontend-engineering-L1-02-core-web-vitals-q08

```yaml
id: frontend-engineering-L1-02-core-web-vitals-q08
format: mcq
difficulty: 2
tags: [lcp, resource-load-delay, subparts]
source: https://web.dev/articles/optimize-lcp
last-verified: 2026-09-28
status: verified
```

### Stem

Field data breaks the home page's 2.3 s LCP into TTFB 200 ms, resource
load delay 1,400 ms, resource load duration 600 ms and element render delay
100 ms; the LCP element is the hero image, which a carousel script inserts
into the DOM after it runs. Which fix do you ship first?

Constraints: one dev, two days; the hero must stay the first carousel slide.

### Options

- A) Serve the hero as AVIF at a lower quality setting to shrink the file from 400 KB to 150 KB
- B) Move the HTML rendering to a faster origin region to cut TTFB from 200 ms to 80 ms
- C) Put the first slide's `<img>` in the initial HTML, or preload it, so its request starts early
- D) Remove the render-blocking analytics script from `<head>` so the image paints sooner after it loads

### Answer

C

### Why

web.dev's guideline shares put resource load delay under 10% of LCP; here it
is 1,400 of 2,300 ms, about 61%, because the browser's preload scanner only
finds an image that is present in the HTML, and web.dev lists an `<img>`
"dynamically added to the page using JavaScript" among resources it cannot
discover. Making the image discoverable attacks the largest subpart; the
other three are already near their guideline shares.

### Tradeoffs

- A) wins when resource load duration is the oversized subpart — here it is 600 ms, and web.dev warns that shrinking the file alone can just shift time into render delay.
- B) wins when TTFB dominates — here it is 200 ms, under 10% of the total.
- C) fits — accept: the first slide's URL is duplicated in the markup or a preload tag, and the carousel must not re-request it.
- D) wins when element render delay is large — here it is 100 ms, so removing the script buys at most that.

## frontend-engineering-L1-02-core-web-vitals-q09

```yaml
id: frontend-engineering-L1-02-core-web-vitals-q09
format: mcq
difficulty: 2
tags: [inp, yield-main-thread, long-task]
source: https://web.dev/articles/optimize-inp
last-verified: 2026-09-28
status: verified
```

### Stem

Clicking a column header in the orders table sorts 20,000 rows in a
synchronous loop that takes about 300 ms, and the field INP for the page is
420 ms. Pick the change for this sprint.

Constraints: the sort must stay in the page (rows are already in memory and
the sort depends on DOM-measured column widths); users need to see the
header react at once.

### Options

- A) Debounce the header's click handler by 300 ms so rapid clicks do not queue several sorts
- B) Set the header's "sorting" state in the handler, then run the sort from a `setTimeout` callback
- C) Run the sort inside a `requestAnimationFrame` callback so it lines up with the browser's next frame
- D) Move the sort into a Web Worker and post the sorted rows back to the page when it finishes

### Answer

B

### Why

web.dev's first advice for INP is to "do as little work as possible" in the
event callback and to yield to the main thread: "`setTimeout` is one way to
break up tasks, because the callback passed to it runs in a new task". The
handler then ends after setting state, the browser paints the "sorting"
header, and the 300 ms of work runs in the following task; the interaction's
next paint no longer waits for the sort.

### Tradeoffs

- A) breaks at the first click — a debounce delays the handler but the sort still runs 300 ms on the main thread before the next paint.
- B) fits — accept: the sorted rows appear one frame later than they would with a synchronous sort, and the pending state must be rendered.
- C) breaks at the frame itself — a `requestAnimationFrame` callback runs before that frame is painted, which is why web.dev nests `setTimeout` inside it to push work past the paint.
- D) wins when the work is pure data with no DOM dependency and worth the transfer cost — here the sort reads DOM-measured widths, which a worker cannot access.

## frontend-engineering-L1-02-core-web-vitals-q10

```yaml
id: frontend-engineering-L1-02-core-web-vitals-q10
format: debug-snippet
difficulty: 2
tags: [inp, input-delay, attribution]
source: https://web.dev/articles/inp
last-verified: 2026-09-28
status: verified
```

### Stem

A teammate wants to rewrite the save button's click handler because field
INP is 420 ms. The attribution sample below is the worst interaction from
yesterday. What does it say the time went to?

### Code

```json
{
  "name": "INP",
  "value": 420,
  "attribution": {
    "interactionTarget": "#save-btn",
    "interactionType": "pointer",
    "inputDelay": 310,
    "processingDuration": 80,
    "presentationDelay": 30
  }
}
```

### Options

- A) The click handler itself: 420 ms of processing, so the handler's work must shrink
- B) Waiting before the handler started: the main thread was busy with another task when the tap arrived
- C) Painting after the handler: a heavy layout or style recalculation ran after the click, before the frame
- D) The network: the save request's round trip is counted until the response renders

### Answer

B

### Why

web.dev splits an interaction into input delay, processing duration and
presentation delay; "an input delay occurs until event handlers start
running, possibly caused by factors such as long tasks on the main thread".
Here 310 of the 420 ms passed before the handler ran, and the handler took
80 ms, so rewriting it could save at most 80 ms. The fix is whatever task
was occupying the main thread at tap time, such as a script that runs on a
timer.

### Why not

- A) Reads the total as processing; the sample puts processing at 80 ms.
- C) Presentation delay is 30 ms here; a heavy paint would show up in that field.
- D) INP ends at the next paint after the handlers; a network response that arrives later is not part of the interaction.

## frontend-engineering-L1-02-core-web-vitals-q11

```yaml
id: frontend-engineering-L1-02-core-web-vitals-q11
format: mcq
difficulty: 2
tags: [ttfb, lcp, server-time]
source: https://web.dev/articles/ttfb
last-verified: 2026-09-28
status: verified
```

### Stem

The article page's LCP is 2.9 s at the 75th percentile, broken down as TTFB
1,400 ms, resource load delay 150 ms, resource load duration 1,200 ms and
element render delay 150 ms. Which subpart do you attack first?

Constraints: the LCP element is a 300 KB hero image already in the initial
HTML; pages are rendered on demand by the origin with no HTML caching.

### Options

- A) Load duration: recompress the hero image and serve it from a nearer edge
- B) Load delay: add a `<link rel="preload">` for the hero so its request starts earlier
- C) Render delay: drop the render-blocking scripts that run before the image paints
- D) TTFB: cache the rendered HTML at the CDN so the origin is not hit for every view

### Answer

D

### Why

web.dev's guide values for TTFB are "0.8 seconds or less" for good, and
because TTFB "precedes user-centric metrics such as FCP and LCP", nothing
else on the page can start before it. At 1,400 ms it is about 48% of this
LCP and over its own threshold, while load delay and render delay are each
about 5%, within web.dev's under-10% guideline, and load duration at about
41% matches its ~40% share.

### Tradeoffs

- A) wins when load duration is the subpart over its share — here 1,200 ms is about 41% of LCP, in line with the ~40% guideline.
- B) wins when the image is discovered late — here the `<img>` is in the initial HTML and load delay is 150 ms, about 5%.
- C) wins when render delay is large — here it is 150 ms, so the most it can return is that.
- D) fits — accept: cached HTML is shared across visitors, so any per-visitor content must move out of the cached document.

## frontend-engineering-L1-02-core-web-vitals-q12

```yaml
id: frontend-engineering-L1-02-core-web-vitals-q12
format: mcq
difficulty: 1
tags: [cls, symptom-to-metric, attribution]
source: https://web.dev/articles/cls
last-verified: 2026-09-28
status: verified
```

### Stem

Support tickets say "the Buy button jumps away just as I tap it, and I hit
the ad instead". Which metric do you instrument with attribution first to
find the cause?

Constraints: the page's field vitals are all "good" at the 75th percentile,
so the problem is a subset of loads; you can add one collection hook this
week.

### Options

- A) INP, attributing the slow interaction to its target element
- B) LCP, attributing the largest paint to the element that painted it
- C) CLS, attributing each layout shift to the elements that moved
- D) TTFB, attributing the server time to the slow backend route

### Answer

C

### Why

A button that moves out from under a tap is an unexpected layout shift, the
thing CLS measures: web.dev defines it from the impact and distance of
unstable elements between two frames, and attribution reports which
elements moved. A good p75 does not rule it out, since the shift may hit a
quarter of loads, and the tickets describe movement, not slowness.

### Tradeoffs

- A) wins when the complaint is that the tap responds late — here the tap lands, only on the wrong element.
- B) wins when the complaint is that the page shows nothing for seconds — here the content is there and moving.
- C) fits — accept: attribution names the shifted elements, not the script or resource that caused the shift, so a second step follows.
- D) breaks at the first sample — TTFB ends when the first byte arrives, before anything is painted, so it cannot record a button moving after paint.
