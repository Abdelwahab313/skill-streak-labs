# One Platform, Many Tenants

_Blueprint · distributed · senior · 7 parts · 60 min_

## Prompt as the interviewer says it
"We run a B2B SaaS product. Thousands of small companies use it, plus a few hundred big enterprises who keep asking for more isolation. Design the tenancy layer: how customers' data and traffic share, or don't share, the platform."

## Facts the interviewer reveals only if asked
| If you ask about… | The interviewer says |
|---|---|
| Product | Project management: projects, tasks, comments, attachments, search. |
| Tenants | 40,000 small tenants (up to 50 users each) and 300 enterprise tenants (up to 50,000 users each). |
| Data size | Small tenants average 2 GB. Enterprise tenants go up to 5 TB. |
| Traffic | 30,000 requests per second at peak. A single enterprise tenant can produce 30% of it. |
| Recent incident | Last quarter, one tenant's bulk export saturated a shared database and caused a 40-minute outage for everyone on it. |
| Enterprise isolation | 40 enterprise contracts require an option for a dedicated data store and customer-managed encryption keys. |
| Data residency | Tenants choose EU, US, or AU. Data must stay in the chosen region. |
| SLAs | 99.9% standard; 99.95% for enterprise. |
| Onboarding | A small tenant signs up self-serve and is usable in under 1 minute. |
| Moving tenants | We must be able to move a tenant between databases with under 5 minutes of write downtime. |
| Releases | Daily deploys. Some enterprises want changes rolled out to them last. |
| Compliance | SOC 2. Per-tenant audit logs kept 1 year. Tenant data deleted within 30 days of contract end. |
| Team | 60 engineers; a 6-person platform/ops team. |
| Cost target | Infrastructure for a small tenant must stay under $3/month. |

## The 7 parts
| Part | Minutes | What you must produce |
|---|---|---|
| 1. Requirements | 5 | Isolation needs per tenant class, residency, SLAs, operational constraints. |
| 2. Estimation | 5 | Total data, data per region, how many tenants fit per database, cost per small tenant. |
| 3. API | 5 | How a request carries tenant identity end to end; tenant admin/control-plane operations. |
| 4. Data model | 7 | Where tenant identity lives in the schema; tenant catalogue/routing table. |
| 5. High-level design | 13 | Control plane vs data plane, routing, the isolation tiers you offer, and regions. |
| 6. Deep dive | 15 | The interviewer picks one: noisy neighbours, tenant migration, or preventing cross-tenant data leaks. |
| 7. Failures & wrap-up | 10 | Blast radius of a bad deploy or migration; what you'd measure per tenant. |

## Curveballs
- A small tenant grows to 20,000 users in one month. What happens, and who notices first?
- A developer ships a query that forgets the tenant filter. What stops it from leaking data?
- An EU tenant is acquired and must move to AU. Walk through the move.
- A schema migration takes 6 hours on the biggest enterprise tenant. How do you release it?
- An enterprise asks for its own region, which you don't operate yet. What do you say and build?
- A departing tenant is under legal hold. How does that conflict with the 30-day deletion rule?

## Scoring rubric
- **Mid:** Adds a tenant ID column everywhere, filters on it, and mentions per-tenant rate limits.
- **Senior:** Offers more than one isolation tier and maps tenant classes to them using the cost and SLA facts. Names concrete defences against cross-tenant leaks and noisy neighbours, and explains how a tenant moves between tiers.
- **Staff:** Designs the control plane (catalogue, placement, migration, residency) as the product. Limits blast radius for deploys and incidents and keeps the 6-person ops team's load in mind. Is explicit about what not to offer.

## Practice protocol
1. Set a 60-minute timer. Read only the prompt, and cover the facts table.
2. Say each question out loud before you uncover its row.
3. Draw on paper or in Excalidraw. Keep one diagram and evolve it.
4. Record yourself and check the clock at every part boundary.
5. Afterwards, grade yourself against the rubric, then read [README.md](README.md). Log gaps in `../../TRACKER.md`.
6. Next day: answer the curveballs cold, five minutes each.
