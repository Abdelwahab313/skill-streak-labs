---
title: Skill-gap research — what working engineers keep sharp that we do not cover
status: research, 2026-09-28
---

# Skill-gap research (2026-09-28)

Scope: the 15 current tracks (`content/TRACKS.md`) vs. demand signals. Numbers
were read from the cited pages on 2026-09-28. Stack Overflow 2026 is **not
published** (survey opened 2026-06-23 per
https://stackoverflow.blog/2026/06/23/the-2026-developer-survey-is-now-open-for-human-developers-only/),
so the 2025 edition is used. "SO-pro" = professional developers on
https://survey.stackoverflow.co/2025/technology. "Octoverse" =
https://github.blog/news-insights/octoverse/octoverse-a-new-developer-joins-github-every-second-as-ai-leads-typescript-to-1/.
"JetBrains" = 24,534 respondents, Apr–Jun 2025, primary-language shares as
quoted by https://www.infoworld.com/article/4077352/85-of-developers-use-ai-regularly-jetbrains-survey.html.

## Ranked table (top 10)

| # | Skill | Evidence | Overlap | Verifiable | Recommendation |
| --- | --- | --- | --- | --- | --- |
| 1 | **SQL (cross-engine)** | SO-pro 61.3% use SQL, #3 language; MySQL 39.6%, SQLite 36.9%, SQL Server 30.9%. Lightcast lists SQL in software-developer top skills, 570,000 US postings (https://lightcast.io/resources/blog/top-jobs-to-watch-2025) | partial: `postgres` is admin/ops-heavy, not query craft | yes: SQL standard + runnable on pinned PG 17/SQLite 3 | Add `sql` (query craft, windows, joins, isolation) — largest gap |
| 2 | **Python** | SO-pro 54.8%; Octoverse 2.6M contributors, +48% YoY; JetBrains #1 primary language 35% | none | yes: docs.python.org, pin 3.13 | Add; was the original launch track in `docs/idea.md` |
| 3 | **TypeScript / JavaScript** | SO-pro JS 68.8% (#1), TS 48.8%; Octoverse TS #1 at 2,636,006 monthly contributors, +66.6% | partial: `nestjs`, `frontend-engineering` assume it but never test the language | yes: TS handbook, ECMA-262, pin TS 5.x / Node 22 | Add `typescript` language track |
| 4 | **Docker / containers** | SO-pro 73.8% (highest of all infra tools); Octoverse 1.9M repos with Dockerfiles, +120% YoY | partial: `kubernetes` presumes images exist | yes: docs.docker.com, OCI spec, runnable | Add; cheap, every K8s learner needs it first |
| 5 | **AppSec / OWASP** | CyberSeek 514,359 US cyber postings in 12 months, +12% (https://www.nist.gov/news-events/news/2025/06/new-cyberseek-updates-reveal-57000-increase-cybersecurity-job-openings); Octoverse: Broken Access Control now top CodeQL alert, 151k+ repos, +172% (single-sourced, search snippet) | partial: `aws-cloud` security 30%, `agentic` prompt-injection | mostly: OWASP Top 10, CWE, RFCs; exploits runnable in a sandbox | Add, scoped to web appsec |
| 6 | **Terraform / IaC** | SO-pro 18.7%; Octoverse HCL in top-10 languages; cert TA-004 live since 2026-01, pinned Terraform 1.12 (https://developer.hashicorp.com/terraform/tutorials/certification-004/associate-study-004). HashiCorp publishes no holder count | none (`aws-cloud` is CLF-C02) | yes: exam blueprint + runnable `terraform plan` | Add; `idea.md` names Terraform Associate preppers as a payer persona |
| 7 | **Java / Spring** | JetBrains #2 primary 33%; SO-pro Java 29.6%, Spring Boot 15.6%; Octoverse Java +20.73% | none | yes: JLS, pin Java 21 LTS | Second wave; enterprise audience differs from current DevOps/Go buyer |
| 8 | **React** | SO-pro 46.9% (single-sourced; JetBrains JS page 404s) | partial: `frontend-engineering` is framework-neutral | yes: react.dev, pin 19 | Add after `frontend-engineering` proves demand |
| 9 | **CI/CD (GitHub Actions)** | Octoverse 11.5B Actions minutes in public repos, +35% (https://github.blog/news-insights/octoverse/what-986-million-code-pushes-say-about-the-developer-workflow-in-2025/); CNCF 2025 survey: 58% of "innovators" use GitOps extensively (https://www.cncf.io/announcements/2026/01/20/kubernetes-established-as-the-de-facto-operating-system-for-ai-as-production-use-hits-82-in-2025-cncf-annual-cloud-native-survey/) | partial: `sre` release safety | yes: docs.github.com, workflows runnable | Medium; could merge with Docker |
| 10 | **Observability (OTel / Prometheus)** | CNCF: OpenTelemetry 2nd-highest-velocity project, 24,000+ contributors (same URL); PCA and OTCA certs exist (https://www.cncf.io/training/certification/) | partial: `sre` alerting/SLOs, `kubernetes` troubleshooting | yes: OTel spec, PromQL runnable | Medium; only after `sre` ships |

Cert persona check: AWS reports "more than 1.42 million active AWS
Certifications and 1.05 million unique AWS Certified individuals", Jan 2025
(https://aws.amazon.com/certification/).

Interview signal: interviewing.io survey (67 responses, edited 2025-10-08) —
"Of the 52 respondents from FAANG, ZERO said that their company has moved away
from algorithmic questions"; 50% of FAANG interviewers expect a return to
in-person (https://interviewing.io/blog/how-is-ai-changing-interview-processes-not-much-and-a-whole-lot).
Covered by `algorithms` + `system-design`.

Hiring context: Indeed Hiring Lab (2026-07-08) — 71% of the May-2025→May-2026
software-development posting increase came from senior roles, 37% from
AI-titled jobs; postings still 27.5% below pre-pandemic
(https://hiringlab.indeed.com/2026/07/08/ai-and-job-postings-from-destruction-to-creation/).
Supports the senior-retention thesis.

## Do not add (now)

- **Networking fundamentals** — no survey or posting number found; partly in
  `linux` (networking pillar) and `kubernetes` (networking 20%).
- **C#/.NET** (SO-pro 29.9%, Octoverse +22.22%) and **Azure/GCP** (SO-pro
  27.2% / 24.3%; JetBrains 22% / 22%) — real demand, wrong buyer for the
  current AWS/Go/K8s persona. Park behind Java.
- **Redis** (SO-pro 30.7%, single-sourced) — `system-design` caching covers
  the decisions. **MongoDB** (24.3%) — below SQL Server.
- **Git** — SO 2022: 93% use Git (https://stackoverflow.blog/2023/01/09/beyond-git-the-other-version-control-systems-developers-use/);
  daily use means no decay, which is the product's whole premise.
- **Kafka/streaming**, **distributed systems/consensus** — `data-intensive`
  chapters cover both; add lessons there, not tracks.
- **Mobile** (Swift 5.7%, Kotlin 11.5% SO-pro), **GraphQL** (no number found),
  **data engineering / Spark / dbt**, **MLOps** — only third-party summaries
  cite demand; fails the primary-source rule.
- **Testing practices**, **soft skills** — no runnable pinned spec to verify
  against; keep testing inside the scenario tracks.

## Sources I could not open or verify

- Stack Overflow 2026 results — not published.
- CNCF Annual Report 2025 page shows no certification counts; the "291,000
  CKA enrollments (2025)" figure appeared only in a search snippet. The report
  page and DevOpsCube confirm only "250,000" for 2024
  (https://devopscube.com/best-kubernetes-certifications/, third-party).
- HashiCorp — no published Terraform Associate holder count anywhere.
- JetBrains per-language and database pages (`/javascript` returned 404);
  shares taken from InfoWorld's quotation of the report.
- Google "How we hire" page — content not readable via fetch.
