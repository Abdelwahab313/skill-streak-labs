---
lesson: frontend-engineering-L3-03-lcp-regression
title: Fixing an LCP regression
skill: frontend-engineering
track: performance
level: L3
status: verified
version-pin: "Chromium 149.0.7827.3 via Playwright, Node v22.22.3 (code items); concepts unpinned"
question-count: 12
updated: 2026-09-28
---

## frontend-engineering-L3-03-lcp-regression-q01

```yaml
id: frontend-engineering-L3-03-lcp-regression-q01
format: debug-snippet
difficulty: 3
tags: [lcp-attribution, resource-load-delay, lazy-loading]
source: https://web.dev/articles/optimize-lcp
last-verified: 2026-09-28
status: verified
```

### Stem

Mobile LCP p75 on your product page went from 1.9 s to 3.4 s the day the
image PR below shipped; the web-vitals attribution for a typical poor visit
is above the diff. What is the regression's mechanism?

### Code

```json
{"name": "LCP", "value": 3440, "rating": "poor",
 "attribution": {"target": "main > img.hero", "url": "https://shop.example/img/hero-1600.avif",
  "timeToFirstByte": 610, "resourceLoadDelay": 1850,
  "resourceLoadDuration": 720, "elementRenderDelay": 260}}
```

```diff
-<img class="hero" src="/img/hero-1600.avif" width="1600" height="900" alt="">
+<img class="hero" src="/img/hero-1600.avif" width="1600" height="900" alt="" loading="lazy">
```

### Options

- A) `loading="lazy"` on the hero defers its request until layout confirms it is in the viewport, so the request starts 1.85 s after the first byte
- B) The 610 ms first byte shows the CDN cache missing for this URL, which pushes every later step of the waterfall back by the same amount
- C) The hero file is too heavy for a 4G connection, so the 720 ms transfer is where the time goes and a smaller AVIF encode fixes it
- D) A render-blocking stylesheet holds the paint after the image bytes arrive, which is what the 260 ms element render delay measures

### Answer

A

### Why

The four subparts add up to the LCP with no gap, and web.dev's guideline is
that the two "delay" parts stay under 10% each; here resource load delay is
1,850 of 3,440 ms (54%). "Using lazy loading means that the resource won't
be loaded until after layout confirms the image is in the viewport", which
is why web.dev says to "never lazy-load your LCP image". The other subparts
are inside their guideline shares (TTFB 18%, load 21%, render 8%).

### Why not

- B) 610 ms is 18% of the total, under the ~40% share web.dev expects for TTFB; it is not what changed with the PR.
- C) 720 ms is 21%, under the ~40% share for load duration; the file did not change in the PR.
- D) 260 ms is 8%, inside the <10% guideline for render delay.

## frontend-engineering-L3-03-lcp-regression-q02

```yaml
id: frontend-engineering-L3-03-lcp-regression-q02
format: mcq
difficulty: 3
tags: [fetchpriority, lazy-loading, lcp-fix]
source: https://web.dev/articles/optimize-lcp
last-verified: 2026-09-28
status: verified
```

### Stem

Same page: the hero `<img>` sits in the first viewport on every device, and
the attribution shows 1,850 ms of resource load delay since it was given
`loading="lazy"`. Pick the fix.

Constraints: the hero is a 38 kB AVIF on the page's own origin; 2 devs, ships
today; the images below the fold must keep lazy loading.

### Options

- A) Keep `loading="lazy"` on the hero and add a `<link rel="preload" as="image" fetchpriority="high">` for it in the head so it downloads before layout
- B) Remove `loading="lazy"` from the hero and set `fetchpriority="high"` on it, leaving lazy loading on the images below the fold
- C) Move the hero to a CSS background on `<main>` so it loads with the stylesheet instead of waiting in the image queue with the others
- D) Re-encode the hero at 24 kB and serve it through the image CDN's resize endpoint so the transfer finishes sooner on 4G

### Answer

B

### Why

The rule of thumb is that "your LCP resource should start loading at the
same time as the first resource loaded by that page" (web.dev). An `<img>`
with `src` in the HTML is discoverable by the preload scanner, so removing
`loading="lazy"` restores that; images start at low priority and are boosted
only after layout, which `fetchpriority="high"` skips by letting the image
"start at High immediately".

### Tradeoffs

