---
lesson: frontend-engineering-BR-03-frontend-release-what-breaks
title: "Frontend releases: what breaks"
skill: frontend-engineering
track: delivery
level: BR
status: verified
version-pin: "esbuild 0.28.2, Node v22.22.3, Chromium 153.0.8010.12 via Playwright 1.63.0 (code items); Next.js docs read 2026-09-28; concepts unpinned"
question-count: 10
updated: 2026-09-28
---

## frontend-engineering-BR-03-frontend-release-what-breaks-q01

```yaml
id: frontend-engineering-BR-03-frontend-release-what-breaks-q01
format: what-breaks
difficulty: 4
tags: [hashed-assets, stale-chunk, deploys]
source: https://web.dev/articles/http-cache
last-verified: 2026-09-28
status: verified
also: [system-design-L2-03-cdn-static]
```

### Stem

Your SPA ships hashed chunks, and each deploy replaces the asset directory;
after every deploy the tracker fills with "Failed to fetch dynamically
imported module" from tabs opened before it. Pick the change.

Constraints: 3 deploys a day; sessions last up to two days with unsaved
form state; the app has no offline requirement; 2 devs.

### Scenario

A tab loaded before the deploy opens a lazy route, requests the chunk named
in its own HTML, and the bucket no longer has it (reproduced below).

### Options

- A) Keep the hashed assets of the previous releases in the bucket next to the new ones, retiring them after a week
- B) Serve `index.html` with `Cache-Control: no-cache` so every navigation fetches the current HTML and its asset names
- C) Catch the failed dynamic import in a route loader and reload the page to pick up the new HTML
- D) Precache every chunk with a service worker at first load so later imports never hit the network

### Answer

A

### Why

A fingerprinted URL is a promise that "contents are never meant to change"
(web.dev, HTTP cache), and an open tab holds references to the URLs of its
own release for as long as it lives. Deleting them turns each lazy route into
a 404 for every tab that predates the deploy; keeping them makes old and new
releases coexist until the last old tab is gone. Probe: retention is sized
by session length times deploy rate, here 2 days times 3 deploys a day, so
at least 6 releases, with the week as margin.

### Tradeoffs

- A) fits — accept: storage for several releases and a retirement job; the old tab keeps running old code until it navigates.
- B) wins when the failures come from cached HTML on new sessions — here the HTML is current and the tab is simply old, and the tab does not re-request HTML when it opens a route.
- C) wins when in-progress state is disposable — here a reload loses two days of unsaved form state.
- D) wins when the app is offline-first — here every visitor would download every chunk up front, and a precache is itself a version to keep in step.

### Verified-output

```
v1 files: index.html main-IERRGEHC.js settings-R4MZ6MJV.js
v2 files: index.html main-OD4VSVSV.js settings-FWPTNMDM.js
old tab clicks "open" after deploy -> TypeError: Failed to fetch dynamically imported module: http://localhost:8771/assets/settings-R4MZ6MJV.js
GET / -> 200
GET /assets/main-IERRGEHC.js -> 200
GET /assets/settings-R4MZ6MJV.js -> 404
```

esbuild 0.28.2 with `splitting` and `[name]-[hash]` names, a Node v22.22.3
server whose asset directory is swapped after the page loads, Chromium
153.0.8010.12 via Playwright 1.63.0.

### Probe

How many releases do you retain, and what decides the number?

## frontend-engineering-BR-03-frontend-release-what-breaks-q02

```yaml
id: frontend-engineering-BR-03-frontend-release-what-breaks-q02
format: order-steps
difficulty: 4
tags: [deploy-order, cdn-purge, asset-retention]
source: https://web.dev/articles/http-cache
last-verified: 2026-09-28
status: verified
```

### Stem

You are writing the deploy job for a static SPA behind a CDN: hashed assets
under `/assets/`, an unversioned `index.html`, and a release tag in the SDK.
Order the steps so no visitor ever gets HTML that names a missing asset.

### Steps

- A) Upload the new hashed assets to the bucket, leaving the previous releases' assets in place
- B) Publish the new `index.html`
- C) Purge `index.html` at the CDN
- D) Watch the new release's crash-free session rate against the previous one
- E) Retire assets older than the retention window

### Answer

A, B, C, D, E

### Why

Versioned assets can be cached for a year because their URLs change with
their contents, while the HTML is the one unversioned URL that must
revalidate (web.dev). The assets must exist before any HTML names them, the
CDN must stop serving the old HTML before the new one counts as live, and
retirement comes last because tabs on the old HTML still reference the old
assets (q01). The health check sits between publish and retire so a
rollback (q08) still finds the previous release's assets. Probe: a rollback
during step D is a republish of the previous `index.html` plus a purge, which
works because A never removed anything.

