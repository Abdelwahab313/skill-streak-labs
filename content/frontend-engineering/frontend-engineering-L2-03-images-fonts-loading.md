---
lesson: frontend-engineering-L2-03-images-fonts-loading
title: Loading images & fonts
skill: frontend-engineering
track: performance
level: L2
status: verified
version-pin: "concepts unpinned; measured items ran in Chromium 149 via Playwright against a Node v22.22.3 http server, 2026-09-28"
question-count: 12
updated: 2026-09-28
---

## frontend-engineering-L2-03-images-fonts-loading-q01

```yaml
id: frontend-engineering-L2-03-images-fonts-loading-q01
format: what-breaks
difficulty: 2
tags: [lazy-loading, lcp-image, fetchpriority]
source: https://web.dev/articles/browser-level-image-lazy-loading
last-verified: 2026-09-28
status: verified
```

### Stem

A PR added `loading="lazy"` to every `<img>` on the product page "to save
bandwidth", and LCP on mobile went from 2.1 s to 3.4 s. Pick the change.

Constraints: the hero `<img>` is in the initial HTML and is the LCP
element; 30 thumbnails sit below the fold; the PR merges this week.

### Scenario

Lighthouse now reports "Largest Contentful Paint image was lazily loaded"
and the hero request starts 900 ms later than before.

### Options

- A) Remove `loading="lazy"` from the hero and add `fetchpriority="high"`, keeping the thumbnails lazy
- B) Keep the attributes and add `<link rel="preload">` for the hero in `<head>` so its request starts early
- C) Keep the attributes and cut the hero's file size by 60% so the later request still finishes in time
- D) Keep the attributes and add `decoding="async"` to the hero so it paints as soon as it arrives

### Answer

A

### Why

web.dev: "Don't lazy-load images that are likely to be in-viewport when the
page loads, especially LCP images", because a lazy image is only requested
once the browser decides it is near the viewport, after layout, instead of
being fetched by the preload scanner from the HTML. Eager loading restores
the early request, `fetchpriority="high"` raises it above other images, and
the 30 thumbnails below the fold are exactly what lazy loading is for.

### Tradeoffs

- A) fits — accept: the hero competes at high priority with other critical resources, and any thumbnail that scrolls into view fast may arrive late.
- B) wins when the image is not in the initial HTML, such as a CSS background or a script-inserted `<img>` — here it is, so the preload duplicates a request the scanner would issue anyway once lazy is removed.
- C) breaks at the request start — the 900 ms delay happens before the first byte, so a smaller file shortens the download but not the wait.
- D) breaks at the fetch — `decoding` affects how the image is decoded after download and does nothing to when the request begins.

## frontend-engineering-L2-03-images-fonts-loading-q02

```yaml
id: frontend-engineering-L2-03-images-fonts-loading-q02
format: predict-output
difficulty: 3
tags: [srcset, sizes, device-pixel-ratio]
source: https://developer.mozilla.org/en-US/docs/Web/HTML/Guides/Responsive_images
last-verified: 2026-09-28
status: verified
```

### Stem

A reviewer says the 400-pixel candidate will be chosen on phones "because
the viewport is 390 px". The page is loaded in a 390 px wide viewport with
a device pixel ratio of 2 and the script logs the chosen URL; what does it
print?

### Code

```html
<img id="hero" src="/hero-800.svg"
     srcset="/hero-400.svg 400w, /hero-800.svg 800w, /hero-1600.svg 1600w"
     sizes="(max-width: 600px) 100vw, 600px"
     alt="Spring collection">
<script>
  window.addEventListener('load', () => {
    console.log(`viewport ${innerWidth}px, dpr ${devicePixelRatio}: currentSrc=${document.getElementById('hero').currentSrc}`)
  })
</script>
```

### Options

- A) `/hero-400.svg`, since `100vw` at 390 px fits inside the 400 w candidate
- B) `/hero-800.svg`, since 390 CSS px at DPR 2 needs 780 device pixels
- C) `/hero-1600.svg`, since a high-DPR screen is given the largest candidate
- D) An empty `currentSrc`, since it is only set once the image finishes decoding

### Answer

B

### Why

`sizes` tells the browser the slot width in CSS pixels (`100vw`, 390 px
here), and the `w` descriptors let it pick the candidate whose width covers
that slot times the device pixel ratio: 390 × 2 = 780, so the 800 w file is
the smallest that suffices. MDN's resolution-switching walkthrough has the
browser work out the slot from `sizes`, then "load the image referenced in
the srcset list that has the same size as the slot", noting that
high-resolution screens "need larger images than you might expect".
The same page in a DPR 1 context chose the 400 w file.

