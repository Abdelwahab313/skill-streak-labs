---
lesson: frontend-engineering-L3-04-bundle-splitting
title: Bundle size & code splitting
skill: frontend-engineering
track: performance
level: L3
status: verified
version-pin: "rollup 4.63.5, @rollup/plugin-node-resolve 16.0.3, @rollup/plugin-commonjs 29.0.3, vite 8.3.1, marked 18.0.14, lodash 4.18.1, lodash-es 4.18.1, Node v22.22.3 — npm, 2026-09-28 (code items); concepts unpinned"
question-count: 12
updated: 2026-09-28
---

## frontend-engineering-L3-04-bundle-splitting-q01

```yaml
id: frontend-engineering-L3-04-bundle-splitting-q01
format: predict-output
difficulty: 3
tags: [dynamic-import, shared-modules, rollup-chunks]
source: https://rollupjs.org/tutorial/
last-verified: 2026-09-28
status: verified
```

### Stem

A PR moves the markdown editor behind a dynamic `import()`; both the entry
and the editor use `utils.js`, and a reviewer asks whether `utils` ends up
duplicated. What does Rollup emit for these three files?

### Code

```js
// src/main.js
import { fmt } from './utils.js'
document.getElementById('out').textContent = fmt('ready')
document.getElementById('edit').addEventListener('click', async () => {
  const { openEditor } = await import('./editor.js')
  openEditor()
})

// src/utils.js
export const fmt = (s) => `[${new Date().toISOString().slice(11, 19)}] ${s}`
export const slug = (s) => s.toLowerCase().replace(/\s+/g, '-')

// src/editor.js
import { marked } from 'marked'
import { fmt, slug } from './utils.js'
export function openEditor() {
  document.getElementById('out').innerHTML = marked(`# ${fmt('editor')} ${slug('Hello World')}`)
}
```

```js
// rollup.config.mjs
import { nodeResolve } from '@rollup/plugin-node-resolve'
export default {
  input: 'src/main.js',
  plugins: [nodeResolve()],
  output: { dir: 'dist', format: 'es', entryFileNames: '[name]-[hash].js', chunkFileNames: '[name]-[hash].js' },
}
```

### Options

- A) Two chunks: `main` holds `utils.js`, and `editor` holds `marked` plus its own copy of `utils.js`, so each chunk is self-contained
- B) Two chunks: `main` holds `utils.js` and exports `fmt` and `slug`; `editor` holds `marked` and imports those two from `main`
- C) Three chunks: `main`, `editor` and a shared `utils` chunk that both import, because a module used twice is always split out
- D) One file: the dynamic import is inlined into `main` because `editor.js` and `main.js` share a dependency with each other

### Answer

B

### Why

"Rollup will use the dynamic import to create a separate chunk that is only
loaded on demand", and "Rollup will never duplicate code and instead create
additional chunks to only ever load the bare minimum necessary" (rollupjs.org
tutorial). `utils.js` is already needed by the entry, so it lives there, and
the editor chunk imports the two functions from `main` instead of carrying a
copy. A third chunk appears only when the shared module is not part of a
chunk that is loaded anyway.

### Why not

- A) Duplication is what Rollup's chunking avoids; the editor chunk imports from `main`.
- C) A separate chunk is made when the shared code is not already in a loaded chunk; here the entry contains it.
- D) A dynamic import is a split point; the chunk is loaded on the click, not inlined.

### Verified-output

```
46199 editor-BoQzwVZr.js
377 main-DXnTQREc.js
-- editor-BoQzwVZr.js
import { f as fmt, s as slug } from './main-DXnTQREc.js'
export { openEditor }
-- main-DXnTQREc.js
import('./editor-BoQzwVZr.js')
export { fmt as f, slug as s }
```

rollup v4.63.5 with @rollup/plugin-node-resolve 16.0.3, marked 18.0.14, Node v22.22.3; sizes in bytes, unminified; the `import` and `export` lines are grepped from the two output files.

## frontend-engineering-L3-04-bundle-splitting-q02

```yaml
id: frontend-engineering-L3-04-bundle-splitting-q02
format: cloze-config
difficulty: 3
tags: [manual-chunks, vendor-split, long-term-caching]
source: https://rollupjs.org/configuration-options/#output-manualchunks
last-verified: 2026-09-28
status: verified
```

### Stem

Every release changes the hash of the 46 kB editor chunk although the
markdown library in it never changes, so returning users download it
again. Fill in the option that puts the library into its own chunk.

Constraints: Rollup 4; the library is `marked`; app code keeps its own
chunks.

### Config

```js
export default {
  input: 'src/main.js',
  plugins: [nodeResolve()],
  output: {
    dir: 'dist', format: 'es',
    entryFileNames: '[name]-[hash].js', chunkFileNames: '[name]-[hash].js',
    ____: { vendor: ['marked'] },
  },
}
```

### Answer

`manualChunks`

### Why

`output.manualChunks` "allows the creation of custom shared common chunks";
in the object form "each property represents a chunk that contains the
listed modules and all their dependencies", named after the key
(rollupjs.org). The library now hashes on its own content, so an app change
leaves `vendor-[hash].js` untouched in the browser cache, and the editor
chunk shrinks to the code that actually changes; the docs warn that manual
chunks can change behaviour if a module has side effects that now run
before it is used.

### Verified-output

```
244 editor-6MABAqIo.js
377 main-B7zQ9Uom.js
46011 vendor-JXMAzh3u.js
-- editor-6MABAqIo.js
import { k } from './vendor-JXMAzh3u.js'
import { f as fmt, s as slug } from './main-B7zQ9Uom.js'
```

rollup v4.63.5, same sources as q01 with the option filled in; sizes in bytes, unminified.

## frontend-engineering-L3-04-bundle-splitting-q03

```yaml
id: frontend-engineering-L3-04-bundle-splitting-q03
format: mcq
difficulty: 3
tags: [route-splitting, initial-budget, lazy-loading]
source: https://web.dev/articles/reduce-javascript-payloads-with-code-splitting
last-verified: 2026-09-28
status: verified
```

### Stem

Your dashboard's first route downloads 1.9 MB of JavaScript, of which the
PDF export module is 600 kB and is used in 3% of sessions, and the rich text
editor is 400 kB and lives on one settings route. Pick the change.

Constraints: budget of 300 kB for the first route; dependencies change
rarely; INP p75 on the first route is 280 ms.

### Options

- A) Split by route with dynamic `import()`, and load the PDF module on the export click behind a Suspense fallback
- B) Put every dependency into a `vendor` manual chunk with a year-long cache lifetime so it is downloaded once per user
- C) Turn on minification and tree-shaking for the production build so unused exports of the libraries are dropped
- D) Serve the bundle with Brotli and `immutable` caching so repeat visits skip the 1.9 MB download entirely

### Answer

A

### Why

Code splitting "seeks to minimize startup time. When we ship less
JavaScript at startup, we can get applications to be interactive faster by
minimizing main thread work", and the technique is to "split your bundle
into multiple pieces and only send what's necessary at the very beginning"
(web.dev). "Splitting on the route or component level" is named as the
simpler approach; the export module is the textbook on-demand case, fetched
"only when it is needed".

### Tradeoffs

- A) fits — accept: a loading state on route changes and on the export click, and chunk requests that can fail after a deploy. The first route sheds the routes and modules it does not use.
- B) wins when vendor code is stable and app code churns — the split preserves the cache across releases, but both chunks still load at startup, so the first route stays at 1.9 MB.
- C) wins when the bundle carries unused exports of ESM libraries — here the modules are used, on other routes and on a click; tree-shaking removes unused code, not code used elsewhere.
- D) wins when repeat visitors dominate — first visits still download 1.9 MB, and web.dev's point is what runs at startup, which caching does not change.

## frontend-engineering-L3-04-bundle-splitting-q04

```yaml
id: frontend-engineering-L3-04-bundle-splitting-q04
format: what-breaks
difficulty: 4
tags: [chunk-404, deploy-retention, preload-error]
source: https://vite.dev/guide/build
last-verified: 2026-09-28
status: verified
```

### Stem

Since code splitting shipped, support gets reports that "Export does
nothing" in the hour after each deploy, always from tabs opened before it.
Pick the change.

Constraints: users keep tabs open for hours in the middle of long forms; the
host keeps only the current deployment's assets by default but can retain
previous ones; Vite 8 build.

### Scenario

A tab loaded before the deploy clicks Export; its entry requests
`pdf-B3k2.js`, a hash that no longer exists, the host answers 404 and the
dynamic import rejects.

### Options

- A) Keep the previous deployments' hashed assets on the host and serve `index.html` with `Cache-Control: no-cache`, so old tabs still resolve their chunks
- B) Listen for `vite:preloadError` and call `window.location.reload()` so the stale tab picks up the new deployment's entry and chunks
- C) Set `Cache-Control: max-age=31536000, immutable` on `index.html` too, so the browser keeps the entry that matches the old chunks
- D) Turn off code splitting for the app so a single bundle is always either fully loaded or not loaded at all, with no chunk requests later

### Answer

A

### Why

The Vite docs describe this failure: "the hosting service may delete the
assets from previous deployments", so "a user who visited your site before
the new deployment might encounter an import error" because the code
"tries to import the corresponding old chunk, which is deleted". Keeping
old assets makes the old tab's references valid; the docs add "make sure to
set `Cache-Control: no-cache` on the HTML file, otherwise the old assets
will be still referenced" after the next navigation.

### Tradeoffs

- A) fits — accept: storage for N previous deployments and a retention policy to prune them. An old tab's chunk names still resolve, and the next full navigation gets fresh HTML.
- B) wins when a reload costs the user nothing — the Vite docs give it as the handler's example; here the reload throws away the form the user is filling in.
- C) breaks at the next deploy — a cached `index.html` keeps referencing chunks a later deploy has deleted, the case the docs warn about.
- D) wins when the app fits in one bundle inside its budget — here it puts the whole 1.9 MB back into every first load.

## frontend-engineering-L3-04-bundle-splitting-q05

```yaml
id: frontend-engineering-L3-04-bundle-splitting-q05
format: debug-snippet
difficulty: 3
tags: [react-lazy, component-identity, remount]
source: https://react.dev/reference/react/lazy
last-verified: 2026-09-28
status: verified
```

### Stem

Since the preview was made lazy, every keystroke in the editor flashes
"Loading…" and resets the preview's scroll position. What is the defect?

### Code

```jsx
import { lazy, Suspense, useState } from 'react'