### Probe

The crash-free rate drops at step D. What is the rollback, and which earlier step makes it possible?

## frontend-engineering-BR-03-frontend-release-what-breaks-q03

```yaml
id: frontend-engineering-BR-03-frontend-release-what-breaks-q03
format: cloze-config
difficulty: 4
tags: [cache-control, immutable, hashed-assets]
source: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control
last-verified: 2026-09-28
status: verified
also: [system-design-L2-03-cdn-static]
```

### Stem

Your hashed assets carry a one-year `max-age`, yet the origin logs 800
conditional requests a second answered with 304 every time users reload.
Fill in the directive that tells caches a fresh copy needs no revalidation.

### Config

```
# /assets/*-[hash].js, /assets/*-[hash].css
Cache-Control: public, max-age=31536000, ____
```

### Answer

`immutable`

### Why

"When a user reloads the browser, the browser will send conditional requests
for validating to the origin server", and `immutable` "tells a cache that
the response is immutable while it's fresh and avoids those kinds of
unnecessary conditional requests" (MDN). It is only safe because the URL
carries the hash: a changed file gets a new URL. Probe: overwriting a hashed
file in place breaks that contract, and every cache that holds the old bytes
keeps them for the rest of the year with no revalidation to catch it.

### Probe

Someone hot-fixes a bug by overwriting `app-3f2c1a.js` in place. What happens to users?

## frontend-engineering-BR-03-frontend-release-what-breaks-q04

```yaml
id: frontend-engineering-BR-03-frontend-release-what-breaks-q04
format: debug-snippet
difficulty: 4
tags: [service-worker, update-lifecycle, skip-waiting]
source: https://web.dev/articles/service-worker-lifecycle
last-verified: 2026-09-28
status: verified
```

### Stem

Users of your PWA report the old version days after a deploy; the worker
below is fetched and logs "installing v42" on the next navigation, yet the
pages keep being served by v41 until every tab is closed. What is the
defect?

### Code

```js
// sw.js
const CACHE = 'app-v42'
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS))))
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))))
self.addEventListener('fetch', (e) => e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request))))
```

### Options

- A) The browser caches `sw.js` under its HTTP `Cache-Control` headers for 24 hours, so the new worker is found only a day late, on a later visit
- B) The installed v42 waits until v41 controls zero clients; call `self.skipWaiting()` in `install` and prompt open tabs to reload
- C) `register()` only checks for a new worker on the first visit; a timer calling `registration.update()` is needed
- D) `caches.match` finds v41's entries first because both caches are open, so v42's assets are never served

### Answer

B

### Why

"Once successfully installed, the updated worker will wait until the existing
worker is controlling zero clients", and "`self.skipWaiting()` prevents the
waiting, meaning the service worker activates as soon as it's finished
installing" (web.dev). The install log is real; the takeover is what is
missing. Probe: skipping the wait while old tabs are open makes v42 answer
fetches for pages built by v41, and its `activate` handler has just deleted
v41's cache, so an old page's next lazy chunk falls through to the network,
where it exists only if the old assets were kept (q01); the reload prompt is
what closes that window.

### Why not

- A) Browsers "default to ignoring caching headers when checking for updates of the registered service worker script", and the log shows the new worker did install.
- C) An update check is triggered by "a navigation to an in-scope page", which is what produced the install log.
- D) The names differ per version, and the old cache is deleted on activate; the problem is that activate has not happened.

### Probe

You add `skipWaiting()` and a tab from v41 is still open. What does that tab fetch through v42, and what did v42's activate handler just do?

## frontend-engineering-BR-03-frontend-release-what-breaks-q05

```yaml
id: frontend-engineering-BR-03-frontend-release-what-breaks-q05
format: what-breaks
difficulty: 5
tags: [version-skew, rolling-deploy, api-compatibility]
source: https://nextjs.org/docs/app/api-reference/config/next-config-js/deploymentId
last-verified: 2026-09-28
status: verified
```

### Stem

Release 4.3 adds a required `region` field to `POST /orders`; the API rolls
out over 15 minutes across 200 pods and the client deploys in seconds. Pick
the change that keeps releases defensible.

Constraints: tabs stay open for hours; a forced reload loses in-progress
orders; the client cannot pick which pod answers; 3 devs.

### Scenario

For 15 minutes new clients hit old pods (400: unknown field) and old clients
hit new pods (400: missing field); after that, hours-old tabs keep failing.