- A) wins when the LCP image is not in the HTML at all, such as a CSS background — here the `<img>` is in the markup and lazy, and web.dev's warning is to never lazy-load the LCP image, whatever else is added.
- B) fits — accept: the hero always downloads, even for visitors who never scroll, and `fetchpriority="high"` on more than one or two images stops helping. The request starts with the first resource instead of 1.85 s later.
- C) breaks at discovery — a CSS background image cannot be found by scanning the HTML, so it starts after the stylesheet has been downloaded and applied: the same subpart grows for a different reason.
- D) wins when resource load duration is the dominant subpart — here it is 720 ms of 3,440 (21%), and a smaller file leaves the 1,850 ms delay untouched.

## frontend-engineering-L3-03-lcp-regression-q03

```yaml
id: frontend-engineering-L3-03-lcp-regression-q03
format: cloze-config
difficulty: 3
tags: [preload, css-background, resource-discovery]
source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel/preload
last-verified: 2026-09-28
status: verified
```

### Stem

Your landing page's hero is a CSS background set in `main.css`, and the
attribution shows 1.2 s of resource load delay while the stylesheet
downloads. Fill in the attribute value so the preload starts the image
alongside the stylesheet.

Constraints: the image URL is stable and on the same origin.

### Config

```html
<link rel="stylesheet" href="/css/main.css">
<link rel="preload" as="____" href="/img/hero-1600.avif" fetchpriority="high" type="image/avif">
```

### Answer

`image`

### Why

A background image "cannot be discovered from scanning the HTML document
response" because the browser must download and apply the stylesheet first;
web.dev's fix is to preload it "with a high fetch priority" so it starts
with the stylesheet. `as` names the destination so the browser fetches with
the right priority and can match the preloaded response to the later request;
MDN lists `image` among the values, and a wrong or missing `as` means the
image is fetched again when the CSS asks for it.

## frontend-engineering-L3-03-lcp-regression-q04

```yaml
id: frontend-engineering-L3-03-lcp-regression-q04
format: predict-output
difficulty: 3
tags: [lcp-entries, performance-observer, candidate-change]
source: https://web.dev/articles/lcp
last-verified: 2026-09-28
status: verified
```

### Stem

To see how the browser picks the LCP element, you serve the page below from
a local server that delays `hero.png` by 800 ms and read the entries after
`load`. What does the observer report?

### Code

```html
<!doctype html><html><head><meta charset="utf-8">
<style>body{margin:0;font:20px sans-serif}h1{margin:16px}img{display:block;width:800px;height:400px}</style></head>
<body>
<h1>Autumn sale: everything ships free this week</h1>
<img fetchpriority="high" src="/hero.png" alt="">
<p>Lorem ipsum dolor sit amet. Lorem ipsum dolor sit amet. … (20 repeats)</p>
</body></html>
```

```js
new PerformanceObserver((list) => {
  for (const e of list.getEntries())
    console.log(Math.round(e.startTime), e.element.tagName.toLowerCase(), e.size, e.url)
}).observe({ type: 'largest-contentful-paint', buffered: true })
```

### Options

- A) One entry, the `<img>` at about 870 ms: text is a candidate only when a page has no image at all
- B) One entry, the `<p>` at about 120 ms: the image finished after the first paint, so it is no longer considered
- C) Two entries: the `<p>` at about 120 ms, then the `<img>` at about 870 ms; the last entry is the LCP
- D) Two entries: the `<h1>` first, then the `<img>`; the `<h1>` remains the LCP because it painted first

### Answer

C

### Why

The browser dispatches an entry "as soon as the browser has painted the
first frame" and "another PerformanceEntry any time the largest contentful
element changes"; "images that haven't yet loaded aren't considered
rendered", so the text wins the first frame and the image takes over when
it paints (web.dev, LCP). The `<p>` beats the `<h1>` because size is the
visible text rectangle, and "you should only report the most recently
dispatched PerformanceEntry".

### Why not

- A) Text blocks are candidates in their own right; the image simply replaces the text once it is the larger rendered element.
- B) A larger element that renders later produces a new entry; entries stop only on user interaction or when the tab is backgrounded.
- D) The paragraph's text rectangle is larger than the heading's, and the first candidate does not stay the LCP once a larger one renders.

### Verified-output

