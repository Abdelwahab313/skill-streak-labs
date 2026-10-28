# Messaging Apps at Scale

Full notes: [NOTES.md](NOTES.md)

_Field Note · Realtime, Distributed Systems · ~45 min_

## What it covers
Chat looks trivial until you meet the hard parts:
- millions of persistent connections;
- presence that is always slightly wrong;
- ordering that must hold per conversation across several devices;
- reconnect storms.

## Core ideas to own
- Flow: client → connection gateway → message service. The message service persists first, then routes to recipients' gateways via the session registry. Offline recipients get a push notification.
- Ordering:
  - The server assigns a per-conversation sequence number from a single writer per conversation (partition by `conversation_id`).
  - Clients render by sequence, never by client timestamp.
- Idempotent send: the client generates a message ID, and the server dedups on retry. Acks are separate states: sent (server stored), delivered, read.
- Multi-device sync: each device keeps its last-seen sequence per conversation. On reconnect it fetches the gap, which is also how missed messages get filled.
- Storage: partition by `conversation_id`, cluster by sequence (a wide-column store fits). Huge groups create hot partitions; bucket by time.
- Fan-out: small groups write to each member's inbox. Large channels are read from the channel log.
- Presence:
  - Heartbeats with a TTL. Eventually consistent by nature.
  - Fan presence out only to subscribed, visible contacts, and batch or throttle updates.
- Reconnect storms: jittered backoff, resume tokens, and spare gateway capacity.
- End-to-end encryption means the server can't index or search content. It changes the design of search and moderation.

## Classic traps interviewers probe
- Ordering by client clock.
- No dedup, so a retry shows the message twice.
- Broadcasting presence to every friend on every change.
- Unread counters updated with races (use per-user read cursors instead).

## How to test your understanding here
1. Self-quiz
   1. Who assigns order, and why there?
   2. How does a phone that was offline for 2 hours catch up?
   3. How do you avoid duplicate messages on flaky networks?
   4. Why is presence eventually consistent, and how do you bound its cost?
   5. How do you compute unread count cheaply?
   <details><summary>Answers</summary>

   1. The server, per conversation, from a single writer. That gives one total order all devices agree on.
   2. It sends `last_seq` per conversation and the server returns messages after it, paginated.
   3. A client-generated message ID with a unique constraint or dedup cache server-side. The retry returns the original ack.
   4. Heartbeats arrive late and connections die silently. Bound the cost by fanning out only to active viewers, batching updates, and using a TTL.
   5. `latest_seq - read_cursor_seq` per conversation.
   </details>
2. Hands-on: `node lab/chat-seq.ts`, an in-memory server that assigns per-conversation sequence numbers behind a per-conversation promise queue (the async mutex).
   - 3 simulated clients send 1000 messages with random delays, drops and retries, each carrying a client message ID.
   - Assert all clients end with an identical ordered list and no duplicates.
   - Remove the dedup: duplicates appear. Remove the queue: seqs collide across the `await` even though Node is single-threaded.

## Links to practice items
- Blueprints: Multi-Channel Messaging Platform
- Field Notes: Millions of Open Connections (34); Push Delivery Pipelines (43); Wide-Column Stores (40)