### Options

- A) Deploy the client and the API in one atomic step so both versions switch together
- B) Have the client retry a rejected request after 30 s until the rollout completes
- C) Send a deployment id with every request and hard-reload the page whenever the server's id differs from it
- D) Deploy the API first, accepting `region` as optional; require it only once no old client remains

### Answer

D

### Why

Two versions of the client and the API coexist for the length of the
rollout plus the life of the oldest tab, so the contract must be one both
sides accept: the server takes the new field as optional and defaults it,
and the client sends it; the requirement flips after the old client's traffic
is gone. Frameworks detect skew rather than prevent it: with a
`deploymentId`, "When the client detects a mismatch … it triggers a hard
navigation (full page reload)" (Next.js), which is the reload the constraint
forbids. Probe: the old field becomes required when requests without it
reach zero, measured by a client version header in the API logs, not by the
calendar.

### Tradeoffs

- A) wins when client and API are one artifact — here the API is 200 pods over 15 minutes, and even an atomic cutover leaves hours-old tabs on the old contract.
- B) breaks at the hours-old tab — it retries forever against pods that now require the field it does not send.
- C) wins when a reload is acceptable — here it loses in-progress orders, and the server side of the skew (old pods rejecting new clients) is untouched.
- D) fits — accept: two API versions live at once for as long as old clients exist, and a second deploy to make the field required.

### Probe

When do you make `region` required, and what tells you that day has come?

## frontend-engineering-BR-03-frontend-release-what-breaks-q06

```yaml
id: frontend-engineering-BR-03-frontend-release-what-breaks-q06
format: predict-output
difficulty: 4
tags: [stale-chunk, dynamic-import, deploys]
source: https://web.dev/articles/http-cache
last-verified: 2026-09-28
status: verified
```

### Stem

A reviewer says an open tab "will just fetch the new chunk, the browser
resolves imports at click time". The script builds v1, opens it, builds v2
into a fresh directory that the server now serves, and clicks the lazy
route in the old tab; what does it print?

### Code

```js
const build = async (version) => {
  fs.writeFileSync('deploy/src/settings.js', `export const render = () => 'settings ${version}'`)
  const dir = `deploy/dist-${version}`
  await esbuild.build({ entryPoints: ['deploy/src/main.js'], bundle: true, splitting: true, format: 'esm', outdir: dir, entryNames: '[name]-[hash]', chunkNames: '[name]-[hash]' })
  const entry = fs.readdirSync(dir).find((f) => f.startsWith('main-'))
  fs.writeFileSync(path.join(dir, 'index.html'), `<button id="open">open</button><output id="out"></output><script type="module" src="/assets/${entry}"></script>`)
  return dir
}
let live = await build('v1')                        // main.js: import('./settings.js') on click, error shown in #out
const srv = http.createServer((req, res) => { /* serves index.html and /assets/* from `live`, logs status */ }).listen(8771)
await page.goto('http://localhost:8771/')
live = await build('v2')                            // deploy: the served directory is swapped
await page.click('#open')
console.log(`old tab clicks "open" after deploy -> ${await page.evaluate(() => document.getElementById('out').textContent)}`)
```

### Options

- A) `settings v2` after `GET /assets/settings-FWPTNMDM.js -> 200`, because the dynamic import resolves against the live asset manifest
- B) `settings v1` with no chunk request, because the module graph of v1 was fetched with the entry
- C) `TypeError: Failed to fetch dynamically imported module: …/settings-R4MZ6MJV.js` after `GET /assets/settings-R4MZ6MJV.js -> 404`
- D) `settings v2` after a 404 on `settings-R4MZ6MJV.js` followed by a retry against `settings-FWPTNMDM.js`

### Answer

C

### Why

The dynamic import's specifier is baked into the v1 entry chunk at build
time: the hash is part of the URL, which is what makes fingerprinted assets
cacheable for a year (web.dev). The old tab therefore asks for the v1 chunk
by name, the swapped directory has only the v2 name, and the module loader
reports the failed fetch; nothing in the page knows a v2 exists. Probe: a
fresh tab the next day loads the current HTML, whose entry names the v2
chunk, so the same click resolves.

### Why not

- A) Assumes imports are resolved through a live manifest; the specifier is a fixed URL in the entry chunk.
- B) Assumes code splitting fetches every chunk with the entry; a dynamic import is fetched on first use.
- D) Assumes the loader retries with another name; it has no other name to try.

### Verified-output

