# Research: Instrumentation

Questions the plan depends on, answered from primary sources on 2026-09-28.
**V** = verified (source given), **A** = assumed.

The SDK was read from the published package, not from docs:

```bash
cd /tmp/ph && npm view posthog-react-native version   # 4.78.0 (latest, modified 2026-09-25)
npm pack posthog-react-native && tar xzf posthog-react-native-4.78.0.tgz
npm pack @posthog/core@1.55.2 && tar xzf posthog-core-1.55.2.tgz -C core
```

`posthog-react-native@4.78.0` depends on `@posthog/core ^1.55.2` (`npm view … dependencies`).
Paths below are inside those tarballs.

## 1. Does an install that never calls identify get a PostHog person? (riskiest spec assumption)

**Not by default. It does with `personProfiles: 'always'`.**

| Finding | Status |
| --- | --- |
| `personProfiles` defaults to `'identified_only'` | V: `core/package/dist/posthog-core.js:50` (`options?.personProfiles ?? 'identified_only'`) |
| `'identified_only'`: "Only create a person profile when the user is identified via identify(), alias(), or group(). Events captured before identification will NOT have person profiles" | V: `core/package/dist/types.d.ts:196-203` |
| Every capture sets `$process_person_profile` from `_hasPersonProcessing()` | V: `core/package/dist/posthog-core.js:237-238` |
| `_hasPersonProcessing()` is true when `personProfiles === 'always'`; otherwise only after identify, groups, or an explicit `createPersonProfile()` | V: `core/package/dist/posthog-core.js:830-837` |
| `'always'`: "Always create a person profile for every user (anonymous and identified)" | V: `core/package/dist/types.d.ts:198` |
| Person deletion accepts distinct ids: `POST /api/projects/:project_id/persons/bulk_delete/` with `distinct_ids` | V: ctx7 `/websites/posthog` (posthog.com/docs/api/persons), 2026-09-28 |

So with the SDK default, our events are personless and `bulk_delete` by
`distinct_ids` would find no person: FR-026 would delete nothing.

**Fix chosen:** construct the client with `personProfiles: 'always'`. It is one
option and needs no identify, alias or group call, so FR-016 still holds. It
sets no person property from our code. The person PostHog creates holds only
what the SDK sends as event properties (section 6), so FR-018 is unaffected.
No spec change is needed. FR-016 already requires "each install that sends
events has a PostHog person".

| Remaining risk | Status |
| --- | --- |
| PostHog ingestion creates the person for an anonymous distinct id when `$process_person_profile` is true | A (documented intent of `'always'`, not observed). The live check in quickstart step 5 confirms `persons_found: 1` |

## 2. Making the install id the distinct id without identify

| Finding | Status |
| --- | --- |
| `bootstrap: { distinctId, isIdentifiedId: false }` stores `distinctId` as the anonymous id, and only if no anonymous id exists yet | V: `core/package/dist/posthog-core.js:53-65` |
| `getDistinctId()` returns the stored distinct id, else the anonymous id | V: `core/package/dist/posthog-core.js:175-178` |
| Without an anonymous id, the SDK generates a UUIDv7 | V: `core/package/dist/posthog-core.js:166-174` |
| `isIdentifiedId: true` would mark the person mode `identified`, which we do not want | V: `core/package/dist/posthog-core.js:56-61` |

The app creates the client after `openDb()`, so `kv.install_id` exists
(`apps/mobile/src/db.ts:81-82`), and bootstraps with it. The SDK's first
start on the install stores it, and every later start keeps it. An install
created before 005 has no PostHog storage yet, so its first 005 start also
takes the install id.

## 3. Offline queue, restarts and account deletion

| Finding | Status |
| --- | --- |
| Captured events go into a persisted queue (`PostHogPersistedProperty.Queue`), capped at `maxQueueSize` (default 1000; the oldest is dropped when full) | V: `core/package/dist/posthog-core-stateless.js:625-645`; `core/package/dist/types.d.ts:26-31` |
| Default `persistence` is `'file'`, which uses `expo-file-system` (`File` in `Paths.document`) when installed, so the queue survives restarts | V: `package/dist/posthog-rn.d.ts:8-14`; `package/dist/native-deps.js` (`buildOptimisticAsyncStorage`) |
| Without `expo-file-system` or async-storage, the SDK throws "No storage available" | V: same file, end of `buildOptimisticAsyncStorage` |
| `reset()` keeps the event queue (`Queue` is in its keep list) | V: `core/package/dist/posthog-core.js:95-106` |
| `setPersistedProperty(key, value)` and `flush()` are public on the React Native client | V: `package/dist/posthog-rn.d.ts:283-284`, `:440` |
| PostHog deletes "only events captured before the request" | V: ctx7 `/websites/posthog` (posthog.com/docs/api/persons), 2026-09-28 |

`reset()` cannot satisfy FR-028. The plan flushes before `DELETE /v1/me` and,
after a confirmed deletion, clears the queue with
`setPersistedProperty(PostHogPersistedProperty.Queue, null)`.

| Remaining risk | Status |
| --- | --- |
| Events flushed just before the deletion request are ingested before PostHog processes the deletion | A. PostHog's ingestion lag against the deletion job is not documented in what was read |