function Editor() {
  const Preview = lazy(() => import('./Preview.js'))
  const [markdown, setMarkdown] = useState('')
  const [show, setShow] = useState(false)
  return (
    <>
      <textarea value={markdown} onChange={(e) => setMarkdown(e.target.value)} />
      <label><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Preview</label>
      {show && <Suspense fallback={<p>Loading…</p>}><Preview markdown={markdown} /></Suspense>}
    </>
  )
}
```

### Options

- A) `import()` returns a new promise on each call, so the browser fetches `Preview.js` again on every render; cache the promise in a module-level map
- B) The Suspense boundary sits inside the conditional, so React remounts the boundary whenever the checkbox state changes
- C) `lazy()` runs on each render and returns a new component type, so React remounts the preview and suspends; declare it at module level
- D) `Preview` needs a stable `key` prop so React can keep its state and scroll position between renders of `Editor`

### Answer

C

### Why

The docs' troubleshooting entry "My lazy component's state gets reset
unexpectedly" says: "Do not declare lazy components inside other
components" because "this will cause all state to be reset on re-renders";
"always declare them at the top level of your module" (react.dev). Each
render creates a new lazy wrapper, a different component type, so React
treats it as a new element, unmounts the previous one and shows the fallback
while the new wrapper resolves.

### Why not

- A) The module is cached by the browser's module map after the first load, so a repeated `import()` resolves without a network request; the remount is what shows the fallback.
- B) The checkbox does not change on a keystroke; the boundary stays mounted while the component inside it is replaced.
- D) A key cannot help when the component type itself changes; React compares type first.

## frontend-engineering-L3-04-bundle-splitting-q06

```yaml
id: frontend-engineering-L3-04-bundle-splitting-q06
format: order-steps
difficulty: 3
tags: [dynamic-import, vite-preload, module-map]
source: https://vite.dev/guide/features
last-verified: 2026-09-28
status: verified
```

### Stem

In a Vite build, the Export button loads `pdf.js` with a dynamic `import()`;
`pdf.js` shares a dependency chunk with another async chunk. Order what
happens on the first and second click, first to last.

### Steps

- A) The click handler calls `import('./pdf.js')`, which Vite has wrapped in its preload helper at build time
- B) The helper fetches the `pdf` chunk and its shared dependency chunk in parallel, instead of discovering the dependency after `pdf` is parsed
- C) The browser evaluates the module and the promise fulfils with its namespace object
- D) The handler calls `exportPdf()` from that namespace object
- E) The second click gets the same namespace object from the module map, with no network request

### Answer

A, B, C, D, E

### Why

Without the optimisation "the browser will have to request and parse A
before it can figure out that it also needs the common chunk C", an extra
round trip; "Vite automatically rewrites code-split dynamic import calls
with a preload step so that when A is requested, C is fetched in parallel"
(vite.dev). A dynamic import "fulfills to a module namespace object"
containing the exports, and "each (normalized) module specifier corresponds
to a unique module namespace object", so the second call is served from the
cache (MDN).

### Verified-output

```
dist/index.html                      0.20 kB │ gzip:  0.15 kB
dist/assets/preview-CTymT9VQ.js      0.18 kB │ gzip:  0.16 kB
dist/assets/editor-DUpNMv2R.js       0.28 kB │ gzip:  0.22 kB
dist/assets/index-BxcpW9ud.js        4.39 kB │ gzip:  1.75 kB
dist/assets/marked.esm-DLstmhk6.js  56.52 kB │ gzip: 15.21 kB
-- index-BxcpW9ud.js
43:var __vitePreload = function preload(baseModule, deps, importerUrl) {
107:	const { openEditor } = await __vitePreload(async () => {
108:		const { openEditor } = await import("./editor-DUpNMv2R.js");
```

vite 8.3.1, Node v22.22.3, `minify: false`; the entry's two dynamic imports (editor, preview) both depend on the shared `marked.esm` chunk and are wrapped in `__vitePreload`.

## frontend-engineering-L3-04-bundle-splitting-q07

```yaml
id: frontend-engineering-L3-04-bundle-splitting-q07
format: mcq
difficulty: 3
tags: [cache-control, immutable, cache-busting]
source: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control
last-verified: 2026-09-28
status: verified
also: [system-design-L2-03-cdn-static]
```

### Stem

Your build emits hashed chunk names and deploys land several times a day
behind a CDN; users must see a new deploy on their next navigation, and
returning users should not re-download unchanged chunks. Pick the headers.

Constraints: `index.html` is the only unhashed file; old chunks stay on the
host for a week.

### Options

- A) `Cache-Control: max-age=86400` on every file, HTML and assets alike, so a deploy becomes visible within a day
- B) `Cache-Control: no-store` on everything, so every navigation fetches the current files from the origin again
- C) `Cache-Control: max-age=31536000, immutable` on `index.html` with an `ETag`, and `no-cache` on the hashed assets
- D) `Cache-Control: max-age=31536000, immutable` on the hashed assets, and `no-cache` on `index.html`

### Answer

D

### Why

MDN's cache-busting recipe: content under `/assets/*` carrying a hash gets
`max-age=31536000, immutable`, because "when you update the library or
edit the picture, new content should have a new URL, and caches aren't
reused"; then "use a `no-cache` to make sure that the HTML response itself
is not cached", so the client revalidates it and "will correctly receive a
new version of the HTML response and static assets". `immutable` tells the
browser not to revalidate the asset while fresh.

### Tradeoffs

- A) wins when deploys are rare and a day of staleness is acceptable — here they land several times a day, and a cached `index.html` references chunks a later deploy has removed.
- B) wins when the files change on every request (a personalised script) — hashed files never change under their URL, so this re-downloads what the browser could keep for a year.
- C) breaks at the inversion — the HTML is the one file that must be revalidated, and `no-cache` on the hashed assets costs a round trip per chunk on every visit.
- D) fits — accept: one revalidation request for the HTML per navigation, plus old assets kept available for tabs that still reference them. Hashed URLs never change content, which is what `immutable` promises.

## frontend-engineering-L3-04-bundle-splitting-q08

```yaml
id: frontend-engineering-L3-04-bundle-splitting-q08
format: what-breaks
difficulty: 4
tags: [modulepreload, module-waterfall, unbundled-esm]
source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel/modulepreload
last-verified: 2026-09-28
status: verified
```

### Stem

Your internal tool ships as unbundled ES modules: `app.js` imports 6
modules, two of which import 3 more, and the waterfall shows each level
waiting for the previous one to parse; a single
`<link rel="modulepreload" href="/app.js">` changed nothing in Firefox. Pick
the change.

Constraints: no bundler this quarter; Safari and Firefox are in the browser
matrix; the module graph changes about once a month.

### Scenario

`app.js` arrives, is parsed, then its 6 imports are requested; when they are
parsed, their 3 imports are requested: three sequential round trips before
the app can run.

### Options

- A) Add a `modulepreload` link for every module in the graph, `app.js` and its 9 dependencies, so they download in parallel
- B) Keep the single link for `app.js`; the browser fetches a preloaded module's dependencies on its own
- C) Replace it with `<link rel="preload" as="script">` for each module so the files are cached before the parser reaches them
- D) Adopt Vite for the tool so the build emits the `modulepreload` directives and flattens the graph into a few chunks

### Answer

A

### Why

`modulepreload` lets pages "fetch modules in parallel, instead of
sequentially as each module is processed and its dependencies are
discovered"; a browser "may additionally also choose to automatically fetch
any dependencies", but "this is a browser-specific optimization — the only
approach to ensure that all browsers will try to preload a module's
dependencies is to individually specify them" (MDN). The list is the price
of skipping the bundler.

### Tradeoffs

- A) fits — accept: a hand-maintained list of links that must change with every import added or removed, about monthly here. Every browser in the matrix downloads the 10 modules in parallel.
- B) breaks at browsers that do not fetch dependencies on their own — MDN calls that a browser-specific optimisation, which is the waterfall seen in Firefox.
- C) wins when the files are classic scripts — for modules, `preload` "just downloads the file and stores it in the cache", while `modulepreload` also parses, compiles and fills the module map, and its fetch mode is always CORS, so a preloaded copy may not match the later module request.
- D) wins when a build step is on the table — Vite "automatically generates `<link rel="modulepreload">` directives for entry chunks and their direct imports"; here there is no bundler this quarter.

## frontend-engineering-L3-04-bundle-splitting-q09

```yaml
id: frontend-engineering-L3-04-bundle-splitting-q09
format: debug-snippet
difficulty: 3
tags: [commonjs, tree-shaking, lodash]
source: https://web.dev/articles/commonjs-larger-bundles
last-verified: 2026-09-28
status: verified
```

### Stem

A one-line autosave helper adds 99 kB (compressed) to the settings chunk; a
teammate's branch with the same helper adds 4 kB. The two sources and the
build sizes are below. What is the defect?

### Code

```js
// your branch: src/save.js
import _ from 'lodash'
export const run = _.debounce(() => console.log('saved'), 300)

// teammate's branch: src/save.js
import { debounce } from 'lodash-es'
export const run = debounce(() => console.log('saved'), 300)
```

```
dist-cjs/cjs.js   578799 bytes   gzip  99184
dist-esm/esm.js    13282 bytes   gzip   4022
```

### Options

- A) Source maps are being emitted inline into the chunk on your branch, which the teammate's build configuration disables
- B) `lodash` is CommonJS, which the bundler cannot tree-shake, so all of it lands in the chunk; import `debounce` from `lodash-es`
- C) The default import binds the library twice, once as the default export and once as the module namespace object
- D) The `debounce` timer keeps a closure over the whole module object, which blocks dead-code elimination of the rest

### Answer

B

### Why

"CommonJS modules are harder to optimize in the general case because they
are much more dynamic than ES modules", and with a CommonJS dependency
"your build toolchain will not be able to optimize it properly"; with the
ESM import "there's no trace from lodash" beyond what is used (web.dev). In
the run below the CommonJS build carried 578,799 bytes for one function,
the ESM build 13,282.

### Why not

- A) No source map was requested; the bytes are library code, as the unminified output shows.
- C) One default import is one binding; the size comes from what the bundler could not drop, not from how it is bound.
- D) Tree-shaking is static analysis of imports and exports; a runtime closure does not enter into it.

### Verified-output

```
dist-esm/esm.js   13282 bytes   gzip  4022
dist-cjs/cjs.js  578799 bytes   gzip 99184
```

rollup v4.63.5 with @rollup/plugin-node-resolve 16.0.3 and @rollup/plugin-commonjs 29.0.3 (CJS build only), lodash 4.18.1, lodash-es 4.18.1, Node v22.22.3; unminified ES output, gzip sizes from `gzip -c | wc -c`.

## frontend-engineering-L3-04-bundle-splitting-q10

```yaml
id: frontend-engineering-L3-04-bundle-splitting-q10
format: mcq
difficulty: 3
tags: [prefetch, lazy-loading, interaction-budget]
source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel/prefetch
last-verified: 2026-09-28
status: verified
```

### Stem

The Usage tab of your settings page renders charts from a 1.2 MB library
(320 kB compressed) and is opened in 30% of visits. Pick how the library is
loaded.

Constraints: the tab must render within 200 ms of the click at the 4G p75
of about 9 Mbps; the first route's budget is 300 kB compressed; the settings
route itself is 140 kB.

### Options

- A) `lazy(() => import('./UsageChart'))` rendered when the tab opens, with a Suspense skeleton shown while the chunk downloads
- B) The same lazy import, plus a `<link rel="prefetch">` or an idle-time `import()` for the chart chunk once the route has loaded
- C) Import the chart library statically in the settings route so the tab has nothing left to download when it opens
- D) Render the usage data as a plain table on the tab and offer the chart on a separate page that loads the library on demand

### Answer

B

### Why

`prefetch` is "a hint to browsers that the user is likely to need the target
resource for future navigations" and is meant "for subresources used by
same-site pages" (MDN); fetched after the route is up, the chunk sits in the
cache before the click. A cold download of 320 kB at 9 Mbps takes about
285 ms, past the 200 ms limit, while a static import breaks the first
route's 300 kB budget.

### Tradeoffs

- A) wins when the click-to-render budget allows a download — here 320 kB at 9 Mbps is about 285 ms, past the 200 ms limit.
- B) fits — accept: 320 kB fetched for the 70% of visits that never open the tab, at low priority after the route is interactive. The click finds the chunk in the cache and renders within budget.
- C) breaks at the initial budget — 140 kB plus 320 kB is 460 kB compressed on the settings route, over the 300 kB limit for every visitor.
- D) wins when the product accepts a table in place of the chart — here the chart is the tab.

## frontend-engineering-L3-04-bundle-splitting-q11

```yaml
id: frontend-engineering-L3-04-bundle-splitting-q11
format: predict-output
difficulty: 3
tags: [vite-build, modulepreload, async-chunks]
source: https://vite.dev/guide/features
last-verified: 2026-09-28
status: verified
```

### Stem

A reviewer expects `dist/index.html` to list every chunk after a Vite build
so the browser can start them all early. Given this app, what does the built
`index.html` contain and how do the async chunks load?

### Code

```html
<!-- index.html -->
<!doctype html>
<html><body><p id="out"></p><button id="edit">Edit</button><button id="preview">Preview</button>
<script type="module" src="/src/main.js"></script></body></html>
```

```js
// src/main.js
import { fmt } from './utils.js'
document.getElementById('out').textContent = fmt('ready')
document.getElementById('edit').addEventListener('click', async () => {
  const { openEditor } = await import('./editor.js')      // editor.js imports marked and utils
  openEditor()
})
document.getElementById('preview').addEventListener('click', async () => {
  const { preview } = await import('./preview.js')        // preview.js imports marked
  preview('# hello')
})
```

### Options

- A) `index.html` links the entry plus `modulepreload` links for `editor`, `preview` and `marked`, so all four chunks load with the page itself
- B) `index.html` links the entry only; each dynamic import fetches `editor` or `preview`, which then discovers `marked` on a second round trip
- C) `index.html` links the entry only; each dynamic import is wrapped so that its chunk and the shared `marked` chunk are fetched in parallel on the click
- D) `index.html` links the entry and `marked` as a static import, because a module used by two async chunks is hoisted into the entry

### Answer

C

### Why

Vite "automatically generates `<link rel="modulepreload">` directives for
entry chunks and their direct imports" — this entry has no static chunk
imports, so the built HTML carries only the module script. The async chunks
are not preloaded at page load; instead Vite "rewrites code-split dynamic
import calls with a preload step so that when A is requested, C is fetched
in parallel" (vite.dev), which is the `__vitePreload` wrapper in the output.

### Why not

- A) Preload directives cover the entry and its direct static imports, not on-demand chunks.
- B) The second round trip is exactly what the preload helper removes.
- D) `marked` is used only by the two async chunks, so it becomes a shared async chunk, not part of the entry.

### Verified-output

```
dist/index.html                      0.20 kB │ gzip:  0.15 kB
dist/assets/preview-CTymT9VQ.js      0.18 kB │ gzip:  0.16 kB
dist/assets/editor-DUpNMv2R.js       0.28 kB │ gzip:  0.22 kB
dist/assets/index-BxcpW9ud.js        4.39 kB │ gzip:  1.75 kB
dist/assets/marked.esm-DLstmhk6.js  56.52 kB │ gzip: 15.21 kB
-- index.html
<!doctype html>
<html><script type="module" crossorigin src="/assets/index-BxcpW9ud.js"></script>

<body><p id="out"></p><button id="edit">Edit</button><button id="preview">Preview</button></body></html>
-- imports
dist/assets/editor-DUpNMv2R.js:
import { n as slug, t as fmt } from "./index-BxcpW9ud.js"
import { t as k } from "./marked.esm-DLstmhk6.js"
dist/assets/index-BxcpW9ud.js:
import("./editor-DUpNMv2R.js")
import("./preview-CTymT9VQ.js")
dist/assets/preview-CTymT9VQ.js:
import { t as k } from "./marked.esm-DLstmhk6.js"
```

vite 8.3.1, marked 18.0.14, Node v22.22.3, `minify: false`; the two `import(...)` calls in the entry sit inside `__vitePreload(...)` wrappers (q06).

## frontend-engineering-L3-04-bundle-splitting-q12

```yaml
id: frontend-engineering-L3-04-bundle-splitting-q12
format: mcq
difficulty: 3
tags: [next-dynamic, ssr-false, browser-only-modules]
source: https://nextjs.org/docs/app/guides/lazy-loading
last-verified: 2026-09-28
status: verified
```

### Stem

Your Next.js store page embeds a map from a library that reads `window`
when its module is evaluated, and the server build now fails on that page.
Pick how the map is loaded.

Constraints: Next.js 16 App Router; the page is a Server Component; the map
sits below the fold.

### Options

- A) Import the map statically in the page and guard its render with a `typeof window !== 'undefined'` check
- B) Wrap it with `React.lazy(() => import('./Map'))` and a Suspense boundary directly in the Server Component page
- C) Call `dynamic(() => import('./Map'), { ssr: false })` in the Server Component page file itself
- D) Call `dynamic(() => import('./Map'), { ssr: false })` inside a Client Component that the page renders

### Answer

D

### Why

`next/dynamic` "is a composite of `React.lazy()` and `Suspense`", and its
`ssr: false` option "will only work for Client Components"; the docs state
"`ssr: false` is not allowed with `next/dynamic` in Server Components.
Please move it into a Client Component" (nextjs.org). Inside a Client
Component the map module is never evaluated on the server, and its chunk
is fetched by the browser when the component renders.

### Tradeoffs

- A) wins when the library is safe to import and only unsafe to render — here it touches `window` during module evaluation, before any render-time guard runs on the server.
- B) wins when the module can be evaluated on the server — `lazy` still server-renders the component, so here the import throws on the server.
- C) breaks at the build — the option is rejected in a Server Component with the error quoted above.
- D) fits — accept: the map's markup is absent from the HTML and appears after hydration, with a loading placeholder in its place. The module never runs on the server.
