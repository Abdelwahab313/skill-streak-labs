# Contract: Content Bundle

This is the interface between `scripts/bank_bundle.py` (the producer, run by
`bank.py publish`, 010) and the consumers: the mobile app's asset,
`packages/core`, and the API's per-track bundles for the web client (ADR-0013,
`specs/1-mvp/012-web-client/contracts/content-api.md`). The producer builds
from the bank's rows in one publish and writes both shapes only when the
invariants below hold.

## Shapes

A **bundle** is one UTF-8 JSON document, generated and not edited by hand:

```jsonc
{
  "version": "2026-09-27.a71d762",             // see "version" below
  "bank_version": "cs-20260929-1500-import",   // id of the last published change set (010)
  "tracks": ["go", "kubernetes", "..."],       // the tracks this document covers
  "lessons": [ /* Lesson, ordered by track, level, lesson ordinal */ ],
  "cards": [ /* Card, ordered by track, level, lesson ordinal, question number */ ]
}
```

Two documents carry this shape:

| Document | `tracks` | `lessons` and `cards` | `version` | Where |
| --- | --- | --- | --- | --- |
| **Full bundle** | every non-held track | every card and its lesson | build date + git short sha | `apps/mobile/assets/content.json`, committed by `publish` |
| **Track bundle** | exactly one slug | that track's lessons and cards, in the same order as in the full bundle | equals `bank_version` | `content.bundle.body` row, served by `GET /v1/content/{bank_version}/tracks/{slug}` |

Both are built from the same `build_bundle` call in the same publish
transaction, so the concatenation of the track bundles' `lessons` in track slug
order equals the full bundle's `lessons`, and the same holds for `cards`. `version` and `bank_version` are
opaque strings to the app; each review stores the `version` of the bundle it
was answered under (003 FR-010). A web client merges the track bundles of the
learner's active tracks into one in-memory bundle: `tracks` = the manifest's
list (every available track), `lessons` and `cards` = the concatenations.

The **manifest** (`GET /v1/content/manifest`) lists the current
`bank_version` and, per non-held track, `slug`, `cards`, `bytes` and
`sha256` of its track bundle; it is not a bundle and is not cached as one.

## Lesson

```jsonc
{
  "track": "kubernetes",
  "level": "L2",
  "lesson": 7,                          // lesson ordinal within (track, level)
  "title": "…",
  "domain": "networking"
}
```

A lesson with no card in the bundle has no entry.

## Card

```jsonc
{
  "id": "go-L1-03-slices-arrays-q07",
  "track": "go",                        // skill slug
  "level": "L1",                        // L1 | L2 | L3 | L4 | BR
  "lesson": 3,                          // lesson ordinal within (track, level)
  "q": 7,                               // question number
  "format": "mcq",                      // one of the 8 launch formats only
  "input": "options",                   // options | order | typed | reveal
  "difficulty": 3,                      // 1..5, authored
  "intent": ["learn", "refresh"],       // omitted when the question has none
  "title": "Counting into nothing",     // schema 2 only, else omitted
  "stem": [ /* Block */ ],
  "code": [ /* Block */ ],              // from Code / Config / Scenario, when present
  "options": [ [ /* Block */ ], ... ],  // input=options: exactly 4, A..D
  "steps": [ [ /* Block */ ], ... ],    // input=order: in the order the content lists them
  "answer": {
    "key": "B",                         // options: letter; order: "A, C, B, D"
    "accepted": ["popleft", "popleft()"], // typed only: whitespace-normalized strings
    "reveal": [ /* Block */ ]           // reveal and typed: the full Answer section, shown after
  },
  "why": [ /* Block */ ],
  "whyNot": [ /* Block */ ],            // when present
  "handle": [ /* Block */ ],            // schema 2, when present
  "deeper": [ /* Block */ ],            // Deeper, or Probe for BR
  "deeperKind": "deeper",               // deeper | probe
  "tradeoffs": [                        // scenario tracks only: one per option, A..D
    { "verdict": "fits", "text": [ /* Block */ ] }  // fits | wins when | breaks at
  ],
  "also": ["postgres-L3-07-locking-contention"]    // cross-listing lesson ids, when present
}
```

`tradeoffs` and `also` come only from the scenario tracks (backend-engineering,
frontend-engineering, sre), which are held out of the launch bundle until the
MVP checkpoint (ADR-0003). Held tracks are the `held` flag on the bank's
`track` rows.

## Block

Markdown is parsed at build time, so the app needs no markdown renderer:

```jsonc
{ "p": [ { "t": "text" }, { "c": "inline code" } ] }   // paragraph of spans
{ "code": "fenced block text", "lang": "go" }           // fenced block
{ "ul": [ [ /* spans */ ], ... ] }                       // bullet list
```

Other markdown (bold, links, tables) is flattened to text spans. The build fails
on any construct it can't map, so nothing is dropped silently.

## Mapping from `format` to `input`

| format | input |
| --- | --- |
| mcq, what-breaks, debug-snippet | options |
| predict-output with `### Options` | options |
| order-steps | order |
| fill-blank, cloze-config | typed |
| command-recall, predict-output without options | reveal |

## Invariants (checked by the build and by core tests)

- `cards.length` equals the number of verified questions in the 8 formats,
  plus verified questions in other formats that carry a `### Launch`
  rendition (content/SCHEMA.md "Launch rendition"). Such a card keeps the
  question's id and takes its `format` and fields from the rendition.
  (4,417 on 2026-09-29).
- Every `options` card has 4 options, and a key in A–D.
- Every `order` key is a permutation of the step letters.
- Every `typed` card has at least one `accepted` value, and grading that value
  returns pass (SC-002).
- Ids are unique.
- Every card's `(track, level, lesson)` has one `lessons` entry and every entry
  has at least one card.
