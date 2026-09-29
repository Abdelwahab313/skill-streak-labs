# Research: Static Site

**Date**: 2026-09-29 | **Spec**: [spec.md](./spec.md)

Every finding below names its source and date. Findings marked *assumed* are
carried into `plan.md` Claims and checked by the task named there.

## 1. What the app stores require from a website

Question: which public URLs must exist before the app can be listed, and
what must they contain?

| Store | Requirement | Source (2026-09-29) |
| --- | --- | --- |
| Apple | A Privacy Policy URL for every app in App Store Connect; the policy must detail collection, use and sharing, and any third party must give equivalent protection. The link must also be inside the app. | `npx ctx7@latest docs /websites/developer_apple_app-store_review` (5.1.1); `npx ctx7@latest docs /websites/developer_apple_help_app-store-connect` (App privacy) |
| Apple | A Support URL with clear contact information: a legal address, email or telephone number. | same App Store Connect source (Platform version information) |
| Apple | In-app account deletion when the app offers account creation (already met by 003 FR-006). | App Store Review source (5.1.1(v)) |
| Google Play | If the app enables account creation: an in-app deletion path **and** "a web link resource where users can request app account deletion", entered in the Data safety form. The page must load without error, be about deletion, and let the user request it. | support.google.com/googleplay/android-developer/answer/13327111, fetched 2026-09-29 |
| Google Play | A privacy policy link on the store listing and within the app for apps that access sensitive data or permissions; it must be on an active URL and cover user privacy. | support.google.com/googleplay/android-developer/answer/9859455, fetched 2026-09-29 |

Consequences for 007:

- Three URLs are prerequisites for 009's store listings: `/privacy`,
  `/support` and `/delete-account`. The stage Claims row "App stores require
  privacy policy and support URLs" becomes: verified, and the account-deletion
  web link is added to it.
- Apple wants the privacy link *within the app*, so the Profile screen needs
  a link to `/privacy` (tasks.md T018). It is a one-line mobile change.
- The `/support` page must carry contact information that satisfies Apple's
  wording. An email address is enough by the letter of the source; whether a
  postal line is wanted is left to the legal review (T003).

The ctx7 lookups for Google Play (`/websites/developer_android_google_play`,
`/websites/developers_google_android-publisher`) returned nothing for these
policy questions, so the Play facts come from a direct fetch of the two Play
Console help pages.

## 2. Astro

Question: which version to pin, and what does the build need?

| Finding | Source (2026-09-29) |
| --- | --- |
| Latest release is **7.3.5**. | `npm view astro version` |
| Minimum Node is 22.12.0 (unchanged from v6, which dropped 18 and 20). The repo pins Node 22.22.3 (`.tool-versions`) and pnpm 10.23.0 is installed. | `npx ctx7@latest docs /withastro/docs` (install-and-setup); `node --version`; `pnpm --version` |
| `output: 'static'` prerenders every page; it is the default. | same (configuration-reference) |
| `astro check` runs diagnostics on `.astro` files, exits 1 on errors, is meant for CI, and needs `@astrojs/check` and `typescript` installed. | same (cli-reference; upgrade-to v3) |
| `<script>` tags are bundled and deduplicated and shipped as modules; Astro ships no framework JavaScript unless asked. | same (client-side-scripts) |
| `@astrojs/sitemap` generates a sitemap when `site` is set in the config. | same (integrations-guide/sitemap) |
| A `fonts` config exists with `fontProviders.google()`, `.fontsource()` and `.local()`, taking `weights`, `subsets`, `formats`, `fallbacks`. | same (guides/fonts) |

The ctx7 index of `/withastro/astro` lists 6.3.1 as its newest indexed
version; the registry says 7.3.5, so the registry wins and the docs are read
as "current stable".

