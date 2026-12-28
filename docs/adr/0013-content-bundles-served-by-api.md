# Content reaches clients as versioned bundles from the API

Until now content shipped inside the app as one 6.1 MB `content.json`
regenerated at publish (ADR-0010 decision 8), and 010 kept the API out of the
read path. A web client cannot carry a 6 MB asset before its first screen, so
on 2026-09-29 the user decided: the Go API serves the published bundle per
track and version, read from the 010 question bank; a client fetches the
bundles of the learner's active tracks, caches them by version, and runs the
loop offline from the cache. The web client uses this from its first release.
The mobile app keeps its bundled asset until it moves to the same endpoint in a
later feature, so there is one bundle contract and one publish.

Trade: the first session on a new install needs a network fetch of the chosen
tracks, and the API now has a read path that must be fast and cacheable. In
exchange there is one content pipeline for every client, and a content
publish no longer needs an app release to reach learners.

## Considered options

- Fetch the whole bundle once and cache it. Rejected: several seconds on
  mobile data before onboarding can even list tracks.
- Serve each daily session's cards from the API. Rejected: puts the network on
  the answer path and removes the offline loop on web.
- Web fetches, mobile keeps the asset forever. Rejected: two pipelines for one
  bank version drift.

## Consequences

- 001 FR-011 now reads "works offline once the active tracks' content is on
  the device".
- 010's "no runtime reads by the API" applies to authoring writes and to the
  app reading Postgres directly; the API's bundle endpoint is the one runtime
  reader, specified in `012-web-client`.
- The bundle contract (`001-daily-loop/contracts/content-bundle.md`) gains a
  per-track shape and keeps `bank_version`.
- Track map pages (016) may fetch a non-active track's bundle for display, or to
  rebuild XP. Sessions still use active tracks only.
