# Short Links Service

_Blueprint · generic · mid · 7 parts · 60 min_

## Prompt as the interviewer says it
"We want our own link shortener, something like bit.ly. Someone pastes a long URL and gets a short link back. Anyone who opens the short link lands on the original page. Design it."

## Facts the interviewer reveals only if asked
| If you ask about… | The interviewer says |
|---|---|
| Who creates links | Anonymous visitors (rate-limited) and logged-in accounts; marketing teams also use a REST API. |
| New links per month | 100 million. |
| Redirect volume | About 100 redirects for every link created. |
| Traffic skew | The top 1% of links get about 50% of all redirects. |
| Link lifetime | 5 years by default; accounts can set an earlier expiry. |
| Long URL size | Up to 2,048 characters; average about 500 bytes. |
| Custom aliases | Accounts only, 4–30 characters, first come first served, globally unique. |
| Editing a link | Anonymous links never change. Accounts can change the destination at any time. |
| Redirect latency | p99 under 50 ms measured at the user's nearest region. |
| Create latency | p99 under 300 ms. |
| Availability | Redirects 99.99%; link creation 99.9%. |
| Users' locations | Global; about 60% North America and Europe. |
| Analytics | Per-link click counts, visible within 1 minute, accurate to about ±1%. No raw per-click export in v1. |
| Abuse | Trust & Safety must be able to disable a phishing link everywhere within 5 minutes. |
| Same long URL twice | Product doesn't care whether it gets the same code; your call, justify it. |

## The 7 parts
| Part | Minutes | What you must produce |
|---|---|---|
| 1. Requirements | 5 | Functional list, non-functional list with numbers, explicit out-of-scope list. |
| 2. Estimation | 5 | Write and read QPS (average and peak), storage over the retention period, cache size for the hot set. |
| 3. API | 5 | Create, redirect, and analytics endpoints with methods, status codes, and auth. |
| 4. Data model | 7 | Tables or keyspaces, keys, indexes, and the read path for a redirect. |
| 5. High-level design | 13 | One diagram covering create, redirect, and analytics, with data stores named. |
| 6. Deep dive | 15 | The interviewer picks one: short-code generation, hot links, or the analytics pipeline. |
| 7. Failures & wrap-up | 10 | What breaks first, how you'd detect it, and what you would build next. |

## Curveballs
- A celebrity posts one of your links and it gets 1M redirects per second for 10 minutes. What happens, component by component?
- The node or service that hands out IDs crashes and restarts. Can two links ever get the same code?
- Trust & Safety disables a link, but users keep landing on the phishing page for 20 minutes. Where is the stale copy?
- An account changes a destination URL. How long until every user is sent to the new one, and why?
- The analytics store is down for an hour. Do redirects still work, and do the click counts recover?
- A whole region goes offline. What do users in that region see?

## Scoring rubric
- **Mid:** The design works end to end. The candidate gives the numbers when asked and picks a code scheme without collision bugs.
- **Senior:** Every major decision is traced back to a fact from the table. The candidate separates the redirect hot path from everything else and states the consistency each path needs. They raise failure modes before being asked.
- **Staff:** The candidate names the two or three choices that are hard to reverse (code space, redirect semantics, data ownership) and says what would make them revisit each. They keep the scope tight and talk about operating cost and abuse as first-class concerns.

## Practice protocol
1. Set a 60-minute timer. Read only the prompt, and cover the facts table.
2. Say each question out loud before you uncover its row. Note any facts you never asked for.
3. Draw on paper or in Excalidraw. Keep one diagram and evolve it rather than starting over.
4. Record yourself and check the clock at every part boundary.
5. Afterwards, grade yourself against the rubric, then read [README.md](README.md). Log gaps in `../../TRACKER.md`.
6. Next day: answer the curveballs cold, five minutes each.