```
--- /eager  (img loading=null fetchpriority=high)
largest-contentful-paint  startTime=124ms  element=<p>  size=115644
largest-contentful-paint  startTime=872ms  element=<img>  size=320000  url=/hero.png
hero.png requestStart=33ms responseEnd=834ms
LCP=872ms  timeToFirstByte=8  resourceLoadDelay=26  resourceLoadDuration=801  elementRenderDelay=38
```

Chromium 149.0.7827.3 (headless, via Playwright) against a Node v22.22.3 `http` server on localhost that answers `hero.png` (800×400 noise PNG, 960,758 bytes) after an 800 ms delay; the subparts were computed from the navigation and resource entries as web-vitals does (`requestStart - responseStart`, `responseEnd - requestStart`, `startTime - responseEnd`).

## frontend-engineering-L3-03-lcp-regression-q05

```yaml
id: frontend-engineering-L3-03-lcp-regression-q05
format: what-breaks
difficulty: 4
tags: [font-display, text-lcp, font-block-period]
source: https://web.dev/articles/optimize-lcp
last-verified: 2026-09-28
status: verified
```

### Stem

Your article pages' LCP element is the headline, set in a self-hosted 84 kB
brand font; since the font moved in-house with `font-display: block`, p75
LCP rose from 2.1 s to 2.9 s on 3G. Pick the change.

Constraints: the headline must show the brand font once it has loaded; p75
target 2.5 s; the critical CSS is inlined and must stay small.

### Scenario

The headline is invisible during the font's block period, and a text node in
that state is not a rendered LCP candidate, so the LCP lands when the font
arrives.

### Options

- A) Keep `font-display: block` and preload the font file in the head with `<link rel="preload" as="font" crossorigin>`
- B) Set `font-display: optional` so the headline renders in the fallback font at once and stays in it for this page view
- C) Inline the font as a `data:` URL inside the critical CSS so no separate font request has to be made before the headline paints
- D) Set `font-display: swap` and preload the font, so the headline paints in the fallback at once and switches when the font arrives

### Answer

D

### Why

"Neither are text nodes using web fonts during the font block period"
considered rendered, so a blocked headline cannot be the LCP until the font
lands (web.dev, LCP). With "a `font-display` value of anything other than
`auto` or `block`, then text will always be visible during load, and LCP
won't be blocked on an additional network request" (web.dev, optimize LCP);
`swap` keeps an infinite swap period, so the brand font still replaces the
fallback when it arrives.

### Tradeoffs

- A) wins when the font is small enough to arrive before the block period ends on the slowest cohort — here 84 kB over 3G still keeps the headline invisible until the bytes land, and the preload only moves the start.
- B) wins when the brand accepts the fallback font for the whole page view on slow connections — `optional` has "no swap period" (MDN), so the brand font never replaces the fallback here.
- C) breaks at the critical CSS — base64 turns 84 kB into about 112 kB inside the inlined stylesheet, and web.dev warns data URLs cannot be cached and add decode cost.
- D) fits — accept: a visible switch from fallback to brand font, and a layout shift unless the fallback's metrics are tuned. The headline paints and counts as the LCP at once.

## frontend-engineering-L3-03-lcp-regression-q06

```yaml
id: frontend-engineering-L3-03-lcp-regression-q06
format: order-steps
difficulty: 3
tags: [lcp-investigation, field-data, attribution]
source: https://web.dev/articles/optimize-lcp
last-verified: 2026-09-28
status: verified
```

### Stem

The weekly Core Web Vitals report shows the checkout page's mobile LCP p75
moved from "good" to "needs improvement". Order the investigation, first to
last.

### Steps

- A) Check the field data (CrUX or RUM) for this URL against the origin, mobile against desktop, to confirm the regression is real and where it lives
- B) Pull the LCP subparts from the RUM attribution for the affected visits to see which of TTFB, load delay, load duration or render delay grew
- C) Reproduce in a lab trace under matching device and network settings, and identify the LCP element and its resource in the waterfall
- D) Apply the fix for that subpart (discovery, priority, size, blocking, or first byte)
- E) Confirm the fix in field data after release, since lab and field can disagree

### Answer

A, B, C, D, E

### Why