### Why not

- A) Ignores the pixel ratio; 400 device pixels stretched across 780 would be blurry.
- C) The browser picks the smallest sufficient candidate, not the largest available.
- D) `currentSrc` is set once the source is selected, before decoding.

### Verified-output

```
viewport 390px, dpr 2: currentSrc=http://127.0.0.1:4173/hero-800.svg
viewport 1280px, dpr 2: currentSrc=http://127.0.0.1:4173/hero-1600.svg
```

Chromium 149 via Playwright, `deviceScaleFactor: 2`, page served from a
local Node v22.22.3 http server. In a DPR 1 context the same page printed
`hero-400.svg` at 390 px and `hero-800.svg` at 1280 px.

## frontend-engineering-L2-03-images-fonts-loading-q03

```yaml
id: frontend-engineering-L2-03-images-fonts-loading-q03
format: cloze-config
difficulty: 2
tags: [font-preload, crossorigin, cors]
source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel/preload
last-verified: 2026-09-28
status: verified
```

### Stem

Your team preloads the brand font, but DevTools shows the font requested
twice and a console warning that the preload was not used. Fill in the
attribute the font preload is missing.

### Config

```html
<link rel="preload" href="/fonts/brand-var.woff2" as="font" type="font/woff2" ____>
```

### Answer

`crossorigin`

### Why

MDN: "font and fetch preloading requires the crossorigin attribute to be
set", because fonts "have to be fetched using anonymous-mode CORS", even
from the same origin; a preload without the attribute fetches in a
different mode, so the CSS font loader cannot reuse it and requests the
font again when `@font-face` needs it. The bare attribute means
`crossorigin="anonymous"`, which is what MDN's own font example uses.

## frontend-engineering-L2-03-images-fonts-loading-q04

```yaml
id: frontend-engineering-L2-03-images-fonts-loading-q04
format: mcq
difficulty: 2
tags: [font-display, swap, fout]
source: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@font-face/font-display
last-verified: 2026-09-28
status: verified
```

### Stem

On a 3G test the article page shows no headline text for about 2 seconds
until the brand font arrives. Pick the `font-display` value for the
headline face.

Constraints: text must be readable as soon as the page paints; marketing
requires the brand font to render on every visit, even a slow one; a
one-time swap from the fallback face is acceptable.

### Options

- A) `block`
- B) `fallback`
- C) `swap`
- D) `optional`

### Answer

C

### Why

MDN: `swap` "gives the font face an extremely small block period and an
infinite swap period", so text paints at once in the fallback face and is
swapped to the brand font whenever it lands, however late. The invisible
headline comes from the block period of the current setting; the values
that shorten or remove the swap period would keep the text visible but
leave slow visits without the brand font.

### Tradeoffs

- A) breaks at the block period — MDN gives `block` a short block period during which text is invisible, which is the 2-second blank the test shows.
- B) breaks at the slow visit — the short swap period ends before a 2-second font arrives, so the brand font is not used on that visit.
- C) fits — accept: a visible swap from fallback to brand font, with a layout shift if the two faces have different metrics.
- D) wins when avoiding any swap shift matters more than showing the brand font on a first visit — here marketing requires the font every time.

## frontend-engineering-L2-03-images-fonts-loading-q05

```yaml
id: frontend-engineering-L2-03-images-fonts-loading-q05
format: debug-snippet
difficulty: 2
tags: [cls, image-dimensions, aspect-ratio]
source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/img
last-verified: 2026-09-28
status: verified
```

### Stem

The landing page's CLS jumped after the hero was moved to a slower image
host. The page and the layout-shift entries it logged are below; what is
the defect?

### Code

```html
<style>img { width: 100%; height: auto }</style>
<script>
  window.__shifts = [];
  new PerformanceObserver((list) => {
    for (const e of list.getEntries())
      window.__shifts.push({ t: Math.round(e.startTime), value: Number(e.value.toFixed(4)), hadRecentInput: e.hadRecentInput });
  }).observe({ type: 'layout-shift', buffered: true });
</script>
<img src="/hero-800.svg?delay=800" alt="Spring collection">
<main><h1>Spring collection</h1><p>Free shipping on orders over $50.</p></main>
```

```
img-unsized.html: shifts=[{"t":844,"value":0.0849,"hadRecentInput":false}]
```

