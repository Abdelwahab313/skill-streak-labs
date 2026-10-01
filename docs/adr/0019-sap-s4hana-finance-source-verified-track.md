---
status: accepted
---

# Add `sap-s4hana-finance` as a source-verified functional track, held out until an SAP expert signs it off

The owner wants SAP for its market size and as an outreach channel to consultancies (a natural team payer). A grill on 2026-10-01 chose functional consultants over SAP developers, and S/4HANA Finance as the first skill: one track per module area, Finance first, Sourcing & Procurement and Sales later, each with its own short grill. The owner delegated the remaining choices (edition, shape, domains) to the agent; they are marked below.

Finance configuration cannot be run on the authoring host, so this track breaks the verify-by-running rule every other track keeps. Its replacement: every fact cites a public SAP page opened on the authoring date (help.sap.com product docs, learning.sap.com learning journeys; a second independent source where one exists), every lesson passes a cold re-key, and the track stays `held` until a certified SAP Finance consultant has signed off every lesson. On 2026-10-01 help.sap.com (S/4HANA on-premise and Cloud) and learning.sap.com returned HTTP 200 without login; whether full articles read without an S-user is **assumed** and is checked by the first pilot author. SAP Notes and other S-user content are not sources.

Pin: **SAP S/4HANA 2025 (Private Edition / on-premise)**, released 2025-10-08, FPS01 current (What's New dated 2026-02-25). It is where most functional consultant work happens (ECC migrations, RISE projects, IMG configuration; **assumed**) and it releases slowly. Items that differ in Public Edition (2608 current, six-month cycle) are tagged; a Public Edition domain is a later decision.

Shape (agent's call): schema-1 tool track, plain `### Why not`, launch formats only (fits: `mcq`, `what-breaks`, `order-steps` for process sequences, `command-recall` for transaction codes and Fiori app names, `cloze-config` for configuration values). Domains and weights are editorial (**assumed**): `financial-accounting-core` 22 · `payables-receivables` 20 · `period-end-close` 14 · `enterprise-structure-config` 14 · `asset-accounting` 12 · `controlling-basics` 12 · `integration-and-migration` 6. Target 24 lessons (L1 5 · L2 7 · L3 7 · L4 3 · BR 2); three pilots first (L1 Universal Journal and ledgers, L2 automatic payment run, L3 period-end close), owner review, then fan-out only once a reviewer is engaged.

## Considered Options

- **SAP developers (CAP, UI5, ABAP Cloud).** Same audience as the engineering tracks and runnable, but not the market the owner is after.
- **Hands-on verification in an S/4HANA trial or SAP CAL appliance.** Closest to running, but cloud cost, setup skill and expiring trials.
- **Docs only, no expert.** Cheapest; nothing catches a stale or misread page, the failure cold re-keys keep finding.
- **Public Edition 2608 pin.** Growing, but a six-month re-verification cycle and a different configuration model (SSCUI, not IMG).
- **One cross-module business-process track.** Broader, shallow for the module specialists who pay.

## Consequences

- **Never mirror, paraphrase or reconstruct SAP certification exam or sample items**; they are proprietary and under candidate NDA. Cite and link SAP pages; never copy course text. Error messages are quoted only verbatim from a source.
- The owner must find one or two certified S/4HANA Finance consultants as reviewers (paid or traded for outreach) before fan-out; that contact is also the first B2B conversation.
- `verified` on an SAP question means source-verified and re-keyed, not run; the track-level `held` flag carries the expert gate, so the bank schema does not change.
