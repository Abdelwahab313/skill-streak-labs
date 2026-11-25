# Let support issue partial refunds via API: Node.js angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Files changed

- `pr/handler.ts`: domain types, caller helpers, and the refund handler.
- `pr/memory.ts`: in-memory store.
- `pr/handler.test.ts`: author tests.

## Run

Run `node --test "01-review-room/08-*/**/*.test.ts"` from `skill_streak_labs/node/`.

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

**refunds: POST /charges/:id/refunds**
> Customer service has been processing partial refunds by hand in the PSP dashboard: slow, error-prone, and with no record on our side of who did what. This PR exposes `POST /charges/:id/refunds` so the support tool can call it directly. It validates that the amount fits in the remaining refundable balance, calls the PSP, and stores a refund record with its status. PSP failures are stored as failed refunds and surfaced to the agent with the PSP's message, so they know what to tell the customer. Tests cover the happy path and the over-refund guard. Reviewing for correctness before support starts using it Monday.
- **payments-api** (Node.js 22, TypeScript, `node:http`). The support tool is a React SPA used by 140 agents, including outsourced vendors. The same API serves merchant dashboards: merchants authenticate with the same middleware and get role `merchant_admin`.
- Assume the auth middleware records the `Caller` correctly via `withCaller`.