## 4. PostHog private API: deletion and hosts

| Finding | Status |
| --- | --- |
| EU Cloud: public (ingestion) host `https://eu.i.posthog.com`, private (API) host `https://eu.posthog.com` | V: ctx7 `/posthog/posthog.com`, `contents/docs/api/index.mdx`, 2026-09-28 |
| `POST /api/projects/:project_id/persons/bulk_delete/`: body `ids` or `distinct_ids` (at most 1000), `delete_events` (default false), `delete_recordings`, `keep_person`; success `202` with `persons_found`, `persons_deleted`, `events_queued_for_deletion`, `recordings_queued_for_deletion`, `deletion_errors` | V: ctx7 `/websites/posthog` (posthog.com/docs/api/persons), 2026-09-28 |
| Event deletion is queued (asynchronous); queue state at `GET …/persons/deletion_status` | V: same, and posthog.com/docs/privacy/data-storage |
| Personal API key sent as `Authorization: Bearer <key>` | V: same |
| The body is accepted as JSON (`Content-Type: application/json`) | A: the doc's curl example shows a form-style `-d`; the APIDOC lists body fields. Checked live in quickstart step 5 |
| Personal API key scopes needed: `query:read` for the report, `person:write` for deletion | A: scope names not found in what was read |
| `persons_found: 0` with no `deletion_errors` means nothing to delete (for example, an install that never sent an event) | A: read from the response fields; treated as done |

## 5. PostHog query API (report input)

| Finding | Status |
| --- | --- |
| `POST <private host>/api/projects/:project_id/query/` with `{"query":{"kind":"HogQLQuery","query":"…"}}` and a personal API key | V: ctx7 `/posthog/posthog.com`, `docs/product-analytics/surfaces/api.mdx`; ctx7 `/websites/posthog` (posthog.com/docs/sql), 2026-09-28 |
| Response carries `results` (rows as arrays) and `columns` | A |
| A default row limit applies unless the query sets `LIMIT`; `LIMIT`/`OFFSET` paging works | A. The report pages with `ORDER BY timestamp, uuid LIMIT 10000 OFFSET n` until a short page |
| `properties.<name>` reads a custom event property in HogQL | A (standard HogQL; checked live in quickstart step 5) |

## 6. SDK install for Expo SDK 57

| Finding | Status |
| --- | --- |
| Docs' Expo command: `npx expo install posthog-react-native expo-file-system expo-application expo-device expo-localization` | V: ctx7 `/websites/posthog_libraries_react-native`, 2026-09-28 |
| Every one of those peers is optional (`peerDependenciesMeta … optional: true`) | V: `package/package.json` |
| Device and app properties come from `expo-application` (`$app_*`), `expo-device` (`$device_manufacturer`, `$device_name`, `$os_*`, `$is_emulator`) and `expo-localization` (`$locale`, `$timezone`), each only if installed | V: `package/dist/native-deps.js` (`getAppProperties`) |
| The package ships no Expo config plugin (no `app.plugin.js`; root holds only `dist/`, `tooling/`, `LICENSE`, `README.md`, `package.json`) | V: `ls package` |
| The dist `require`s `@babel/runtime`, not declared as a dependency; this repo hoists (`node-linker=hoisted`) and `node_modules/@babel/runtime` exists | V: `.npmrc`, `ls node_modules/@babel/runtime`, 2026-09-28 |
| Autocapture runs only through `PostHogProvider` | V: ctx7 `/websites/posthog_libraries_react-native` ("Wrap your application with PostHogProvider to enable autocapture"), 2026-09-28 |
| `captureAppLifecycleEvents` default `true`; `enableSessionReplay` default `false`; `disableGeoip` default `false` | V: `package/dist/posthog-rn.d.ts:29-47`; `core/package/dist/types.d.ts:167-172` |
| 4.78.0 builds and runs with Expo SDK 57 / RN 0.86.3 | A: checked by the first dev build (quickstart step 4) |

**Decision:** install only `posthog-react-native` and `expo-file-system`. The
queue needs the file system; the other three peers only add device, locale and
app-version properties to every event. Leaving them out sends less device data
(FR-018) and adds two dependencies instead of five. `expo-file-system` is a
native module, so the dev build is rebuilt (`npx expo run:android`). No config
plugin is added.

## 7. Resolving exclusion emails to learner ids

| Finding | Status |
| --- | --- |
| Supabase Auth users live in `auth.users` with an `email` column, readable by SQL | V: ctx7 `/supabase/supabase`, `guides/auth/managing-user-data.mdx` (`select * from auth.users`) and `pg-meta … get-users-paginated.ts` (`lower(email)` on `auth.users`), 2026-09-28 |
| ADR-0006 forbids creating, altering or FK-referencing objects in `auth`, not reading them | V: `specs/1-mvp/003-api-sync/data-model.md:106-107` |

**Decision:** the report reads `SELECT id FROM auth.users WHERE lower(email) =
lower($1)` over its existing database connection. This needs no Supabase secret
key in the report and no HTTP client. Tests create a stand-in `auth.users`
table in the test database, never through a goose migration.
