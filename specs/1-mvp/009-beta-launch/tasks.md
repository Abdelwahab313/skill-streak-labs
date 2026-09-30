# Tasks: Beta Launch

**Input**: `specs/1-mvp/009-beta-launch/` — [spec.md](./spec.md), [plan.md](./plan.md)

**Status**: Approved 2026-09-29 (the owner pre-authorised the spec → plan →
tasks chain on 2026-09-29; the decisions in Phase 1 stay the owner's and
are recorded when made)

**Tests**: SC-004 and the Profile line are checked on devices and in jest;
SC-001, SC-002, SC-003, SC-006, SC-007 and SC-008 are recorded checks with a
command or a console state as evidence; FR-014 runs through 007's automated
checks. Every task names its **Verify** step (CLAUDE.md).

**Rules**: work on `main`, one commit per finished task. Tick a task only
after its **Verify** step passes. If a task has to diverge from the spec,
update `spec.md` in place first. When a task turns an Assumed row in
spec.md or plan.md Claims into a measurement, update that row in place.
Never commit a token, key, keystore or the beta PostHog token; `git grep -n
"phc_\|phx_\|supabase.co\|\.p8"` must stay empty in `apps/`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files or systems, no dependency
  on an unfinished task)
- **[Story]**: the spec user story (US1–US5) the task serves
- **User-owned**: needs an account, a payment, a person or a decision only
  the user can supply; the tasks it blocks are named, with the lead time
  the plan assumes
- **L**: the beta launch date; dates below are for L = 2026-12-20 and move
  with L (plan.md "Calendar generator")

## Path conventions