web.dev's guide starts with real users: "always concentrate on the real user
data first", checking URL versus origin and device type to tell a page issue
from a site-wide one. The subpart breakdown then says where the time went,
so the lab trace is used to explain rather than to decide; "if Lighthouse
and CrUX disagree, then CrUX likely provides a more accurate picture", which
is also why the fix is judged in the field afterwards.

## frontend-engineering-L3-03-lcp-regression-q07

```yaml
id: frontend-engineering-L3-03-lcp-regression-q07
format: mcq
difficulty: 4
tags: [ttfb, cdn-cache-key, query-parameters]
source: https://web.dev/articles/optimize-lcp
last-verified: 2026-09-28
status: verified
also: [system-design-L2-03-cdn-static]
```

### Stem

Your campaign landing page has a p75 LCP of 3,100 ms whose attribution reads
TTFB 1,900, load delay 90, load duration 640, render delay 470; 60% of its
visits arrive through links carrying `utm_*` parameters, and the CDN's hit
rate on those URLs is 3%. Pick the fix.

Constraints: a CDN sits in front of the origin; the server never reads the
`utm_*` parameters; the analytics script reads them in the browser.

### Options

- A) Configure the CDN cache key to ignore the `utm_*` query parameters so campaign URLs share the cached page
- B) Add `fetchpriority="high"` to the hero and preload it, so the image starts as early as possible after the first byte
- C) Turn on streaming server rendering so the shell leaves the server before the slowest data call completes
- D) Move the hero to the page's own origin with a preconnect, so the image skips a second connection setup

### Answer

A

### Why

TTFB is 61% of this LCP, and web.dev names the cause: cached content cannot
be used from the edge "if unique URL parameters are used by visitors for
analytics, even if they don't result in different pages", so each campaign
URL is a miss that travels to the origin. Normalising the cache key makes
those visits edge hits, which is the only subpart that can be moved here;
"nothing can happen on the frontend until the backend delivers that first
byte".

### Tradeoffs

- A) fits — accept: any parameter the server does read must stay in the key, and the analytics script keeps reading `location.search` on the client. Campaign URLs become cache hits and TTFB drops to the edge's.
- B) wins when resource load delay is the largest subpart — here it is 90 ms, and the 1,900 ms sits before the first byte, which no attribute in the page can move.
- C) wins when TTFB is spent rendering on the origin — here it is spent reaching the origin at all, and a cache miss still travels the whole way before a shell can stream.
- D) wins when a cross-origin connection shows up in the load delay — here the image starts 90 ms after the first byte, so there is no connection cost to remove.

## frontend-engineering-L3-03-lcp-regression-q08

```yaml
id: frontend-engineering-L3-03-lcp-regression-q08
format: what-breaks
difficulty: 3
tags: [render-blocking-css, element-render-delay, critical-css]
source: https://web.dev/articles/optimize-lcp
last-verified: 2026-09-28
status: verified
```

### Stem

Your app's single `app.css` grew to 480 kB (61 kB compressed) and the
product page's attribution now shows 1,300 ms of element render delay
against a hero that finishes loading at about 600 ms. Pick the change.

Constraints: the hero is a 38 kB AVIF; the page must be styled at first
paint; 4 devs; one stylesheet for the whole app today.

### Scenario

The image and the stylesheet start together; the image arrives at about
600 ms, but nothing after the stylesheet can render until it has arrived at
about 1.9 s.

### Options

- A) Inline all of `app.css` into the HTML document so the render-blocking stylesheet request disappears from the waterfall
- B) Split the rules the first viewport needs into a small inline block and load the rest of `app.css` without blocking render
- C) Preload `app.css` with `fetchpriority="high"` so it downloads ahead of the hero image and finishes sooner on 4G
- D) Give the hero `fetchpriority="high"` and `decoding="sync"` so it paints as soon as its image bytes have arrived

### Answer

B

### Why

"Style sheets loaded from the HTML markup will block rendering of all
content that follows them", so a sheet that "takes significantly longer to
load than the LCP resource" delays the element even after its bytes arrive
(web.dev). The recommended cure is to make the sheet smaller than the LCP
resource: remove unused CSS, "defer non-critical CSS: split your style sheet
out into styles that are required for initial page load and then styles
that can be loaded lazily".

### Tradeoffs

