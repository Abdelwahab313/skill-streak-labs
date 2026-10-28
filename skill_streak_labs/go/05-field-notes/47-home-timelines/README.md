# Building Home Timelines

Full notes: [NOTES.md](NOTES.md)

_Field Note · Distributed Systems, Caching · ~40 min_

## What it covers
"Design Twitter's home feed" is really a fan-out question. Do you precompute each follower's feed whenever someone posts (fan-out on write), or assemble it when the user reads (fan-out on read)? Every real feed is a hybrid, and celebrity accounts are the reason.

## Core ideas to own
- Fan-out on write (push):
  - On each post, append the post ID to every follower's feed cache (a capped Redis sorted set or list, for example the last 800).
  - Reads are O(1). Writes cost O(followers).
- Fan-out on read (pull): at read time, merge recent posts from everyone the user follows. Reads cost O(followees). Good for inactive users.
- Hybrid:
  - Push for normal accounts.
  - Pull for celebrities (followers above a threshold), merged in at read time.
  - Skip push to inactive users and rebuild their feed lazily.
- Feeds store IDs only. Hydrate posts and authors with a cache multi-get.
- Fan-out runs async through queue workers, so feeds are eventually consistent. Merge the user's own recent posts in to give read-your-writes.
- Ranking: candidate generation, then a ranking model. Paginate with a cursor (score/ID), never an offset.
- Deletes, blocks and privacy changes: filter at read time, because copies already sit in many inboxes.
- Feed caches are derived data, rebuildable from the follow graph and posts.

## Classic traps interviewers probe
- Pushing a celebrity post into 100M inboxes synchronously.
- Offset pagination on a changing feed, causing duplicates and gaps.
- Storing full post bodies in every inbox.
- No plan for unfollow or deleted posts.

## How to test your understanding here
1. Self-quiz
   1. When does pull beat push?
   2. How do you choose the celebrity threshold?
   3. Why paginate with a cursor?
   4. A post is deleted after fan-out. How do readers stop seeing it?
   5. How does the author see their own post immediately?
   <details><summary>Answers</summary>

   1. For authors with huge follower counts, and for followers who rarely read.
   2. Measure write amplification against read merge cost. Pick the follower count where the push cost per post exceeds what pulling costs on reads, and tune it from metrics.
   3. New items shift offsets, giving duplicates and skips. A cursor anchors on a stable sort key.
   4. A read-time tombstone filter during hydration, plus lazy cleanup.
   5. Merge the author's own recent posts into their feed at read time.
   </details>
2. Hands-on: Go simulation (stdlib, seeded) with a power-law follow graph (10k users; one account with ~5k followers, five with ~1.1k, the Zipf tail capped at 900 followers).
   - Measure feed writes per post and post reads per feed load under pure push, pure pull, and a hybrid with threshold 1000.
   - Use Redis `ZADD` plus `ZREMRANGEBYRANK` to cap inboxes.
   - Expect the hybrid to remove the write spikes (max 900 writes per post instead of ~4,900) while reads stay bounded (mean 2, max 6 per load).

## Links to practice items
- Incident Drills: The Order That Shows Up Twice
- Review Room: Show recent orders on the profile page
- Field Notes: Caching at Scale (37); Message Queues and Delivery Guarantees (08)