```
v1 files: index.html main-IERRGEHC.js settings-R4MZ6MJV.js
v2 files: index.html main-OD4VSVSV.js settings-FWPTNMDM.js
old tab clicks "open" after deploy -> TypeError: Failed to fetch dynamically imported module: http://localhost:8771/assets/settings-R4MZ6MJV.js
GET / -> 200
GET /assets/main-IERRGEHC.js -> 200
GET /assets/settings-R4MZ6MJV.js -> 404
```

esbuild 0.28.2, Node v22.22.3, Chromium 153.0.8010.12 via Playwright 1.63.0.

### Probe

The same user opens a fresh tab the next morning and clicks the same route. What loads?

## frontend-engineering-BR-03-frontend-release-what-breaks-q07

```yaml
id: frontend-engineering-BR-03-frontend-release-what-breaks-q07
format: what-breaks
difficulty: 4
tags: [subresource-integrity, third-party-scripts, pinning]
source: https://developer.mozilla.org/en-US/docs/Web/Security/Subresource_Integrity
last-verified: 2026-09-28
status: verified
```

### Stem

Your checkout loads the payment vendor's script from their CDN at
`/sdk@latest` with an `integrity` hash, and the vendor's weekly patch took
checkout down for four hours. Pick the change.

Constraints: the vendor's license requires loading the script from their
CDN; patches ship weekly; checkout must not break on a vendor publish;
the script must stay integrity-checked.

### Scenario

The vendor publishes a patch; the CDN serves new bytes under the same URL;
the hash no longer matches and the browser refuses the script.

### Options

- A) Drop the `integrity` attribute on the vendor script and keep the URL
- B) Pin the exact version URL (`/sdk@4.2.1`) and keep the hash of that file
- C) Self-host the vendor file in your own asset pipeline with your own hash
- D) Keep `@latest` and regenerate the hash with a nightly job

### Answer

B

### Why

SRI compares the fetched bytes with the hash; "if the actual value matches
any of the specified values, then the browser will load the resource,
otherwise it will refuse to load the resource, and return a network error"
(MDN). A hash is a statement about one exact file, so the URL it guards must
point at one exact file. Probe: a vendor security patch is then a release of
yours: bump the pinned version and the hash together, behind the usual
canary.

### Tradeoffs

- A) wins when the script is served by your own pipeline and trust domain — here it is a third party's CDN, and the constraint keeps the check.
- B) fits — accept: patches reach you only when you bump the pin, so vendor fixes need a release of yours.
- C) wins when the license allows redistribution — here it requires the vendor's CDN.
- D) breaks at the window between the vendor's publish and the job — checkout is down until the job runs, and a compromised publish is hashed and blessed by it.

### Probe

The vendor ships a security patch on a Tuesday. What is your path to running it?

## frontend-engineering-BR-03-frontend-release-what-breaks-q08

```yaml
id: frontend-engineering-BR-03-frontend-release-what-breaks-q08
format: mcq
difficulty: 4
tags: [rollback, canary, release-health]
source: https://docs.sentry.io/product/releases/health/
last-verified: 2026-09-28
status: verified
```

### Stem

Release 4.2 is at a 5% canary and its crash-free session rate reads 97.0%
against 99.8% for 4.1; the regression comes from a dependency bump that no
flag guards. Pick the rollback.

Constraints: 100,000 daily users; the CI pipeline takes 12 minutes; the
previous five releases' assets are retained; the API is unchanged.

### Options

- A) Turn the newest feature off with its flag and keep the 5% canary running while you investigate the crash
- B) Revert the dependency bump and run the pipeline to build and deploy 4.1 again
- C) Raise the canary to 10% for another hour to confirm the signal before acting on it
- D) Republish 4.1's `index.html`, which names the retained 4.1 assets, and purge the CDN

### Answer

D

### Why

Crash-free sessions is "the percentage of sessions in the specified time
range not ended by a crash" (Sentry), and 97.0% against 99.8% on the same
window is the release, not the traffic. The fastest correct rollback is the
one that needs no build: the previous release still exists as assets, and the
HTML is the only pointer to change, so the fix is a publish and a purge. Probe:
this works only because the API did not change; had it, the old client would
have to remain a valid caller of the new API (the expand step of q05).

### Tradeoffs

- A) wins when the regression sits behind a flag — here it is a dependency bump in every route.
- B) wins when the previous assets are gone — here they are retained, and 12 minutes is 12 more minutes of 5,000 users at a 3% crash rate.
- C) breaks at the users it takes to confirm — a 97% rate on 5,000 users is already the signal, and doubling the canary doubles the crashed sessions.
- D) fits — accept: the rollback is only as good as the retention window, and the release marker in the SDK must move back with it.