- A) wins when the stylesheet is small — web.dev recommends inlining only small sheets; 480 kB inlined is 480 kB of uncacheable HTML on every page view.
- B) fits — accept: a critical-CSS extraction step in the build and a second stylesheet that lands after first paint, so nothing above the fold may depend on it. The paint no longer waits for the 480 kB file.
- C) breaks at priority — early stylesheets already load at the highest priority (web.dev's fetch priority table), so the hint changes nothing and the 480 kB still has to arrive before paint.
- D) wins when the image is the last resource to arrive before paint — here it is ready at 600 ms, and the paint waits on the stylesheet, whatever the image's priority.

## frontend-engineering-L3-03-lcp-regression-q09

```yaml
id: frontend-engineering-L3-03-lcp-regression-q09
format: debug-snippet
difficulty: 4
tags: [fetchpriority, carousel, network-contention]
source: https://web.dev/articles/fetch-priority
last-verified: 2026-09-28
status: verified
```

### Stem

A teammate marked every slide of the home page carousel as high priority so
"the hero loads fast", and the attribution now shows the first slide taking
1,900 ms to load with only 40 ms of load delay. What is the defect?

### Code

```html
<ul class="carousel">
  <li><img src="/img/slide-1.avif" fetchpriority="high" width="1600" height="900" alt=""></li>
  <li><img src="/img/slide-2.avif" fetchpriority="high" width="1600" height="900" alt=""></li>
  <li><img src="/img/slide-3.avif" fetchpriority="high" width="1600" height="900" alt=""></li>
  <li><img src="/img/slide-4.avif" fetchpriority="high" width="1600" height="900" alt=""></li>
</ul>
```

```json
{"attribution": {"target": "ul.carousel > li:nth-child(1) > img", "timeToFirstByte": 420,
  "resourceLoadDelay": 40, "resourceLoadDuration": 1900, "elementRenderDelay": 60}}
```

### Options

- A) The slides lack `srcset` and `sizes`, so the browser fetches the 1600 px file on every device and the transfer takes too long on mobile 4G
- B) `fetchpriority` is ignored on images nested inside a list element, so all four slides stay at the default low priority for images
- C) Four high-priority images share the bandwidth, so slide 1 arrives no sooner than the rest; mark only slide 1 high and the others low
- D) Slides 2 to 4 should carry `loading="lazy"` instead of a priority, so the browser skips them until they scroll into the viewport

### Answer

C

### Why

"Setting a high priority on more than one or two images makes priority
setting unhelpful in reducing LCP" (web.dev, optimize LCP), and the fetch
priority guide's carousel example is exactly this case: only the first
visible image gets `fetchpriority="high"`, the offscreen slides get `low`.
Load delay is fine at 40 ms; the 1,900 ms is contention, which lowering the
other three removes.

### Why not

- A) Responsive sizes would shrink each file, but four files at equal priority would still share the pipe; the diagnosis is the priority, not the dimensions.
- B) The attribute applies to `<img>` wherever it sits; the docs' own carousel example uses it inside a list.
- D) The guide notes offscreen carousel slides "may be considered close enough to boost them to high and also load even if a `load=lazy` attribute is added", so lazy does not keep them out of the way; `fetchpriority="low"` does.

## frontend-engineering-L3-03-lcp-regression-q10

```yaml
id: frontend-engineering-L3-03-lcp-regression-q10
format: mcq
difficulty: 3
tags: [cross-origin, connection-setup, same-origin-images]
source: https://web.dev/articles/optimize-lcp
last-verified: 2026-09-28
status: verified
```

### Stem

Your hero comes from `img-cdn.example`, and the resource timing for it shows
310 ms between `connectStart` and `connectEnd` inside a 480 ms resource
load delay. Pick the change.

Constraints: your CDN can proxy the image CDN under your origin; the hero is
38 kB; the image is in the HTML as an `<img>` with `fetchpriority="high"`.

### Options

- A) Add `<link rel="preconnect" href="https://img-cdn.example">` so the connection is open before the image is discovered
- B) Preload the hero with `fetchpriority="high"` so its request is queued as soon as the HTML arrives
- C) Inline the hero as a `data:` URL in the HTML so no connection is needed for it at all
- D) Proxy the image CDN under your own origin's `/img/` path so the hero reuses the document's connection

### Answer

D

### Why