### Options

- A) The image host is slow, so the browser gives up reserving space after 500 ms; use a faster host
- B) The `<img>` has no `width` and `height`, so no space is reserved until the file arrives; add them
- C) `height: auto` in CSS forces a reflow when the image decodes; set a fixed pixel height instead
- D) The observer is registered before the image, so the entry is a false positive; move the script below it

### Answer

B

### Why

MDN: "including `height` and `width` enables the aspect ratio of the image
to be calculated by the browser prior to the image being loaded", and that
ratio "is used to reserve the space needed to display the image, reducing
or even preventing a layout shift". Without them the box is 0 px tall
until the 800 ms response lands, and the heading below moves down: the
0.0849 shift at 844 ms. With `width="800" height="400"` the same page
logged no shift.

### Why not

- A) Timing changes when the shift happens, not whether; the space is never reserved.
- C) `height: auto` with the attributes present computes the height from the aspect ratio; a fixed height would distort the image on other widths.
- D) Layout shifts are recorded by the browser regardless of observer order; `buffered: true` even replays earlier entries.

### Verified-output

```
--- img-unsized.html: shifts=[{"t":844,"value":0.0849,"hadRecentInput":false}]
--- img-sized.html: shifts=[]
```

Chromium 149 via Playwright (390×844 viewport); `img-sized.html` is the
same page with `width="800" height="400"` on the `<img>`; the image is
served after an 800 ms delay by a local Node v22.22.3 http server.

## frontend-engineering-L2-03-images-fonts-loading-q06

```yaml
id: frontend-engineering-L2-03-images-fonts-loading-q06
format: mcq
difficulty: 2
tags: [fetchpriority, carousel, lcp]
source: https://web.dev/articles/fetch-priority
last-verified: 2026-09-28
status: verified
```

### Stem

The home page carousel has five 300 KB slides in the HTML; the first is
the LCP element, but the network panel shows all five downloading together
and the first finishing last. Pick the fix.

Constraints: product keeps five slides; slides 2 to 5 are offscreen until
the user swipes.

### Options

- A) Add `<link rel="preload">` for all five slides so they start before the parser reaches them
- B) Add `decoding="sync"` to the first slide so the browser paints it before the others
- C) Cut the carousel to a single static image and drop the other four slides
- D) Add `fetchpriority="high"` to the first slide and `loading="lazy"` to the other four

### Answer

D

### Why

web.dev's guidance for carousels: "only the first visible image needs a
higher priority, and the others, typically offscreen initially can be set
to have lower priority"; `fetchpriority="high"` raises the LCP image above
its siblings, and lazy loading defers offscreen slides until they approach
the viewport, so they stop sharing bandwidth with the first.

### Tradeoffs

- A) breaks at bandwidth — five preloads all run at high priority, so the first slide still competes with four others it does not need.
- B) breaks at the network — `decoding` only affects the decode step after download; the five requests are unchanged.
- C) wins when product agrees to drop the carousel — here it keeps five slides.
- D) fits — accept: a fast swipe can reach a slide that has not started loading, so a placeholder is needed for that moment.

## frontend-engineering-L2-03-images-fonts-loading-q07

```yaml
id: frontend-engineering-L2-03-images-fonts-loading-q07
format: order-steps
difficulty: 2
tags: [font-loading, font-display, block-period]
source: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@font-face/font-display
last-verified: 2026-09-28
status: verified
```

### Stem

The body text uses a self-hosted web font declared with
`font-display: swap` in an external stylesheet. Order what happens to that
text from the stylesheet download to the final render.

### Steps

- A) The stylesheet downloads and the browser parses the `@font-face` rule
- B) Layout finds text that uses the face, and the font file request starts
- C) The extremely short block period ends and the text is painted in the fallback face
- D) The font file finishes downloading
- E) The text is re-rendered in the web font, shifting layout if the metrics differ

### Answer

A, B, C, D, E

### Why

A font declared in `@font-face` is only fetched once some text needs it,
which is why the request waits for the stylesheet and for layout. MDN
defines `swap` as "an extremely small block period and an infinite swap
period": the block period is the window in which text is invisible while
the font is awaited, and after it the fallback paints; the infinite swap
period means the web font replaces the fallback whenever it arrives.

## frontend-engineering-L2-03-images-fonts-loading-q08

