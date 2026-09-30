# Implementation Plan: Beta Launch

**Branch**: `main` (no feature branches) | **Date**: 2026-09-29 | **Spec**: [spec.md](./spec.md)

**Status**: Draft (written 2026-09-29 under the owner's pre-authorisation;
`tasks.md` follows once the owner has read spec.md "Decisions needing an
ADR" and this plan's "Needs a user decision")

**Input**: Feature specification from `specs/1-mvp/009-beta-launch/spec.md`.

## Summary

009 adds no route, no table and no screen. Its product code is build
configuration: `apps/mobile/eas.json` with a `production` (store) and a
`preview` (internal APK) profile, four `app.json` fields the stores and EAS
need (`ios.bundleIdentifier`, `extra.eas.projectId`, `updates.url`,
`runtimeVersion`), `expo-updates` as one new dependency, and a Profile-screen
line that shows the version and update id. On the 007 site it adds one
page, `/beta/install`. The rest is operations with written procedures: the
EAS environments that hold the beta secrets, the TestFlight and Play tracks,
the invite text, the exclusion workflow, a calendar generator that turns the
recorded launch date into every deadline, and the readiness checklist walked
before the first invite. Most tasks are user-owned and have lead times; the
plan orders them so the longest (store accounts) starts now, 82 days before
the deadline.

## Technical Context

**Mobile**: Expo SDK `~57.0.25`, React Native 0.86.3
(`apps/mobile/package.json:9-19`). New dependency: `expo-updates`, installed
with `npx expo install expo-updates` so the version matches the SDK. Native
change: yes (`expo-updates` is a native module), so the AVD dev build is
rebuilt once and the first EAS build is the first build containing it.
`app.json` today (`apps/mobile/app.json:1-39`) has `name: mobile`, `slug:
mobile`, `version: 1.0.0`, `android.package: com.skillstreak.mobile`, no
`ios.bundleIdentifier`, no `owner`, no `extra.eas.projectId`, no `updates`,
no `runtimeVersion`.

**EAS**: EAS CLI (latest at build time; `eas.json` `cli.version` pinned to
the installed major). Free plan: 15 iOS and 15 Android builds per month,
low-priority queue (spec Claims). The plan needs at most 4 builds per
platform before launch (dev-build check, dry run, launch build, one spare)
and 1 per platform at L + 45, so the Free plan holds; the Starter plan
($19/month) is the fallback if the queue makes a same-day rebuild
impossible during a rejection loop.

**Stores**: App Store Connect (TestFlight internal group `dry-run`,
external group `beta` with a public link) and Google Play Console (internal
testing track, closed testing track `beta`). Account type is the owner's
decision: individual ([ADR-0016](../../../docs/adr/0016-individual-store-accounts.md)).

**Site**: Astro 7 as 007 (`apps/site/`); one new page using 007's
`Base.astro` layout and tokens.

**API**: no code change. Environment on the API host gains nothing new; 009
sets the values 003, 005 and 007 already read: `MIN_APP_VERSION=1.0.0`,
`SITE_URL`, `SUPABASE_*`, `POSTHOG_*`.

**Testing**: no new automated test beyond one jest case for the Profile
version line and 007's existing `check`/`links`/`lhci` over the new page.
Everything else is a recorded check: device installs (SC-004), store
console states (SC-006), `psql` and `api report` outputs (SC-001, SC-002,
SC-007), and the checklist walk (SC-008).

**Scale/Scope**: 1 new config file, 1 changed config file, 1 dependency, 1
one-line screen change with 1 test, 1 site page, 1 script
(`scripts/calendar.py`), 1 generated doc (`calendar.md`), 2 invite text
files, and about 20 user-owned tasks.

## Constitution Check

| Principle | Status |
| --- | --- |
| I. FSRS only in TS core | Pass. Nothing schedules; 009 touches no `core` code. |
| II. Thin Go API | Pass. No route, no table, no command. The API only receives its production environment. |
| III. Content is versioned data | Pass. Content publishes through 010; an OTA update may carry a new bundled `content.json` because that file is an asset, not native code, and FR-009 allows content changes. |
| IV. Minimal diffs | Pass. One dependency (`expo-updates`), justified by the owner's ADR decision 2; two build profiles, not one per environment; no CI, no fastlane, no custom build workflow; the calendar is one 40-line script, not a tool; invites are plain text sent by hand, no mail service. |
| V. Verified or assumed | Pass. spec.md Claims holds the store and EAS facts with URLs and dates; this plan's Claims table covers the design's own assumptions. |

## Design

### Build profiles (`apps/mobile/eas.json`, new)

```json
{
  "cli": { "version": ">= 16.0.0", "appVersionSource": "remote" },
  "build": {
    "preview": {
      "distribution": "internal",
      "channel": "preview",
      "environment": "preview",
      "android": { "buildType": "apk" }
    },
    "production": {
      "distribution": "store",
      "channel": "beta",
      "environment": "production",
      "autoIncrement": true
    }
  },
  "submit": {
    "production": {
      "ios": { "ascAppId": "<from T004>", "appleTeamId": "<from T001>" },
      "android": { "track": "internal", "releaseStatus": "completed" }
    }
  }
}
```

- `production` is the beta build. `distribution: store` produces an `.ipa`
  for TestFlight and an `.aab` for Play. `channel: beta` is the
  `expo-updates` channel every learner build listens on.
- `preview` is an Android APK for sideload smoke tests on the AVD or the
  founder's phone, pointing at the production API but the dev PostHog
  project, so a smoke test never creates a beta PostHog person. It has no
  iOS variant: an iOS internal-distribution build needs registered device
  UDIDs and this Mac cannot install it anyway; the iOS dry run runs on the
  `production` build through the TestFlight internal group.
- `appVersionSource: remote` with `autoIncrement` on `production` lets EAS
  own `ios.buildNumber` and `android.versionCode`; `expo.version` stays in
  `app.json` and is the only version the code and the server look at
  (spec FR-006).
- The `cli.version` floor is set to the major installed at T010; the exact
  value is written then.
- No `development` profile: the dev loop stays `expo run:android` on the AVD
  (memory `project_dev_machine_no_simulator.md`), which costs no EAS build.

### Environments and secrets

EAS environment variables, project scope, created with `eas env:create`
(user-owned, values never enter the repo):

| Variable | `preview` | `production` | Source |
| --- | --- | --- | --- |
| `EXPO_PUBLIC_API_URL` | production API origin | production API origin | 003 T005 / 007 T001 |
| `EXPO_PUBLIC_SUPABASE_URL` | production project | production project | 003 T001 (production project, not dev) |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | production | production | 003 T001 |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | production | production | 003 T002 |
| `EXPO_PUBLIC_POSTHOG_KEY` | **dev** project token | **beta** project token | 005 T002 |

All five are `EXPO_PUBLIC_`, so they are inlined into the JS bundle and are
not secret in the built app; they are kept out of the repo so that no
committed file names a production host or token, and so the beta PostHog
token is never in the founder's shell (005 T002). Visibility `plain` is
enough; `sensitive` hides them from logs at no cost, so T011 uses
`sensitive`. The founder's shell keeps the dev values for `expo
run:android` as today.

`eas.json` names the environment per profile (`environment` field), so
`eas build --profile production` pulls the `production` set. SC-005 checks
the pair after the fact by reading the inlined values from the artefact's JS
bundle (`grep -o 'https://[a-z.]*' <bundle>` for the API origin and the
first 8 characters of the PostHog key, which are not secret).

The server side (003 T005 host) gets, from the same accounts:
`MIN_APP_VERSION=1.0.0`, `SITE_URL`, `DATABASE_URL`, `SUPABASE_URL`,
`SUPABASE_SECRET_KEY`, `POSTHOG_HOST`, `POSTHOG_PROJECT_ID` (beta),
`POSTHOG_PERSONAL_API_KEY`. 009 lists them in the readiness gate; it does
not choose the host.

### `app.json` changes

```json
{
  "expo": {
    "name": "SkillStreak",
    "slug": "skillstreak",
    "owner": "<EAS account, T003>",
    "version": "1.0.0",
    "runtimeVersion": { "policy": "appVersion" },
    "updates": { "url": "https://u.expo.dev/<projectId>" },
    "extra": { "eas": { "projectId": "<projectId, T003>" } },
    "ios": { "bundleIdentifier": "com.skillstreak.mobile", "supportsTablet": true, "usesAppleSignIn": true },
    "android": { "package": "com.skillstreak.mobile", "...": "unchanged" }
  }
}
```

- `name` becomes the display name learners see on the home screen;
  `slug` becomes `skillstreak`. Both are cosmetic for the stores and EAS.
  Changing `slug` after `eas init` would orphan the project, so it changes
  in the same task as `eas init` (T010) and before.
- `ios.bundleIdentifier` equals the Android package for symmetry; Apple's
  App ID is registered by EAS credentials at the first iOS build.
- `runtimeVersion.policy: appVersion` ties OTA compatibility to
  `expo.version` (spec FR-006, FR-009): a `1.0.0` update never reaches a
  `1.1.0` build and vice versa.
- `updates.url` and `extra.eas.projectId` are written by `eas init` and
  `eas update:configure`; the plan lists them so the diff is reviewable.

`expo.version` and 003's `X-App-Version` (`sync.ts:31` reads
`app.expo.version`) stay the same field, so the kill switch keys off the
value in this file.

### Versioning rule

| Change | `expo.version` | Build | Store review | OTA |
| --- | --- | --- | --- | --- |
| JavaScript or content fix, no new feature | unchanged | none | none | `eas update --channel beta --message "<commit>"` |
| Native dependency, `app.json` plugin change, permission | minor bump (`1.1.0`) | `eas build --profile production` for both platforms, `eas build:submit` | Beta App Review if Apple deems it significant (guideline 2.2); Play internal none | not applicable |
| API contract change the old build cannot survive | minor bump, and `MIN_APP_VERSION` raised to it after the new build is on both tracks for 48 h | as above | as above | not applicable |

The L + 45 refresh is a build with a minor bump even without changes, so
the TestFlight 90-day clock restarts and the update id line shows a fresh
build.

### OTA policy (FR-009)

- Published only from a commit tagged `beta-update-<n>` on `main`, after
  `pnpm -r test` passes.
- `eas update --channel beta --message "<tag>: <one line>"`; the message and
  date go into `calendar.md`.
- Rollback: `eas update --channel beta --republish --group <previous group
  id>` (the exact flag is checked at T012 and written back here).
- Never for: a new screen, a new flow, a permission, a changed store
  disclosure, anything native.
- The dry run (SC-004) publishes one copy-only update to prove the path and
  the rollback before any learner is on the channel.

### Kill switch (003's 426 path)

Pulled by setting `MIN_APP_VERSION` on the API host above the refused
build's `expo.version`. Effects, all existing behaviour: sync stops on that
build and the notice appears (`App.tsx:288`); the loop keeps working;
install-only records and reviews stay queued and are sent once the learner
updates (005 FR-003; 003 FR-008). Record the date and reason in
`calendar.md`. Never pulled for a fix that an OTA update can carry.

### Distribution flow per client

**iOS (TestFlight)**

1. `eas build --profile production --platform ios` (cloud; EAS creates the
   distribution certificate, the App ID `com.skillstreak.mobile` and the
   provisioning profile on the first run, prompting for the Apple account).
2. `eas build:submit --platform ios --latest --groups dry-run
   --what-to-test "<from invites/what-to-test.txt>"` uploads to App Store
   Connect and adds the build to the internal group `dry-run` (3 App Store
   Connect users, Developer role).
3. In App Store Connect: test information (beta description, feedback email =
   support address, privacy policy URL = `<site>/privacy`, "sign-in is
   optional; no demo account needed"), then add the build to the external
   group `beta` with a public link and no tester cap. Adding it sends it to
   Beta App Review. Date recorded in `calendar.md`.
4. When the status is "Ready to Test", the public link goes into
   `/beta/install` and the invite (T020).

**Android (Google Play)**

1. `eas build --profile production --platform android` (EAS creates and
   stores the upload keystore on the first run).
2. First submission: `eas build:submit --platform android --latest` creates
   the app's first release on the internal testing track (spec Claims) once
   the Play app exists and the Google Service Account key is uploaded to EAS
   (T006). If the key is not ready, the first `.aab` is uploaded by hand in
   Play Console (T017 says which happened).
3. Play Console: complete the store listing and setup tasks the testing
   tracks require (app name, short and full description with no price and
   no learner count, icon, feature graphic, screenshots from the AVD,
   category, contact email = support address, privacy policy URL, Data
   safety form filled from 007 plan.md "Data inventory" with the
   `/delete-account` URL, content rating questionnaire, target audience
   "18 and over"). Internal testers list: the three dry-run Google accounts
   first, then each invited learner's Google account as invites go out.
4. Closed testing track `beta`: same `.aab`, "Anyone with the link" is not
   available for closed tests, so testers are an email list too (up to
   2,000 per list); submitted for review on L − 14; its opt-in link takes
   over at the 90th internal address (spec FR-002).

**Web (012, after launch)**: 012 deploys the web client at a URL it
decides; 009's only step is T021 adding the link to `/beta/install`.

### Exclusion workflow (005 `api exclude`)

| When | Who | Command |
| --- | --- | --- |
| L − 21, before the first dry-run install | founder's own emails (every one they might sign in with) | `go -C api run . exclude add <email> --note founder` |
| L − 21 | the three dry-run testers, by the email they will sign in with | `... --note dry-run` |
| the day a helper invite goes out | each favour joiner | `... --note favour` |
| L − 1 and L + 27 | everyone | `go -C api run . exclude list > /tmp/exclusions-<date>.txt`, pasted into `calendar.md` |

`api exclude` runs against the production `DATABASE_URL` from the founder's
machine; it needs no deploy. A helper who has not signed in by their first
session is asked once more by email; if they never sign in, spec FR-013
applies.

### Invite flow (FR-010, FR-011)

Files under `specs/1-mvp/009-beta-launch/invites/` (this folder, since they
are launch artefacts, not site content): `learner.txt`, `helper.txt`,
`reminder.txt`, `what-to-test.txt` (TestFlight's "what to test" field, 4
lines). Each is under 200 words, plain text, no HTML, no links other than
`/beta/install`, `/privacy`, `/delete-account` and the support address.

Daily during the window, the founder:

1. reads new sign-ups: `psql "$DATABASE_URL" -c "SELECT email, source,
   created_at FROM beta_signup WHERE created_at > now() - interval '1 day'
   ORDER BY created_at;"` (007 plan.md "Founder-run commands");
2. adds each Android address to the Play internal testers list (or the
   closed list from the 90th);
3. sends `learner.txt` from the support mailbox, one recipient per mail,
   pasting the `/beta/install` link;
4. after 3 days, sends `reminder.txt` to addresses that have not joined the
   Play test (visible in the console) or, on iOS, that were invited by
   TestFlight email rather than the public link. The public link gives no
   per-person signal; that loss is inside the assumed install rate.

Invites to helpers use `helper.txt` and are followed at once by the
exclusion command.

### Install page (`apps/site/src/pages/beta/install.astro`)

Uses 007's `Base.astro` with `noindex`, `Legal.astro`'s prose width, and
`SUPPORT_EMAIL` from `Footer.astro`. Content in order: one-line claim; two
sections "iPhone" and "Android", each with the store link as a button and
three numbered steps; a "Reinstalling or changing phone? Sign in first"
line; the disclosure line ("Analytics is on by default: two events, no
personal data — see the privacy policy") linking `/privacy`; "Not signed up
yet?" linking `/beta`; the support address. The two links are constants at
the top of the page, replaced at T020. No script. Added to
`apps/site/public/_headers` under its own path with `X-Robots-Tag: noindex`
like `/beta/done`. 007's `check-links.mjs` covers it unchanged once the `#pending` fragment has a matching id (the `<h1>` carries `id="pending"` until T022); `lighthouserc.json`'s `/beta/done/` assertion block (no SEO score, since `noindex` fails that category) also matches `/beta/install/`.

### Launch date query (FR-015)

```sql
-- earliest daily session done by a non-excluded learner, received at or after go-live
WITH excluded AS (
  SELECT lower(value) AS v FROM cohort_exclusion
), done AS (
  SELECT d.install_id, d.local_day, d.received_at, i.learner_id
  FROM install_day_done d JOIN install i ON i.id = d.install_id
  UNION ALL
  SELECT s.install_id, s.local_day, s.received_at, s.learner_id
  FROM daily_session s WHERE s.done_at IS NOT NULL
)
SELECT local_day, received_at FROM done
WHERE received_at >= :go_live
  AND install_id::text NOT IN (SELECT v FROM excluded)
  AND (learner_id IS NULL OR learner_id::text NOT IN (
        SELECT u.id::text FROM auth.users u WHERE lower(u.email) IN (SELECT v FROM excluded)))
ORDER BY local_day, received_at LIMIT 1;
```

`:go_live` is the timestamp of the first invite sent (from the mailbox).
The result's `local_day` is L. `api report --launch L` then shows the same
first candidate; if it does not, the two disagree and the founder resolves
it before writing L down.

### Funnel query (FR-020, SC-001)

```sql
SELECT date_trunc('week', created_at)::date AS week, coalesce(source, '-') AS source, count(*)
FROM beta_signup
WHERE created_at >= :window_start
GROUP BY 1, 2 ORDER BY 1, 2;
```

Install rate: Play internal testers "joined" count and TestFlight's tester
count, divided by invites sent that week (counted in the mailbox). Day-0
rate: `api report --launch L --as-of <today>` candidates, divided by
installs.

### Calendar generator (`scripts/calendar.py`, new)

A 40-line Python script (the repo already runs Python scripts under
`scripts/`): `python3 scripts/calendar.py 2026-12-20 > specs/1-mvp/009-beta-launch/calendar.md`.
It prints a Markdown table with one row per entry of spec FR-017, columns
`Date | Day | Entry | Owner | Evidence | Status`, using `datetime` only, and
a second table with the six weekly sign-up targets from spec.md "Funnel"
with their date ranges. `Status` and `Evidence` are filled by hand
afterwards; re-running the script with the same date regenerates the
skeleton, so the founder edits a copy only after L is final. It also prints
the two funnel-target rates to be replaced at L + 13. A `--slip` flag is not
needed: the slip date is just another argument.

Rows for L = 2026-12-20 (from the same arithmetic as spec Claims):

| Date | Day | Entry |
| --- | --- | --- |
| 2026-11-29 | L − 21 | production API and Supabase Pro live; exclusions added; dry-run builds uploaded |
| 2026-12-06 | L − 14 | external TestFlight submitted; Play closed track submitted; dry run done; W1 push |
| 2026-12-13 | L − 7 | readiness gate walk; invites drafted and signed off; waiting list ≥ 80; W2 push |
| 2026-12-17 | L − 3 | Beta App Review passed (SC-006), or the Android-first path is chosen |
| 2026-12-20 | L | go live: waiting list invited; launch query run; L recorded; reminders created |
| 2026-12-27, 2027-01-03, 2027-01-10 | L + 7, 14, 21 | weekly funnel review; W4–W6 targets |
| 2027-01-02 | L + 13 | measured rates replace the assumed ones (SC-003) |
| 2027-01-13 | L + 24 | last invite that can reach day 0 in time |
| 2027-01-15 | L + 26 | day-0 deadline |
| 2027-01-16 | L + 27 | cohort count recorded (SC-002); decision ADR draft started if under 50 |
| 2027-02-03 | L + 45 | fresh build on both tracks |
| 2027-02-14 | L + 56 | checkpoint; `api report --launch 2026-12-20` |
| 2027-02-21 | L + 63 | decision ADR due if missed |

### Readiness checklist (FR-019, walked at L − 7 and L − 1)

| # | Gate | Evidence |
| --- | --- | --- |
| 1 | 001 T037, 002 T025, 003 T043, 005 T029, 006 T024, 011 T043 final checks done; 004's final task done once 004 has tasks | each `tasks.md` shows the row ticked; no pending-user row touches a never-cut feature |
| 2 | 003 live checks T023, T031–T033 pass against the production Supabase project | 003 tasks.md ticked with dates |
| 3 | 005 T027 live checks pass against the beta PostHog project | 005 tasks.md T027 ticked |
| 4 | production API answers `GET /healthz` over HTTPS with the environment in "Environments and secrets" | `curl -sI https://<api>/healthz` → 200; `MIN_APP_VERSION` read back from the host's config |
| 5 | Supabase production project on Pro | billing page screenshot date in `calendar.md` |
| 6 | 007 T021 live; T003 closed (no draft line) | `curl` 200 on the five pages; `grep -c "Draft" dist/privacy/index.html` = 0 |
| 7 | store listings carry `/privacy`, `/support`, `/delete-account` (Data safety) | console screenshots |
| 8 | SC-004 dry run passed on both platforms, including the OTA and kill-switch checks | `calendar.md` entry with the three testers' initials and dates |
| 9 | exclusion list holds the founder and the dry-run testers | `api exclude list` output in `calendar.md` |
| 10 | channel chosen; W1 post or send scheduled with its `?src=` slug | spec.md Decisions updated; `calendar.md` |
| 11 | invite copy signed off | `invites/*.txt` committed with the owner's date in the file header |
| 12 | Beta App Review "Ready to Test" (or the Android-first decision recorded) | App Store Connect status; `calendar.md` |
| 13 | Play internal testing shows the build available | Play Console; `calendar.md` |
| 14 | `/beta/install` live with both links | `curl` 200; links resolve on a phone |

### Profile version line

`apps/mobile/src/screens/Profile.tsx` gains one meta line under the account
row: `v<expo.version> · <updateId first 8 or "embedded">`, read from
`expo-updates`'s `Updates.updateId` and `app.json` (the `sync.ts` import
pattern). This is the value 007's `/support` asks learners to quote. One
jest case with `expo-updates` mocked.

## Verification

| SC / FR | How | Kind |
| --- | --- | --- |
| SC-001, FR-020 | funnel query run weekly; numbers in `calendar.md` | founder, recorded |
| SC-002, FR-021 | `api report --launch L --as-of L+27`; candidate count in `calendar.md` | founder, recorded |
| SC-003 | rates computed at L + 13 and written into spec.md Funnel and `calendar.md` | founder, recorded |
| SC-004, FR-001–FR-006, FR-009, FR-012 | three testers, both platforms, production build from the store tracks; `psql` and PostHog rows within 60 s; `api report` excludes them; one OTA update seen; one 426 seen on a throwaway API with `MIN_APP_VERSION=9.9.9` | device, recorded |
| SC-005 | `eas build:list --profile production`; bundle grep of the artefact | command, recorded per build |
| SC-006, FR-007 | App Store Connect and Play Console statuses with dates | console, recorded |
| SC-007, FR-015–FR-017 | launch query, `api report`, `scripts/calendar.py L` diffed against `calendar.md` | command |
| SC-008, FR-019 | checklist table copied into `calendar.md` with evidence per row | walk |
| FR-008 | `calendar.md` L + 45 row with the build ids | recorded |
| FR-010, FR-011 | invite files reviewed against FR-010's list, one row per item in tasks.md Final check | walk |
| FR-013 | `calendar.md` "known contamination" section exists (possibly empty) | recorded |
| FR-014 | `pnpm --filter site check && build && links && lhci` pass with the page; `curl -sI <site>/beta/install` shows `x-robots-tag: noindex` | automated + command |
| FR-018 | reminder entries exist in the founder's calendar; noted in `calendar.md` | recorded |
| Profile line | `apps/mobile/test/app.test.tsx` case | jest |

## Ownership (sketch for tasks.md)

| Set | Files / systems | Owner |
| --- | --- | --- |
| **A. Store and EAS accounts** | Apple Developer Program, App Store Connect app, Google Play developer account and app, EAS account and project, Google Service Account key, EAS environments, `eas credentials` (APNs key, FCM credentials for 004) | user |
| **B. Build config** | `apps/mobile/eas.json`, `apps/mobile/app.json`, `apps/mobile/package.json`, `pnpm-lock.yaml`, `apps/mobile/src/screens/Profile.tsx`, `apps/mobile/test/app.test.tsx` | agent, after 011 T043 (011 owns `Profile.tsx` until then) |
| **C. Site page** | `apps/site/src/pages/beta/install.astro`, `apps/site/public/_headers` (one block) | agent, after 007 T014 (done) and coordinated with 007 T021 |
| **D. Launch docs** | `specs/1-mvp/009-beta-launch/{calendar.md,invites/*}`, `scripts/calendar.py`, spec.md Decisions | agent drafts, user signs off |
| **E. Operations** | builds, submissions, tracks, invites, exclusions, gate walk, launch record | user, with agent-run commands where no account is needed |

## Project Structure

```text
specs/1-mvp/009-beta-launch/
├── spec.md
├── plan.md
├── tasks.md                    # next, after this plan is approved
├── calendar.md                 # generated from L, then edited by hand
└── invites/
    ├── learner.txt
    ├── helper.txt
    ├── reminder.txt
    └── what-to-test.txt

apps/mobile/eas.json            # new
apps/mobile/app.json            # 6 fields
apps/mobile/package.json        # + expo-updates
apps/mobile/src/screens/Profile.tsx   # version line
apps/mobile/test/app.test.tsx   # one case
apps/site/src/pages/beta/install.astro  # new
apps/site/public/_headers       # one block
scripts/calendar.py             # new
```

## Conflicts found

1. **`app.json` `slug: mobile` and `name: mobile`** were placeholders from
   the scaffold; EAS names the project after the slug, so they change once,
   before `eas init` (T010). Nothing reads them (`grep -rn '"mobile"'
   apps/mobile/src` matches nothing; verified 2026-09-29).
2. **007 T022's stage.md line and 009's own stage edits** both touch
   `stage.md`. Order: 007 T022 lands first (it is a Claims row and one line
   under candidate 8); 009's two Claims rows follow in the same section. No
   overlap in lines.
3. **011 owns `Profile.tsx`** until its T043 closes; B waits for it.
4. **README.md and docs/idea.md** conflicts are listed in spec.md; nothing
   here changes them.
5. **Play's "Anyone with the link" for closed tests.** The spec's Android
   overflow uses an email list on the closed track, not a public link; that
   is what Play offers for closed testing. Open testing (public) is not used
   because it lists the app publicly on Play, which the stage does not
   want before the checkpoint.

## Needs a user decision (before tasks.md is approved)

- **Store account type** and **OTA on/off**: spec.md "Decisions needing an
  ADR" 1 and 2. The plan assumes individual and OTA on.
- **Recruitment channel** and **paid cap**: spec.md "Channel options".
- **Three dry-run testers**: names and the email they will sign in with;
  they become App Store Connect users (Developer role) and Play internal
  testers.
- **Whether the Android-first launch is acceptable** if Beta App Review has
  not passed by L − 3 (spec edge case "Beta App Review rejects").

## Claims

| Claim | Status |
| --- | --- |
| Store and EAS facts (TestFlight, Play tracks, account rules, Free plan, `eas.json` fields, `expo-updates` config, first Play submission) | Verified in spec.md Claims with URLs and dates, 2026-09-29 |
| `eas.json` supports an `environment` field per build profile that selects the EAS environment's variables | Assumed from `eas env:*` commands taking `production`/`preview`/`development` environments (spec Claims); if the field name differs, T010 uses the documented one and this row is corrected |
| `eas env:create` with visibility `sensitive` keeps the value out of build logs while still inlining `EXPO_PUBLIC_` values | Assumed; T011 checks the visibility options offered and records them |
| `eas update --republish` is the rollback and takes a group or update id | Assumed; T012 runs it once on the `preview` channel and records the exact flags |
| `Updates.updateId` from `expo-updates` is null for the embedded bundle and a UUID after an update | Assumed; T014's jest mock and the dry run check it |
| An iOS internal-distribution build needs registered UDIDs, so the iOS dry run uses TestFlight's internal group | Assumed from Apple ad-hoc distribution rules; the TestFlight path is used regardless |
| Play closed testing has no public opt-in link; testers are listed by email or Google Group | Assumed; the help page quoted in spec Claims shows lists of up to 2,000 users; T007 records what the console offers |
| Beta App Review on a later build of the same app is faster or skipped | Verified for "may not require a full review": spec Claims (testflight-overview); the L + 45 refresh still budgets 3 days |
| `expo-updates` adds no config plugin entry to `app.json` beyond `updates.url` and `runtimeVersion` | Assumed; `eas update:configure` writes what it needs and T010 commits the diff |
| A 40-line `datetime` script reproduces every date in spec Claims | Verified by the same arithmetic used for spec Claims, 2026-09-29; T015's Verify diffs the output |
| Nothing in `apps/mobile/src` reads `expo.name` or `expo.slug` | Verified: `grep -rn '"mobile"' apps/mobile/src` empty, 2026-09-29 |
| `Profile.tsx` is owned by 011 until T043 | Verified: 011 tasks.md ownership and T043 open, 2026-09-29 |
| 007's `/beta/done` `_headers` block pattern can be copied for `/beta/install` | Verified: `specs/1-mvp/007-static-site/plan.md:132-142`, 2026-09-29 |
| `cohort_exclusion`, `install_day_done`, `daily_session` and `install` columns used by the launch query exist as named | Verified: 005 plan.md "Server schema" and 005 spec.md Claims rows for `daily_session` and `install`, 2026-09-29; both queries run against a throwaway `postgres:17-alpine` with migrations 00001–00004 applied, 2026-09-30 (T016; output in `calendar.md` "Commands") |
| The Free plan's 15 builds per platform per month cover the plan's 4–5 | Verified arithmetic on the plan above; queue time is Assumed acceptable |