A resource "hosted on a different origin" cannot start until the browser
"connects to that origin", so web.dev's advice is to "host critical resources
on the same origin as your HTML document" and reuse the existing connection;
it adds that "many CDNs allow you to proxy requests from your origin to
theirs", which is the constraint here. Preconnect "can mitigate some of
this cost", but same origin removes it.

### Tradeoffs

- A) wins when the images cannot be served from your origin (a vendor CDN with no proxy option) — here web.dev's first choice, same origin, is available, and preconnect only shortens the setup that same origin removes.
- B) breaks at the connection — a preload of a cross-origin URL still opens the new connection first; the request is issued earlier and the 310 ms setup is unchanged.
- C) wins when the hero is a few kilobytes — base64 adds about 51 kB to every HTML response for a 38 kB image, uncacheable and with a decode cost web.dev warns about.
- D) fits — accept: a proxy rule on your CDN and image cache headers you now own. The hero is requested on the document's connection, with no setup.

## frontend-engineering-L3-03-lcp-regression-q11

```yaml
id: frontend-engineering-L3-03-lcp-regression-q11
format: cloze-config
difficulty: 4
tags: [timing-allow-origin, render-time, cross-origin-images]
source: https://web.dev/articles/lcp
last-verified: 2026-09-28
status: verified
```

### Stem

In your RUM data from Chrome versions before 133, the hero's LCP `startTime`
sometimes lands before FCP and matches the image's load time rather than its
paint. Fill in the header the image CDN must send so cross-origin images
expose their render time.

Constraints: images are served from `img-cdn.example`; the page origin is
`https://shop.example`.

### Config

```http
HTTP/1.1 200 OK
Content-Type: image/avif
Cache-Control: public, max-age=31536000, immutable
____: https://shop.example
```

### Answer

`Timing-Allow-Origin`

### Why

"The render timestamp of images was not originally exposed for cross-origin
images that lack the Timing-Allow-Origin header. Instead, only their load
time was exposed", which "can lead to the seemingly impossible situation
where LCP is reported by web APIs as earlier than FCP" (web.dev, LCP).
Chrome 133 exposes a coarsened render time without the header, but web.dev
still recommends sending it so metrics are accurate on older browsers.

## frontend-engineering-L3-03-lcp-regression-q12

```yaml
id: frontend-engineering-L3-03-lcp-regression-q12
format: what-breaks
difficulty: 3
tags: [lazy-loading, cms-templates, above-the-fold]
source: https://web.dev/articles/lcp-lazy-loading
last-verified: 2026-09-28
status: verified
```

### Stem

Your CMS started adding `loading="lazy"` to every image server-side; image
bytes per view fell by half, and p75 LCP rose by 600 ms on article pages
whose first content image is the LCP element on 70% of views. Pick the
change.

Constraints: the byte savings must be kept; the template places the featured
image and the first content image at the top of the article; the CMS decides
the attribute on the server.

### Scenario

The article template's first image now carries `loading="lazy"`, so its
request waits for layout, while the images below the fold are correctly
deferred.

### Options

- A) Exempt the featured image and the first content image from `loading="lazy"` in the template and keep lazy loading for the rest
- B) Remove `loading="lazy"` from every image and rely on the browser's own priority heuristics for the ones below the fold
- C) Keep `loading="lazy"` everywhere and add `fetchpriority="high"` to the first content image so it jumps the queue
- D) Replace the attribute with an IntersectionObserver script that sets each image's `src` from `data-src` when it nears the viewport

### Answer

A

### Why

web.dev's A/B test of exactly this CMS behaviour found that lazy-loading
only the images below the fold "results in a complete reversal of the LCP
regression" while image bytes stayed unchanged; the fix used a server-side
heuristic ("if the image is the first featured image on the page or the
first image in the main content, it's assumed to be above the fold") and
the article notes it is calibrated for the general case.

### Tradeoffs

- A) fits — accept: a server-side guess at which image is in the viewport, which heading length, viewport size and anchor links can defeat. The test kept the byte savings and removed the regression.
- B) wins when pages carry few images — in the same test, disabling lazy loading roughly doubled image bytes per view (577 to 1,173 kB on archive pages), which the constraint forbids.
- C) breaks at layout — a lazy image waits until layout confirms it is in the viewport before it is requested, so the request still starts late whatever its priority.
- D) wins when the browser matrix predates native lazy loading — here `data-src` hides the LCP image from the preload scanner, one of web.dev's named non-discoverable cases.