```yaml
id: frontend-engineering-L2-03-images-fonts-loading-q08
format: mcq
difficulty: 2
tags: [responsive-images, srcset, resolution-switching]
source: https://developer.mozilla.org/en-US/docs/Web/HTML/Guides/Responsive_images
last-verified: 2026-09-28
status: verified
```

### Stem

The product photo is the same picture at every screen size, rendered at
100% of the viewport width on phones and in a fixed 600 px column on
desktop; mobile users currently download the 1600 px file. Pick the
markup.

Constraints: the image pipeline can emit 400, 800 and 1600 px versions;
the crop is identical at every size.

### Options

- A) One `<img>` with `srcset` width descriptors for the three files plus a `sizes` attribute
- B) A `<picture>` with a `<source media>` per breakpoint, each of them pointing at one of the three files
- C) The 1600 px file in `src` with CSS `max-width: 100%` so phones scale it down to fit
- D) A script that reads `window.innerWidth` on load and sets `src` to the matching file

### Answer

A

### Why

MDN separates two problems: "resolution switching", the same image at
different pixel sizes, and "art direction", different crops for different
layouts. Identical crops are the first, and its tool is `srcset` with
`w` descriptors plus `sizes`, which lets the browser choose the file for
the slot width and pixel ratio it has; the `<picture>` element's media
queries exist for the second.

### Tradeoffs

- A) fits — accept: `sizes` must be kept in step with the CSS layout, since the browser cannot know the column width before layout.
- B) wins when the crops differ by layout, the art-direction case — here they are identical, and `media` forces one file per breakpoint instead of letting the browser weigh pixel ratio.
- C) breaks at mobile data — every phone downloads the 1600 px file it then scales down.
- D) breaks at the preload scanner — an `<img>` whose source is set by script is not discovered from the HTML, so the request waits for the script to run.

## frontend-engineering-L2-03-images-fonts-loading-q09

```yaml
id: frontend-engineering-L2-03-images-fonts-loading-q09
format: what-breaks
difficulty: 3
tags: [font-subsetting, unicode-range, font-size]
source: https://web.dev/articles/font-best-practices
last-verified: 2026-09-28
status: verified
```

### Stem

The brand font ships as one 400 KB file covering Latin, Greek and
Cyrillic, while the site is English only. Pick the change.

Constraints: the brand font must render on every visit; the build pipeline
can emit extra font files; the font is on the critical path of every page.

### Scenario

Every first visit downloads 400 KB of font before headlines render in the
brand face; the Greek and Cyrillic glyphs are never used.

### Options

- A) Preload the 400 KB file so it starts downloading before the stylesheet is parsed
- B) Set `font-display: optional` so slow visits skip the font and render the fallback
- C) Split the file into Latin, Greek and Cyrillic subsets, each with a `unicode-range`
- D) Replace the brand font with a system font stack for body text and headlines

### Answer

C

### Why

web.dev: "The `unicode-range` descriptor in the `@font-face` declaration
informs the browser which characters a font can be used for", and "a font
file is downloaded if the page contains one or more characters matching
the unicode range". English pages match only the Latin subset, so the
other two are never requested and the critical-path font shrinks to the
glyphs in use.

### Tradeoffs

- A) breaks at the download itself — the same 400 KB still sits on the critical path, only requested earlier.
- B) wins when losing the brand font on slow visits is acceptable — here it must render every time.
- C) fits — accept: a subsetting step in the build, and web.dev notes preload "ignores `unicode-range` declarations", so the subsets cannot be preloaded selectively.
- D) wins when the brand allows system fonts for body text — here the brand font is required.

## frontend-engineering-L2-03-images-fonts-loading-q10

```yaml
id: frontend-engineering-L2-03-images-fonts-loading-q10
format: mcq
difficulty: 2
tags: [lazy-loading, long-lists, native-loading]
source: https://web.dev/articles/browser-level-image-lazy-loading
last-verified: 2026-09-28
status: verified
```

### Stem

The activity feed renders 200 thumbnails, all requested at load, and
mobile users on metered plans complain. Pick how the thumbnails load.

Constraints: every image has `width` and `height`; supported browsers all
implement `loading="lazy"`; no placeholder animation is required; 1 dev,
one day.

### Options

- A) An IntersectionObserver library that swaps in each image with a fade as it nears the viewport
- B) Keep loading all 200 at once and shrink each thumbnail to about 20 KB with stronger compression
- C) A `scroll` event listener that compares each image's position to the viewport and sets `src`
- D) The `loading="lazy"` attribute on every thumbnail below the first screen

### Answer

D

### Why