### Probe

The same regression, but 4.2 also shipped an API change. What must hold for this rollback to work?

## frontend-engineering-BR-03-frontend-release-what-breaks-q09

```yaml
id: frontend-engineering-BR-03-frontend-release-what-breaks-q09
format: what-breaks
difficulty: 4
tags: [persisted-state, rollback, schema-versioning]
source: https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage
last-verified: 2026-09-28
status: verified
```

### Stem

Release 4.2 changed the shape of the UI state persisted in `localStorage`
(column widths, draft filters) and was rolled back the same evening; 4.1 now
crashes on boot for every user who ran 4.2. Pick the change.

Constraints: rollbacks happen; persisted state must never block boot; column
widths are disposable; drafts must carry across every forward upgrade, and only
a rollback may drop them.

### Scenario

4.2 wrote `{ columns: [...], drafts: {...} }` in its new shape; 4.1 reads it
and throws on the first render.

### Options

- A) Persist `{ version, state }` and have every build ignore a version it does not know, starting from defaults
- B) Clear `localStorage` from the app's boot script on each new release so every release starts clean
- C) Ship forward migrations in each release that rewrite every older stored shape into the current one when the app boots
- D) Key the storage by release (`state:4.2`) so each build reads and writes only its own entry

### Answer

A

### Why

`localStorage` "has no expiration time" and is shared by everything on the
origin (MDN), so whatever the newest build wrote is what the next build,
older or newer, reads. A version tag lets an older build recognize a payload
it never wrote and refuse it instead of parsing it, which is the only rule
that holds in both directions. Probe: drafts survive a rollback only if they
are stored under their own stable key and shape, separate from the
preferences whose schema is allowed to move.

### Tradeoffs

- A) fits — accept: a rolled-back build drops the 4.2 state, so anything written under the new version is lost for those users.
- B) wins when persisted state is disposable — here drafts should survive, and a boot-time clear is a deploy side effect every user pays.
- C) breaks at the rollback — 4.1 has no migration from 4.2's shape, because it was written before that shape existed.
- D) wins when losing state at every release is acceptable — here drafts should carry across releases, and the entries accumulate per version.

### Probe

Drafts must survive a rollback. Where do they live so that a schema change to the preferences cannot take them down?

## frontend-engineering-BR-03-frontend-release-what-breaks-q10

```yaml
id: frontend-engineering-BR-03-frontend-release-what-breaks-q10
format: mcq
difficulty: 4
tags: [html-caching, no-cache, deploy-visibility]
source: https://web.dev/articles/http-cache
last-verified: 2026-09-28
status: verified
```

### Stem

Your SPA's `index.html` is identical for every user and names hashed
assets; you are choosing its `Cache-Control` so a deploy is visible on the
next navigation without a full download when nothing changed. Pick the
header.

Constraints: assets carry `max-age=31536000, immutable`; 800 navigations a
second; the previous releases' assets are retained.

### Options

- A) `Cache-Control: no-store`, so no browser or CDN cache anywhere keeps a copy of the page
- B) `Cache-Control: max-age=300, stale-while-revalidate=600`, so most navigations are answered without the origin
- C) `Cache-Control: no-cache` with an `ETag`, so every navigation revalidates and unchanged HTML returns 304
- D) `Cache-Control: max-age=31536000`, the same one-year policy the hashed assets carry

### Answer

C

### Why

HTML is the unversioned URL, and for it web.dev's guidance is `no-cache`:
"the browser that it must revalidate with the server every time before using
a cached version of the URL". A revalidation is a conditional request; when
the tag matches the server answers 304 without a body, so an unchanged page
costs a round trip, and a deploy is seen on the very next navigation. Probe:
`no-cache` "does not guarantee revalidation for history navigations", so a
back-button restore may show the pre-deploy HTML, which is one more reason
the old assets stay available (q01).

### Tradeoffs

- A) wins when the HTML is personalized or sensitive — here it is identical for all, and `no-store` forbids the 304 path, so every navigation downloads the page.
- B) wins when up to 15 minutes of deploy lag is acceptable — the retained assets make a stale HTML safe, but a fix is invisible for that window.
- C) fits — accept: a round trip per navigation, 800 a second, each answered with a bodiless 304 when nothing changed.
- D) breaks at the first deploy — a browser that cached the HTML keeps it for a year and never learns the new entry chunk exists.

### Probe

A user presses Back right after a deploy. Which HTML do they see, and why is that survivable?