**Fonts decision.** The `fontProviders.fontsource()` path downloads font
files at build time from Fontsource's servers, which is network beyond the
package registry (*assumed* from the docs' wording "Download only font files
for characters used on the page"). The `@fontsource/inter` and
`@fontsource/jetbrains-mono` npm packages ship the same woff2 files with
`unicode-range` CSS, install from the registry like any dependency, and need
no Astro feature flag. The plan uses the packages: `import
'@fontsource/inter/400.css'` and so on, three weights each. Trade: no
per-page subsetting; the latin woff2 files are what Lighthouse counts, and
T019 measures them against the 250 KB budget.

## 3. Hosting

Question: which static host, given a solo founder, a Free plan, a custom
domain, and a repo with no git remote and no CI (`git remote -v` empty; no
`.github/`, 2026-09-29).

| Option | For | Against |
| --- | --- | --- |
| **Cloudflare Pages** | Free plan: 500 builds/month, 1 concurrent build, 20,000 files per site, 25 MiB per file (`npx ctx7@latest docs /websites/developers_cloudflare_pages`, limits, 2026-09-29). Deploys by Git integration, direct upload or the C3 CLI (ctx7 library description). Custom root directory for monorepos. `_headers` file for response headers (indirect: the ctx7 listing shows an Astro integration whose only job is to write a Pages `_headers` file). Custom domains with HTTPS on the Free plan (*assumed*, standard for the product). | Cloudflare has been steering new static projects toward Workers static assets; Pages is still documented and served (*assumed* it stays so through the MVP). Git integration needs GitHub or GitLab, which this repo does not have today. |
| GitHub Pages | Free, custom domain, HTTPS. | Needs the repo on GitHub and a GitHub Actions workflow to build Astro; no custom response headers at all, so the CSP in FR-014 cannot be set. |
| Netlify | Free tier, custom domain, headers file, forms. | Free tier bandwidth and build minutes are metered and have changed several times (*assumed*, not checked); Netlify Forms would be a second place for emails, which the spec rules out. |

**Decision: Cloudflare Pages, direct upload** with `wrangler pages deploy
apps/site/dist` from the founder's Mac after the local checks pass. No git
host is needed, no build secrets leave the machine, and the checks in
FR-013 gate every deploy by hand exactly as `go test` gates the API today.
If the repo later gets a GitHub remote, Git integration can be added with
root directory `/`, build command `pnpm --filter site build`, output
`apps/site/dist` (root-directory override for monorepos: same Pages source).
The `wrangler pages deploy` command name and flags are *assumed*; T021
confirms them on the first deploy.

Hosting is not an ADR: a static `dist/` moves to any host in an afternoon,
and the only host-specific file is `public/_headers`.

## 4. Where beta sign-ups go

Question: a static site has no server; where does the email land?

| Option | Emails held by | Cost | Verdict |
| --- | --- | --- | --- |
| Form service (Formspree, Tally, Basin) | a new third party | a processor to add to the privacy policy; export by hand | rejected |
| Supabase direct insert (anon key + RLS) | Supabase (already a processor) | breaks ADR-0006 ("no PostgREST data path, no RLS-based authorization") | rejected |
| Cloudflare Pages Function + KV/D1 | Cloudflare (a new processor for personal data) | a second backend with its own storage and deploy | rejected |
| **One route on the Go API** | our Postgres on Supabase (already a processor), the API host (already planned) | one migration, one handler, one test file; `/beta` waits for the API host | **chosen** |

Precedents that make the API route the smallest change: 005 already added an
account-free route (`POST /v1/install/sync`,
`specs/1-mvp/005-instrumentation/contracts/api.md:7`) and already stores
invite emails server-side (`fake_door_invite`, same file line 28). The
`beta_signup` table has no `learner_id`, so 003's generic deletion check
(tables with a cascading `learner_id` FK, `003/data-model.md:137`) is
untouched.

Not an ADR: reversing it is `COPY beta_signup TO STDOUT` into whatever
replaces it. The plan records it under Decisions.

**Form transport.** A plain HTML `POST` with
`application/x-www-form-urlencoded` is a navigation, not a fetch, so it is
not subject to CORS and works with JavaScript off (*assumed* from the
standard; SC-003 checks it in a browser). The API answers `303` redirects
to the site. The API therefore needs `SITE_URL` in its config.

**Bot guard.** A honeypot field plus an in-memory per-address limiter (5 per
60 s). Both answer like success so a bot learns nothing. The address is read
from the first `X-Forwarded-For` value when present, else the socket
address; whether the API host sets that header is *assumed* until 003 T005
picks a host. Turnstile or a captcha would add a third-party script and is
out.

## 5. Analytics on the site

Options: PostHog web SDK on the EU host (consistent with ADR-0007), the
host's request counts, or nothing.

**Decision: nothing in the page.** Reasons: (a) the only number that matters
for the stage is sign-ups, which the database holds, with `source` for
channel attribution; (b) a page script would be the site's only third-party
request and would need a sentence in the privacy policy and, depending on
the review, a consent banner; (c) Cloudflare's dashboard shows request
counts per Pages project without any script (*assumed*; not load-bearing).
ADR-0007 covers the app, not the site, and is unaffected.

## 6. Lighthouse budget as a testable criterion

`@lhci/cli` can serve a static directory (`collect.staticDistDir`), run each
page several times, and assert `categories:<id>` minimum scores and
`resource-summary:<type>:size|count` maxima, with sizes in bytes
(`npx ctx7@latest docs /googlechrome/lighthouse-ci`, configuration.md,
2026-09-29). `lhci autorun` runs collect and assert together. Whether
`staticDistDir` discovers every HTML file on its own or needs `url` entries
is *assumed* (discovery); T019 lists the URLs explicitly if not.

The `errors-in-console` audit asserted as `error` makes "clean console" a
check, not a promise.

## 7. Colour contrast of the tokens

`--text-3` `#5C616B` on `--canvas` `#040506` gives about 3.2:1 (relative
luminance 0.117 vs 0.0016), under the 4.5:1 AA threshold that Lighthouse's
`color-contrast` audit enforces. `--text-2` `#8A8F98` gives about 6.2:1.
The mockup uses `--text-3` for small mono captions; the site uses `--text-2`
for those and keeps `--text-3` for borders and disabled glyphs only.

## 8. Data inventory sources

The privacy policy is written from the specs, not from memory:

- 003 spec FR-001 (sign-in methods), FR-004, FR-010 (synced records),
  FR-013 (timezone history), FR-015 (app version, platform, received
  times), FR-017 (install id), FR-006 (hard delete); ADR-0006 (Supabase
  holds identity).
- 005 spec FR-001 (install-only done records), FR-016–FR-018 (PostHog EU,
  two events, no IP, on by default), FR-021 (payer signals: taps, invite
  email, work email domain), FR-025–FR-027 (deletion in both sources); the
  005 Claims row that SDK default properties (device model, OS, app
  version) are not personal data is *assumed* there and is disclosed
  anyway.
- `stage.md:34-38` (fake doors, optional work email with only the domain
  stored) for 006, which has no spec yet.
- 004 (push token, reminder time) has no spec yet; the inventory carries a
  pending row to fill when 004's spec lands, before the policy is published.
- This spec FR-011 (beta sign-up).

## 9. Question for the landing card

`kubernetes-L2-01-debugging-pods-q02`, format `command-recall`, status
verified, answer `kubectl logs api --previous`
(`content/kubernetes/kubernetes-L2-01-debugging-pods.md:64-88`, 2026-09-29).
The mockup's card shows the same question with a `CrashLoopBackOff` prompt
and two options; the site renders it with the real stem and four options
(the answer, `kubectl describe pod api`, `kubectl logs api -f`,
`kubectl get events`), which is a fair rendition of a command-recall
question as a pick (001 renders command-recall as typed input; the site's
card is a demonstration, not the loop).