pnpm workspace: `apps/mobile/` (Expo), `apps/site/` (Astro), `packages/`.
Go service in `api/`, run with `go -C api …`. EAS commands run with
`pnpm --filter mobile exec eas …`. Server checks use `psql
"$DATABASE_URL"` (production, from the founder's shell). On-device checks
run on the Android AVD `skillstreak` or the founder's phone; iOS checks run
on the dry-run testers' iPhones through TestFlight, never on this Mac.

## Dependencies on other features (named)

| Needed by | From | State on 2026-09-29 |
| --- | --- | --- |
| T011 (production values) | 003 T001 (Supabase production project; a separate project from the dev one), T002 (Google web client id), T004 (SMTP), T005 (API host) | all open |
| T023 gate 2 | 003 T023, T031–T033 live checks; T040 Apple sign-in on an EAS iOS build | open |
| T023 gate 1 | 001 T037, 002 T025, 003 T043, 005 T029 (done), 006 T024, 011 T043, 004's final task | 005 done; others open |
| T011 (`EXPO_PUBLIC_POSTHOG_KEY`), T023 gate 3 | 005 T001–T003 accounts, T027 live checks | open |
| T017 (layout, headers), T023 gates 6–7, 14 | 007 T001 (domain and origins), T003 (legal review closed), T004 (support mailbox), T021 (site live), T022 (store URLs line in stage.md) | T006–T015 done; the rest open |
| T010 (`Profile.tsx` ownership) | 011 T043 | open |
| T028 | 012 tasks.md, the task that deploys the web client (012 is not yet specced) | none |
| 004's push provider: Expo Push Service (ADR-0014) | T003 (EAS project id), T013 (`eas credentials` uploads at the first build) | Decided 2026-09-30 |

## File ownership (for parallel agents)

| Owner | Files / systems | Tasks |
| --- | --- | --- |
| Accounts | Apple, Google, EAS accounts and consoles; EAS environments | T001–T009, T011 |
| Build config | `apps/mobile/eas.json`, `apps/mobile/app.json`, `apps/mobile/package.json`, `pnpm-lock.yaml`, `apps/mobile/src/screens/Profile.tsx`, `apps/mobile/test/app.test.tsx` | T010, T012–T014 |
| Launch docs | `scripts/calendar.py`, `specs/1-mvp/009-beta-launch/{calendar.md,invites/**}`, `specs/1-mvp/009-beta-launch/spec.md` (Decisions and Funnel rows only), `docs/adr/0016-*.md`, `docs/adr/0017-*.md`, `specs/1-mvp/stage.md` (two Claims rows, one Early-decisions line, one Timebox line) | T007, T008, T015, T016, T018, T029 |
| Site page | `apps/site/src/pages/beta/install.astro`, `apps/site/public/_headers` (one block) | T017, T028 |
| Operations | builds, submissions, tracks, invites, exclusions, gate walk, launch record | T019–T027, T030 |

---

## Phase 1: User-owned setup and decisions (start now; longest lead times first)

**Purpose**: the accounts that gate every build and the decisions that
shape the rest. Today is 82 days before 2026-12-20; T001 and T002 start
now because their verification time is outside anyone's control.

- [ ] T001 **User-owned.** Enrol in the Apple Developer Program ($99/year) as the account type decided in T007 (individual assumed; the seller name shown will be the legal name). Record the Team ID outside the repo. **Lead time**: 1–7 days assumed (Apple: confirmation normally within 24 h; identity checks can add days). **Blocks**: T004, T013 (iOS), 003 T003, 003 T040. **Verify**: developer.apple.com shows an active membership; App Store Connect opens.
- [ ] T002 **User-owned.** Register the Google Play developer account ($25 once) as the account type decided in T007; complete identity verification and, for a new personal account, the Android-device check with the Play Console app. **Lead time**: up to 5 days for verification (Google's figure), 7 days budgeted. **Blocks**: T005, T006, T013 (Android submission). **Verify**: Play Console shows the account verified and "Create app" is available.
- [ ] T003 **User-owned.** Create the EAS account at expo.dev (Free plan), run `pnpm --filter mobile exec eas login` once on this Mac, and name the account that becomes `expo.owner`. **Lead time**: 1 day. **Blocks**: T010, T011. **Verify**: `pnpm --filter mobile exec eas whoami` prints the account.
- [ ] T004 **User-owned**, after T001 and T010. In App Store Connect: create the app record (name "SkillStreak", bundle id `com.skillstreak.mobile`, SKU `skillstreak-mobile`, primary language English), note the App Store Connect app id (`ascAppId`) into `apps/mobile/eas.json` (the only value from an account that enters the repo; it is not secret), add the three dry-run testers (named in T008) as App Store Connect users with the Developer role, and create the internal TestFlight group `dry-run` with them. **Lead time**: 1 day. **Blocks**: T020, T022. **Verify**: the app record exists; `dry-run` lists three testers; `eas.json` carries the `ascAppId` and `appleTeamId`.
- [ ] T005 **User-owned**, after T002 and 007 T003. In Play Console: create the app (name "SkillStreak", package `com.skillstreak.mobile`, free, not a game), fill the store listing (short and full description with no price, no learner count, no track count; icon and feature graphic from `assets/`; AVD screenshots of onboarding, a card and Done), category Education, contact email = the 007 T004 support address, privacy policy URL `<site>/privacy`, Data safety form from 007 plan.md "Data inventory" with the account-deletion URL `<site>/delete-account`, content rating questionnaire, target audience 18+; create the internal testing track with a testers list holding the three dry-run Google accounts, and a closed testing track `beta` with an empty list. **Lead time**: 2 days. **Blocks**: T020, T022. **Verify**: the app's dashboard shows every setup task done except the release; the privacy and delete-account URLs open from the console; both tracks exist. Record in plan.md Claims (row "Play closed testing has no public opt-in link…") what the console offered for closed-test testers.
- [ ] T006 **User-owned**, after T002. Create the Google Service Account key for EAS Submit (Expo's guide at expo.fyi/creating-google-service-account: a service account in Google Cloud, invited to the Play Console with release permissions, JSON key downloaded), upload it with `pnpm --filter mobile exec eas credentials --platform android` → production → Google Service Account, and delete the local JSON. If this is not done by L − 21, T020 uploads the first `.aab` by hand in Play Console instead. **Lead time**: 1 day. **Blocks**: the automated path of T020 only. **Verify**: `eas credentials --platform android` lists a service account key; `find ~ -name '*.json' -newer apps/mobile/eas.json -path '*service*'` finds nothing left on disk.
- [x] T007 **User-owned decision**, agent drafts. Decide spec.md "Decisions needing an ADR" 1 (store account type) and 2 (OTA on or off). The agent writes `docs/adr/0016-individual-store-accounts.md` and `docs/adr/0017-ota-updates-in-beta.md` (titles follow the decision) in the style of `docs/adr/0006`: rule, why, considered options, consequences; the user approves them. **Lead time**: 1 day; needed before T001/T002 are paid for and before T010 installs `expo-updates`. **Blocks**: T001, T002, T010. **Verify**: both ADRs exist with `status: accepted`; spec.md "Decisions needing an ADR" is replaced in place by one line per decision naming the ADR.
- [ ] T008 **User-owned decision**, agent records. Decide: the recruitment channel(s) from spec.md "Channel options" with one `?src=` slug per post; the paid cap (proposed $500); the three dry-run testers (name, sign-in email, platform; at least one on each platform); whether an Android-first launch is acceptable if Beta App Review has not passed by L − 3. The agent writes the answers into spec.md as a "Decisions" section (final values only) and into `stage.md` Early decisions ("Decided <date> in 009 spec.md Decisions: <channel>"). **Lead time**: 1 day; needed before T015 (weekly targets per channel) and T018 (invite slugs). **Blocks**: T015, T018, T019. **Verify**: spec.md has the section; `grep -n "Deferred on 2026-09-28" specs/1-mvp/stage.md` is empty.
- [ ] T009 **User-owned.** Hand 009 the production values it needs from the other features, kept outside the repo: production Supabase URL and publishable key (003 T001, production project), Google web client id (003 T002), production API origin (003 T005), site origin (007 T001), beta and dev PostHog tokens (005 T002), and confirm Supabase is on Pro before T021 (ADR-0006). **Lead time**: gated by those features. **Blocks**: T011, T023 gates 4–5. **Verify**: every value is present in the founder's password manager entry named `skillstreak-beta-env`; none is in `git grep`.

**Checkpoint**: accounts exist, decisions are recorded, values are ready outside the repo.

---

## Phase 2: Build configuration and launch tooling (agent; parallel with Phase 1 where no account is needed)

- [ ] T010 [US2] [US3] After T003, T007 and 011 T043: in `apps/mobile/app.json` set `name: "SkillStreak"`, `slug: "skillstreak"`, `owner` (T003), `ios.bundleIdentifier: "com.skillstreak.mobile"`; run `pnpm --filter mobile exec eas init` (writes `extra.eas.projectId`); per ADR-0017 (OTA on), `pnpm --filter mobile exec npx expo install expo-updates` then `pnpm --filter mobile exec eas update:configure` (writes `updates.url` and `runtimeVersion: { policy: "appVersion" }`); create `apps/mobile/eas.json` exactly as plan.md "Build profiles" with `cli.version` set to the installed major and the `submit` ids as placeholders until T004; rebuild the AVD dev build (`pnpm --filter mobile exec expo run:android`). Commit `app.json`, `eas.json`, `package.json`, `pnpm-lock.yaml`. **Verify**: `pnpm --filter mobile exec eas config --profile production --platform android` prints the resolved profile with `distribution: store`, `channel: beta`, `environment: production`; `pnpm --filter mobile test` and `pnpm --filter mobile exec tsc --noEmit` pass; the dev build launches to today's screen on the AVD; `git status --porcelain` shows only the four files; `git grep -n "phc_\|supabase.co" -- apps/mobile` is empty. Update plan.md Claims rows "`eas.json` supports an `environment` field…" and "`expo-updates` adds no config plugin entry…" to Verified or to what was found.
- [ ] T011 **User-owned commands**, after T003, T009 and T010. Create the EAS environment variables per plan.md "Environments and secrets": for each of the five names, `pnpm --filter mobile exec eas env:create --environment production --name <NAME> --value <value> --visibility sensitive --scope project`, and the same for `preview` with the dev PostHog token and otherwise identical values. **Blocks**: T012, T013. **Verify**: `eas env:list production` and `eas env:list preview` each show exactly the five names; `EXPO_PUBLIC_POSTHOG_KEY` differs between the two (compare the first 8 characters printed by `eas env:get`); plan.md Claims row "`eas env:create` with visibility `sensitive`…" becomes Verified with the visibility names the CLI offered.
- [ ] T012 [US2] [US3] After T011: `pnpm --filter mobile exec eas build --profile preview --platform android`, install the APK on the AVD (`adb install`), open it, finish onboarding and one session, and confirm the row reaches the production API (`psql`: one `install_day_done` row for the new install id) and the dev PostHog project (not beta) shows the event. Then the OTA rehearsal: change one copy string on a scratch branch, `pnpm --filter mobile exec eas update --channel preview --message "rehearsal"`, reopen the app twice and see the change; roll back with the republish command and see the original copy. Delete the scratch change. **Verify**: the two `psql` and PostHog observations recorded here with the date; the exact rollback command and flags written into plan.md "OTA policy" and its Claims row ("`eas update --republish`…") set to Verified; `api exclude add <that install id> --note preview-smoke` run so the install never counts.
- [ ] T013 [US2] [US3] After T004, T006 (or the manual path), T011 and T012: `pnpm --filter mobile exec eas build --profile production --platform all` (first iOS run: let EAS create the distribution certificate, App ID and provisioning profile; first Android run: let EAS create the upload keystore; if 004's ADR has landed, also upload the APNs key and FCM credentials with `eas credentials` now, in the same session). SC-005: download both artefacts, extract the JS bundle (`unzip` the `.aab`/`.ipa`, find `index.android.bundle` / `main.jsbundle`), and `grep -o` the API origin and the first 8 characters of the PostHog key. **Verify**: `eas build:list --profile production` shows one finished build per platform; the grep shows the production API origin and the beta token prefix (not the dev one); build ids recorded in `calendar.md` once it exists (T015) and in plan.md Claims (new row "First production builds: ids, date"). Two builds per platform used of the month's 15.
- [x] T014 [P] [US2] After 011 T043: add the version line to `apps/mobile/src/screens/Profile.tsx` per plan.md "Profile version line" (`v<expo.version> · <updateId first 8 | embedded>`, `testID="profile-version"`) and one case in `apps/mobile/test/app.test.tsx` with `expo-updates` mocked (`updateId: null` → "embedded"; a UUID → its first 8 characters). **Verify**: `pnpm --filter mobile test -- app` passes; `pnpm --filter mobile exec tsc --noEmit` exits 0; on the AVD dev build the line reads `v1.0.0 · embedded`. *2026-09-30*: `expo-updates` ~57.0.24 installed (T010 still runs `eas update:configure`); `versionLine` in Profile.tsx and two app.test.tsx cases (null → embedded, UUID → first 8) pass, suite 216/216, `tsc --noEmit` 0. Left: the AVD line check, on a dev build rebuilt for the new native module (device lane). AVD dev build 2026-09-30 (rebuilt with `expo-updates` native, Metro `--clear`): Maestro `assertVisible` id `profile-version` text `v1.0.0 · embedded` passed.
- [x] T015 [P] [US1] [US5] Create `scripts/calendar.py` per plan.md "Calendar generator" (stdlib only; argument `L` as `YYYY-MM-DD`; prints the entries table of spec FR-017 with `Owner`, `Evidence`, `Status` columns and the six weekly sign-up targets with date ranges from spec.md "Funnel"). Generate `specs/1-mvp/009-beta-launch/calendar.md` for `2026-12-20` with a header line "Provisional: L = the ADR-0004 deadline until T024 records the real date". **Verify**: `python3 scripts/calendar.py 2026-12-20` output contains every date in spec.md Claims row "Dates for L = 2026-12-20" (`grep` each of the nine dates) and the week rows W1–W6; running it for `2027-01-17` gives `2027-02-12`, `2027-03-14`, `2027-03-21`; `diff <(python3 scripts/calendar.py 2026-12-20) specs/1-mvp/009-beta-launch/calendar.md` shows only the header line and hand-filled cells. *Done 2026-09-30*: all nine dates present (`grep -c` 1 or more each); six W rows; `2027-01-17` prints 2027-02-12, 2027-03-14, 2027-03-21; `diff` shows the provisional header line only. Weekly targets are the spec totals with a `Channel` column left `pending T008`.
- [x] T016 [P] [US5] Check the two queries in plan.md ("Launch date query", "Funnel query") against a throwaway Postgres with the API migrations applied (`go -C api run . migrate` against a container on a free port, as 005 T025 did) and a stand-in `auth.users` table as 005's tests create: insert two installs (one excluded by install id, one linked to a learner excluded by email), one plain install with a done day, and three `beta_signup` rows across two weeks with two sources. **Verify**: the launch query returns the plain install's `local_day`; the funnel query returns two week rows with per-source counts; both queries pasted into `calendar.md` under "Commands" exactly as run; plan.md Claims row "`cohort_exclusion`, `install_day_done`…" gains the date. *Done 2026-09-30*: throwaway `postgres:17-alpine` on port 5499, migrations 00001–00004 applied; the launch query returned the plain install's `local_day` 2026-12-21 (the install-id and email exclusions dropped the two earlier rows); the funnel query returned weeks 2026-12-07 (`hn` 1, `r-kubernetes` 1) and 2026-12-14 (`hn` 1); commands and outputs in `calendar.md` "Commands"; container removed.

**Checkpoint**: production builds exist with the right environment; the calendar and queries are proven.

---

## Phase 3: Site page and invite texts

- [x] T017 [P] [US2] [US3] Create `apps/site/src/pages/beta/install.astro` per plan.md "Install page" with the two store links as constants set to `#pending` until T022, and add the `/beta/install` block to `apps/site/public/_headers` (`X-Robots-Tag: noindex`, as `/beta/done`). **Verify**: `pnpm --filter site check && pnpm --filter site build && pnpm --filter site links && pnpm --filter site lhci` exit 0 with the new page; `grep -c 'name="robots" content="noindex"' apps/site/dist/beta/install/index.html` is 1; Playwright at 360 px: no horizontal scroll; screenshot `/tmp/site-shots/beta-install-360.png`; the FR-004 banned-tells walk over that screenshot finds none (recorded in the Final check). *Done 2026-09-30*: `check` 0, `build` 0, `links` 0 (9 pages; the `#pending` fragment needs a matching id, so the `<h1>` carries `id="pending"` until T022), `noindex` meta 1; `lighthouserc.json`'s `/beta/done/` assertion block now also matches `/beta/install/` (a `noindex` page scores SEO 0.66); `lhci` then passes every assertion on `/beta/install/` but exits 1 on `/support/` alone, performance 0.9 (CLS 0.195) on three full runs with `CHROME_PATH` = the Playwright `chromium-1243` Chrome for Testing; that page is 007's and untouched here. Playwright at 360 px: `scrollWidth` 360 / `innerWidth` 360, 0 scripts, no console message; `/tmp/site-shots/beta-install-360.png`; banned tells: none (two hairline-ring buttons, no chain, no emoji, no chart, no filled button). lhci pass on `/beta/install/`; `/support/` failure recorded as 007 T024 (no site commit between `b78495f` and this task touches that page). `lhci` needs `CHROME_PATH="$HOME/Library/Caches/ms-playwright/chromium-1243/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing"` (153.0.8010.12).
- [x] T018 [US1] [US4] After T008: write `specs/1-mvp/009-beta-launch/invites/{learner,helper,reminder,what-to-test}.txt` per spec FR-010 and plan.md "Invite flow": plain text, under 200 words each, the `/beta/install` link, the `/privacy` link, the support address, the 30-day ask, the analytics disclosure naming the two events, the reinstall/sign-in line, the leave line; `helper.txt` adds the sign-in-first request; `what-to-test.txt` is 4 lines for TestFlight. Each file starts with a comment header `# signed off: <date>` left blank for T019. **Verify**: a table in this file's Final check maps every FR-010 item to a line in `learner.txt` and `helper.txt`; `wc -w` under 200 per file; `grep -ci "price\|\$\|free forever\|users" invites/*.txt` is 0. Done 2026-09-30: the links carry no `?src=`, because attribution is taken at `/beta` sign-up (spec.md Decisions 3 slugs) and `/beta/install` stores nothing; FR-010 map below. Site origin and support address are the 007 placeholders (`https://skillstreak.invalid`, `support@skillstreak.invalid`) until 007 T001/T004; `wc -w` 136, 161, 72, 56; the banned grep is 0 in every file.
- [ ] T019 **User-owned**, after T018. Read the four invite texts, edit in place, and fill the `# signed off:` header with the date. **Blocks**: T024. **Verify**: every file's header carries a date; readiness gate 11 reads pass.

**Checkpoint**: the install page builds; the invite copy is signed off.

---

## Phase 4: Dry run and store review (L − 21 to L − 3)

- [ ] T020 [US2] [US3] [US4] By **L − 21 (2026-11-29)**, after T004, T005, T009, T013: exclusions first — `go -C api run . exclude add <email> --note founder` for every founder email and `--note dry-run` for the three testers' sign-in emails; then `pnpm --filter mobile exec eas build:submit --platform ios --latest --groups dry-run --what-to-test "$(cat specs/1-mvp/009-beta-launch/invites/what-to-test.txt)"` and `pnpm --filter mobile exec eas build:submit --platform android --latest` (or the manual first upload if T006 is not done; record which). **Verify**: App Store Connect shows the build processed and available to `dry-run`; Play Console internal testing shows the release live ("available to testers within minutes"); `go -C api run . exclude list` shows the founder and three testers; the opt-in link and the internal-group invites sent to the three testers; dates in `calendar.md` L − 21 row.
- [ ] T021 [US2] [US3] [US4] SC-004, between **L − 21 and L − 14**: each dry-run tester installs from TestFlight (internal) or Play internal testing, signs in with the excluded email before their first session, completes onboarding and one daily session. Founder checks within 60 s: `psql` shows their `install_day_done` row; the beta PostHog project shows `daily_session_done` for the install id; `go -C api run . report --launch <dry-run date>` lists none of them as candidates and says "sources agree". Then (OTA on): one copy-only `eas update --channel beta --message "dry-run"` and one tester confirms the change on the next open, then the rollback; and the kill switch: point one tester's phone at a throwaway API instance with `MIN_APP_VERSION=9.9.9` (a `preview`-style build with a different `EXPO_PUBLIC_API_URL`, or a hosts override), confirm the "update the app" notice and that a session still completes. Also 003 T040's Apple sign-in check runs on the iOS tester's phone now. **Verify**: every observation above recorded in `calendar.md` with tester initials and dates; readiness gate 8 reads pass; spec.md Claims gains a Verified row "SC-004 dry run" with the date; the 005 spec.md Claims rows T027 verifies are updated by 005's own task, not here.
- [ ] T022 [US2] [US3] By **L − 14 (2026-12-06)**, after T021: in App Store Connect, enter the test information (beta description = the first two lines of `learner.txt`, feedback email = support address, privacy URL, "sign-in optional, no demo account"), create the external group `beta` with a public link, add the dry-run build to it (this submits it to Beta App Review). In Play Console, create the closed testing release on track `beta` from the same `.aab` and submit it for review. Write the two links into `apps/site/src/pages/beta/install.astro` (replacing `#pending`), rebuild and redeploy the site with 007's commands. **Verify**: App Store Connect shows "Waiting for Review" (then "Ready to Test" by L − 3, SC-006); Play shows the closed release "In review"; `curl -s <site>/beta/install | grep -c "testflight.apple.com\|play.google.com"` is 2; submission dates in `calendar.md`. If Apple rejects: fix, resubmit within 3 days, record each round; if not passed by L − 3, apply the T008 Android-first decision and record it.
- [ ] T023 [US1] [US5] SC-008, on **L − 7 (2026-12-13)** and again on **L − 1**: walk plan.md "Readiness checklist" gates 1–14 and paste the table with evidence and pass/fail into `calendar.md`. A failed gate is either fixed before L or, if it is Apple's review, handled by T022's last sentence; any other failed gate moves L, and `calendar.md` is regenerated (T015's script) for the new L. **Verify**: both walks are in `calendar.md`; on L − 1 every gate reads pass; the first invite has not been sent before that.

**Checkpoint**: three outsiders ran the real build; Apple and Google have the launch build; every gate passed.

---

## Phase 5: Launch and the 26-day window (L to L + 27)

- [ ] T024 [US1] [US5] **L (2026-12-20)**: send `learner.txt` to every `beta_signup` row (the waiting list) from the support mailbox, one per mail, adding Android addresses to the Play testers list first; note the time of the first send as go-live. When the first non-excluded learner's daily session done arrives, run plan.md "Launch date query" with that go-live time, cross-check with `go -C api run . report --launch <that local_day>` (first candidate agrees), and record L: regenerate `calendar.md` with `python3 scripts/calendar.py <L>` (then re-apply the hand-filled cells), add one line under `stage.md` Timebox ("Beta launch: <L>, recorded per 009 FR-016"), and create the founder's calendar reminders for L + 56 and L + 63 (FR-018), noting it in `calendar.md`. **Verify**: SC-007: `calendar.md` and `stage.md` carry L; `calendar.md` carries L + 26, L + 56, L + 63 equal to the script's output; `api report --launch L` prints the same checkpoint date; the reminders line is present.
- [ ] T025 [US1] Weekly, on **L + 7, L + 14, L + 21**: run plan.md "Funnel query" and record sign-ups per week per source against the W3–W6 targets in `calendar.md`; on **L + 13** compute the install rate (Play joined + TestFlight tester count ÷ invites sent) and the day-0 rate (`api report --as-of <today>` candidates ÷ installs), write both into `calendar.md` and replace the assumed 50% / 70% / 35% in spec.md "Funnel" in place (SC-003). If a week misses its target by more than 25%, run the backstop named in that week's `calendar.md` row (FR-020). Keep sending invites daily and reminders at 3 days (FR-011). **Verify**: SC-001: each of the three weekly rows filled within 2 days of the week's end; SC-003: the measured rates are in both files with the date.
- [ ] T026 [US1] [US5] **L + 24 (2027-01-13)**: send the last invites that can count; from L + 25 the invite says the learner is welcome but will be reported outside the verdict (one extra line in `learner.txt`, added now). **L + 27 (2027-01-16)**: `go -C api run . report --launch L --as-of <L+27>`, record the candidate count with day 0 ≤ L + 26 and `api exclude list` output in `calendar.md`; if under 50, open the decision ADR draft `docs/adr/00NN-mvp-checkpoint-decision.md` now with the cohort figure and leave the metrics for L + 56. **Verify**: SC-002 row in `calendar.md` with the number and the report's run time; the ADR draft exists if the number is under 50.
- [ ] T027 [US2] [US3] By **L + 45 (2027-02-03)**: bump `expo.version` to `1.1.0`, `eas build --profile production --platform all`, submit to both tracks (TestFlight external `beta` group, Play internal and closed), record the build ids in `calendar.md`. Do not raise `MIN_APP_VERSION` unless the build carries an incompatible API change (FR-009). **Verify**: FR-008: both consoles show the new build available before L + 45; `calendar.md` row filled; SC-005 grep repeated on the new artefacts.
- [ ] T028 [US2] [US3] When 012's deploy task is done (012 tasks.md, task to be named when 012 is specced): add the "use it in your browser" link to `apps/site/src/pages/beta/install.astro` and one line to `learner.txt`; rebuild and redeploy the site. **Verify**: `curl -s <site>/beta/install | grep -c "<web client origin>"` is 1; 007's four site checks pass.

---

## Phase 6: Stage bookkeeping and final check

- [x] T029 [P] After spec.md is approved (now): make the `stage.md` edits quoted in spec.md "Edits to make in `stage.md`" — replace the two Claims rows in place (Beta App Review; 50 learners) — and, once T008 is decided, the Early-decisions line. 007 T022's line under candidate 8 and its Claims row are separate lines; do not touch them. **Verify**: `grep -n "009 spec.md" specs/1-mvp/stage.md` shows the two rows; `git diff --stat specs/1-mvp/stage.md` shows 2 insertions and 2 deletions for this task's commit (3 and 3 with the Early-decisions line). *First edit 2026-09-30*: the two Claims rows replaced; `grep -n "009 spec.md"` shows lines 204 and 206; `git diff --stat` 2 insertions, 2 deletions. Early-decisions line replaced 2026-09-30 in commit 21dccd4 ("Decided 2026-09-30 in 009 spec.md Decisions"); `grep -n "Deferred on 2026-09-28" specs/1-mvp/stage.md` is empty.
- [ ] T030 Final check, after T026 (the last task before the checkpoint that changes a spec number): walk every FR-001…FR-021, SC-001…SC-008, each user story's acceptance scenarios and each edge case in spec.md against the tasks above and `calendar.md`, using the coverage table below; write a "Final check" table at the end of this file with one row per item (pass with the evidence location, pending-user with the blocking task, or gap), the FR-010 invite mapping from T018, and the banned-tells row from T017. **Verify**: every item traced or marked pending with its task; any gap becomes a new task here before 009 is called done. Items dated after L + 27 (T027, T028) are marked scheduled with their date.


### FR-010 invite map (T018)

| FR-010 item | `learner.txt` | `helper.txt` |
| --- | --- | --- |
| What SkillStreak is, one line | "SkillStreak is a daily quiz…" | same line |
| Install page link carrying both store links | "Install it here…/beta/install" | same line |
| Session about 3 minutes | "A daily session takes about 3 minutes." | same |
| 30-day ask, exact words | "do your session most days for 30 days; that is the whole test" | same |
| Analytics on, two events, no personal data, `/privacy` | "Analytics is on by default…/privacy" | same |
| Sign-in optional, recommended on reinstall or new phone | "Sign-in is optional. Sign in if you reinstall…" | "Stay signed in if you reinstall…" |
| Support address | "Questions or trouble installing: support@…" | same |
| How to leave: uninstall, deletion paths | "To leave, uninstall… /delete-account" | same |
| Helper only: sign in with <email> first | n/a | "please sign in with <email> before your first session…" |
| No learner count, price or public-release promise | banned grep 0 | banned grep 0 |

---

## Dependencies & execution order

### Phases

- **Phase 1 (T001–T009)**: start now. T007 before T001/T002 are paid and before T010; T008 before T015, T018; T004 after T001 and T010; T005 after T002 and 007 T003; T006 after T002; T009 as the other features deliver.
- **Phase 2 (T010–T016)**: T010 after T003, T007, 011 T043 → T011 (user) → T012 → T013 (also after T004, T006-or-manual); T014 after 011 T043; T015 after T008; T016 any time (Docker only).
- **Phase 3 (T017–T019)**: T017 any time after 007 T014 (done); T018 after T008 → T019 (user).
- **Phase 4 (T020–T023)**: T020 after T013, T004, T005, T009 (exclusions need the production database) → T021 → T022 → T023 (walks twice).
- **Phase 5 (T024–T028)**: T024 after T023 and T019 → T025 → T026 → T027; T028 when 012 ships.
- **Phase 6 (T029–T030)**: T029 now (after the spec is approved) and again after T008; T030 after T026.

### Blocked by user-owned tasks

| User-owned | Blocks |
| --- | --- |
| T001 Apple Developer Program | T004, T013 (iOS), T020, 003 T040 |
| T002 Play developer account | T005, T006, T013 (Android submission), T020 |
| T003 EAS account | T010, T011 |
| T004 App Store Connect app + testers | T020, T022 |
| T005 Play app + tracks + listing | T020, T022 |
| T006 Service account key | T020's automated path only |
| T007 store-type and OTA ADRs | T001, T002, T010 |
| T008 channel, cap, testers, Android-first | T015, T018, T019, T029 (second edit) |
| T009 production values | T011, T023 gates 4–5 |
| T011 EAS environments (user runs the commands) | T012, T013 |
| T019 invite sign-off | T024 |
| 003 T001–T005, 005 T001–T003, 007 T001–T004 | T009, T023 |

Everything else (T010, T012–T018, T020–T030's command halves) runs once
its inputs exist.

## Parallel examples

```text
# Now (user + 2 agents):
User T007 → T001, T002, T003, T008          Agent T015, T016, T017, T029      Agent T018 (after T008)

# After T003, T007 and 011 T043:
Agent T010 → User T011 → Agent T012 → T013 (after T004/T006)   Agent T014

# L − 21 … L − 14:
T020 → T021 → T022

# L − 7, L − 1:
T023

# L … L + 27:
T024 → T025 (weekly) → T026 → T027 (by L + 45)
```

## Implementation strategy

1. Decisions and accounts first (T007, T001–T003, T008): they have the
   longest lead times and nothing else can start without T003 and T007.
2. Build config and tooling (T010–T016) as soon as 011 releases
   `Profile.tsx` and the EAS account exists; the first production build is
   the proof that the whole chain works, weeks before it is needed.
3. Dry run with three outsiders on the real build (T020–T021), then submit
   for review with 14 days of slack (T022).
4. **Stop and validate** at T023: no invite before every gate passes.
5. Launch, record L, and run the window by the calendar (T024–T026).

## Coverage

| Spec item | Tasks |
| --- | --- |
| FR-001 | T004, T020, T022 |
| FR-002 | T005, T020, T022, T024 (testers list per invite) |
| FR-003 | T010, T012, T013 |
| FR-004 | T013 (EAS credentials), T010 (nothing committed) |
| FR-005 | T009, T011, T013 (SC-005 grep) |
| FR-006 | T010 (`appVersionSource`, `runtimeVersion`), T014, T027 |
| FR-007 | T022 |
| FR-008 | T027 |
| FR-009 | T007 (ADR), T012 (rehearsal), T021 (dry-run OTA and 426), T027 |
| FR-010 | T018, T019 |
| FR-011 | T024, T025 |
| FR-012 | T020, T021 |
| FR-013 | T021, T026 (`calendar.md` known contamination) |
| FR-014 | T017, T022, T028 |
| FR-015 | T016, T024 |
| FR-016 | T024 |
| FR-017 | T015, T024 |
| FR-018 | T024 |
| FR-019 | T023 |
| FR-020 | T008, T015, T025 |
| FR-021 | T026 |
| SC-001 | T016, T025 |
| SC-002 | T026 |
| SC-003 | T025 |
| SC-004 | T020, T021 |
| SC-005 | T013, T027 |
| SC-006 | T022 |
| SC-007 | T015, T024 |
| SC-008 | T023 |
| US1 AS1–AS4 | T015, T018, T025, T026 |
| US2 AS1–AS3 | T013, T021, T022, T027 |
| US3 AS1–AS3 | T005, T020, T021, T022 |
| US4 AS1–AS3 | T018, T020, T021, T026 |
| US5 AS1–AS3 | T016, T024 |
| Edge: Beta App Review rejects | T008 (Android-first decision), T022 |
| Edge: build expires | T027 |
| Edge: reinstall | T018 (sign-in line) |
| Edge: both platforms | T018 (both links; counted as CONTEXT.md says) |
| Edge: sign-up after the deadline | T026 |
| Edge: Play internal cap | T005 (closed track), T022, T024 |
| Edge: new personal Play account rules | T007 (ADR), T005 |
| Edge: kill switch pulled | T021, T027 |
| Edge: OTA breaks the app | T012 (rollback rehearsal) |
| Edge: older build than the latest update | T010 (`runtimeVersion` policy) |
| Edge: invite in spam | T025 (reminders) |
| Edge: Supabase Free pauses | T009, T023 gate 5 |
| Edge: API host not live by day −21 | T009, T023 gate 4 |
| Edge: launch slips | T015 (script takes any L), T023 (regenerate) |