MDN: `loading="lazy"` "defers loading the image until it reaches a
calculated distance from the viewport, as defined by the browser", with no
script to write; web.dev recommends eager loading only for images visible
in the first viewport. With dimensions already set, the deferred images
reserve their space, so lazy loading costs no layout shift.

### Tradeoffs

- A) wins when you need a custom threshold, a placeholder effect or support for browsers without native lazy loading — here none of those is required, and it is a dependency plus code for one day's work.
- B) breaks at the metered plan — 200 × 20 KB is 4 MB before the user scrolls at all.
- C) breaks at scroll jank — the handler runs on the main thread for every scroll event and measures 200 elements each time.
- D) fits — accept: the browser chooses the distance threshold, so images near the fold may still load eagerly and a fast scroll can reach an image that has not started.

## frontend-engineering-L2-03-images-fonts-loading-q11

```yaml
id: frontend-engineering-L2-03-images-fonts-loading-q11
format: debug-snippet
difficulty: 2
tags: [font-discovery, preload, critical-path]
source: https://web.dev/articles/font-best-practices
last-verified: 2026-09-28
status: verified
```

### Stem

Headlines on the home page render in the brand font only at about 1.7 s
although the HTML arrives at 0.2 s. The request timeline below is from a
mid-range phone on 4G; which diagnosis fits?

### Code

```
0.20 s  GET /                      200  html        12 KB   done 0.25
0.25 s  GET /css/app.css           200  css         48 KB   done 0.90   (render-blocking)
0.95 s  GET /fonts/brand.woff2     200  font       210 KB   done 1.60
1.65 s  headline text painted in brand font
```

### Options

- A) The font is referenced only from the stylesheet, so its request waits for the CSS; preload it from the HTML
- B) The font file is too large for 4G; subset it to under 50 KB so the request finishes sooner
- C) The phone does not support WOFF2, so the browser falls back to a second format after a failed attempt
- D) The face uses `font-display: block`, which delays the request until the block period expires

### Answer

A

### Why

web.dev's font advice starts with discovery: inlining or preloading "allows
the browser to discover the font declarations sooner as the browser doesn't
need to wait for the external stylesheet to download". The timeline shows
the font request starting at 0.95 s, right after the stylesheet finishes,
so 700 ms of the delay is discovery, not transfer; a `<link rel="preload"
as="font">` in the HTML starts the request beside the CSS.

### Why not

- B) Size explains the 650 ms transfer, not the 700 ms gap before the request; subsetting alone leaves the late start.
- C) A failed attempt would appear as its own line in the timeline; there is one successful request.
- D) `font-display` decides what text looks like while waiting; it does not delay the request.

## frontend-engineering-L2-03-images-fonts-loading-q12

```yaml
id: frontend-engineering-L2-03-images-fonts-loading-q12
format: mcq
difficulty: 2
tags: [image-formats, picture-element, avif]
source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/picture
last-verified: 2026-09-28
status: verified
```

### Stem

Product images are 300 KB JPEGs; the AVIF versions are 90 KB. Pick how to
ship them.

Constraints: analytics shows about 8% of visitors on browsers without AVIF
support; the images are `<img>` elements in the server-rendered HTML; the
pipeline can produce any format.

### Options

- A) Serve the AVIF file from `src` and drop the JPEG entirely, since most browsers now decode it
- B) Use `<picture>` with `<source type="image/avif">` and `<source type="image/webp">` above the JPEG `<img>`
- C) Keep JPEG only and lower its quality setting until the file is about 90 KB
- D) Detect AVIF support in a script on load and swap each `src` to the AVIF file when supported

### Answer

B

### Why

MDN: to decide which URL to load, "the user agent examines each
`<source>`'s `srcset`, `media`, and `type` attributes to select a
compatible image", so a browser that cannot decode AVIF skips that source
and takes the next one it supports, with the `<img>` as the guaranteed
fallback. The choice is made while parsing the HTML, so the right file is
requested at discovery time with no script involved.

### Tradeoffs

- A) breaks at the 8% — a browser without AVIF support shows a broken image, with no fallback in the markup.
- B) fits — accept: three encodes per image and more markup, and the browser's choice is by format support, not by file size.
- C) wins when the pipeline cannot produce new formats — here it can, and a JPEG squeezed to 90 KB shows visible artifacts the AVIF does not.
- D) breaks at the preload scanner — a `src` swapped by script is requested only after the script runs, after the JPEG or a placeholder was already requested from the HTML.
