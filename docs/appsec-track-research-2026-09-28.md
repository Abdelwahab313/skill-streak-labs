# Application-security track: research and proof — 2026-09-28

Proposal for a defensive application-security track: teaching working developers to
recognise and fix vulnerabilities in the code they ship. Research and grooming only —
nothing under `content/`, `exports/` or `TRACKS.md` was touched, and per CLAUDE.md a
grill with the owner comes before any content is authored.

Every load-bearing claim below is marked **verified** (URL or command, opened or run on
the date given) or **assumed** (editorial). Research ran 2026-09-28 to 2026-09-29; dates
on individual claims say which. Demand anchor, **verified 2026-09-28**:
<https://www.nist.gov/news-events/news/2025/06/new-cyberseek-updates-reveal-57000-increase-cybersecurity-job-openings>
(CyberSeek via NIST: 514,359 US cybersecurity postings in 12 months, +12%).

---

## 1. Overlap map

Read 2026-09-28 by grepping every lesson under `content/` for 26 appsec concepts and
reading the stems of the eight closest lessons (`awk` over `### Stem`). What already
exists, and the angle a new track must not repeat:

| Existing lesson | What its stems already test (verified: stems read 2026-09-28) | Ruling for `appsec` |
| --- | --- | --- |
| `nestjs-L2-03-guards-authorization` | `CanActivate`, `@Roles` metadata merge order, class-vs-handler decorators, 401-vs-403, guard ordering | Framework mechanics. appsec tests *where the check belongs* and default-deny, not Nest's reflector |
| `nestjs-L3-05-passport-jwt` | Passport strategy wiring, `fromAuthHeaderAsBearerToken`, `ignoreExpiration` flip, strategy scope | Library wiring. appsec tests verification policy: algorithm allowlist, `kid`/`jku`, key separation |
| `nestjs-L3-08-security-hardening` | `enableCors()` default preflight, helmet 8 defaults, Throttler ttl/limit, `X-Forwarded-For` behind an LB | Nest API surface. appsec tests the origin-matching bug and the header's trust model, cross-listed |
| `nestjs-BR-02-auth-design-defense` | Token lifetime vs revocation, HS256 shared secret across services, `alg:none` pentest, bcrypt vs SHA-256, CSRF with `enableCsrfProtection()` | Closest neighbour. appsec keeps design-level auth thin and cross-lists; it owns the *code-level* token and cookie mechanics |
| `backend-engineering-L2-04-authn-authz-basics` | IDOR on `GET /invoices/1042`, token tampering, PII in tokens, audience confusion, client-credentials, token in a URL, 30-day sessions | Heaviest overlap by topic. It decides strategy under constraints; appsec spots and fixes the defect in a diff or a log |
| `backend-engineering-L3-06-rate-limiting-abuse` | Key design, fixed-window edges, cost weighting, `X-Forwarded-For` spoofing, credential stuffing, NAT collisions | appsec does not re-test rate limiting; it cross-lists for credential stuffing and resource exhaustion |
| `aws-cloud` security-compliance (9 lessons) | IAM policy evaluation, KMS, WAF SQLi/XSS rule groups, IMDSv2 `HttpTokens: required`, network security, incident response | Cloud controls. appsec stays inside the application: the SSRF in the fetcher, not the WAF rule in front of it |
| `postgres-L3-05-roles-privileges`, `postgres-L4-05-rls-audit` | Grants, `PUBLIC` defaults, RLS `USING`/`WITH CHECK`, `BYPASSRLS`, pgAudit | Database-side isolation. appsec tests the query the application writes and the tenant predicate it forgets |
| `kubernetes-L1-05-config-secrets`, `L2-05-rbac`, `L4-04-authn-authz-deep` | Secret encoding, ConfigMap reloads, RBAC verbs, cluster authn | Platform. appsec owns secrets *in application code, logs and git history* |
| `agentic-engineering` L1-06, L2-09, L3-06, L4-03, BR-03 | Prompt injection, tool least privilege, CSP for a chat UI, SSRF via OAuth discovery to `169.254.169.254`, sandboxing | Agent-specific threat model. appsec's SSRF item is the avatar fetcher, cross-listed to BR-03 |
| `algorithms-BR-03-worst-case-what-breaks` | `^(a+)+$` under a backtracking engine, hash flooding, 64 KB body cap | ReDoS as complexity. appsec frames it as an input-validation regex in a request path, cross-listed |
| `frontend-engineering-L4-03-error-monitoring` | CSP report-only, `Reporting-Endpoints`, `report-to` | Observability. appsec owns enforcing CSP and Trusted Types |

Concepts with **no coverage anywhere in the bank** (verified by grep, 2026-09-28):
open redirect, PKCE / `redirect_uri` matching, prototype pollution, XXE, zip-slip /
archive traversal, session fixation and rotation, mass assignment outside Nest's
`whitelist` option, secrets in git history, SBOM/lockfile and advisory reachability,
deserialization outside one passing mention in `system-design-L2-06-api-design`,
timing-safe comparison outside one MCP item, path traversal as an application defect.

**Ruling.** The gap is real and is about 70% of the proposed track. The rule the track
must live by: *a fact findable in one tool's docs belongs to that tool's track* —
cross-list with `also`, never duplicate (AUTHORING.md → "Scenario tracks", read
2026-09-28).

---

## 2. Blueprint — editions and versions verified

| Source | Edition / version | Status | Verified |
| --- | --- | --- | --- |
| OWASP Top 10 | **2025**, 8th installment, 10 categories `A01:2025`–`A10:2025` | `owasp.org/www-project-top-ten` says "The most current released version is the OWASP Top 10 2025"; neither the project page nor the intro carries a release date or an RC marker, and the repo was still committing site changes on 2026-09-24 | <https://top10.owasp.org/2025>, <https://owasp.org/www-project-top-ten/>, `gh api repos/OWASP/Top10/commits` — 2026-09-29 |
| OWASP ASVS | **5.0.0**, May 2025, released at Global AppSec EU Barcelona; 17 chapters V1–V17 | stable; a `latest` "bleeding edge" tag regenerates from master (last 2026-09-03) and is explicitly not for production use | <https://github.com/OWASP/ASVS>, `gh api repos/OWASP/ASVS/contents/5.0/en` — 2026-09-29 |
| OWASP API Security Top 10 | **2023**, `API1:2023`–`API10:2023` | current edition | <https://api-security.owasp.org/editions/2023/en/0x11-t10> — 2026-09-29 |
| CWE Top 25 | **2025 list**, page last updated 15 December 2025 (archive page) / 29 January 2026 (index) | current | <https://cwe.mitre.org/top25/archive/2025/2025_cwe_top25.html> — 2026-09-29 |
| MITRE CWE | catalogue **4.20** (page titles carry the version) | current | 39 CWE pages fetched, titles read — 2026-09-29 |
| OWASP Cheat Sheet Series | rolling, no version; markdown sources pulled from `master` | living document | raw.githubusercontent.com/OWASP/CheatSheetSeries — 2026-09-29 |
| GIAC GWEB | 18 objective areas, 75 questions, 3 hours, 68% pass | **publishes objectives, no weights** | <https://www.giac.org/certifications/certified-web-application-defender-gweb> — 2026-09-29 |
| ISC2 CSSLP | 8 domains **with weights**, outline effective 15 September 2023 | current; lifecycle-oriented, not code-oriented | <https://www.isc2.org/certifications/csslp/csslp-certification-exam-outline> — 2026-09-29 |
| PortSwigger BSCP | no published domain list or weights; offensive, Burp-tool-bound | not usable as a blueprint | <https://portswigger.net/web-security/certification> — 2026-09-29 |

**ASVS 5.0 chapters** (verified, file names in the repo): V1 Encoding and Sanitization ·
V2 Validation and Business Logic · V3 Web Frontend Security · V4 API and Web Service ·
V5 File Handling · V6 Authentication · V7 Session Management · V8 Authorization ·
V9 Self-contained Tokens · V10 OAuth and OIDC · V11 Cryptography · V12 Secure
Communication · V13 Configuration · V14 Data Protection · V15 Secure Coding and
Architecture · V16 Security Logging and Error Handling · V17 WebRTC.

**OWASP Top 10:2025 categories** (verified): A01 Broken Access Control · A02 Security
Misconfiguration · A03 Software Supply Chain Failures · A04 Cryptographic Failures ·
A05 Injection · A06 Insecure Design · A07 Authentication Failures · A08 Software or Data
Integrity Failures · A09 Security Logging and Alerting Failures · A10 Mishandling of
Exceptional Conditions.

Three edition facts that change what a track written today should contain
(verified 2026-09-29):

- **SSRF is inside A01 in 2025.** A01's background names CWE-200, CWE-201, **CWE-918
  SSRF** and CWE-352 CSRF. SSRF is no longer its own category.
- **A03 Software Supply Chain Failures** is new and is ranked third, above injection.
  Its prevention text is SBOM-centred: "Centrally generate and manage the Software Bill
  of Materials (SBOM) of your entire software", "Track not just your direct
  dependencies, but their (transitive) dependencies", "Deliberately choose which version
  of a dependency you use". Named scenarios include SolarWinds (2019) and the
  self-propagating npm worm Shai-Hulud (2025).
- **A10 Mishandling of Exceptional Conditions** is new: failing open vs failing closed,
  24 mapped CWEs, "if you are part way through a transaction of any kind, it is
  extremely important that you roll back every part of the transaction and start again
  (also known as failing closed)".

**Derived domain weights** — see §6. Every weight there is **assumed** (editorial):
no developer-facing appsec certification publishes weights (GWEB publishes objectives
without weights; CSSLP publishes weights but for a lifecycle-management syllabus, not
for code). The weights are anchored to the Top 10:2025 ranking and to the ASVS chapter
split, which is the most defensible available basis — the same position `backend-engineering`
already takes in TRACKS.md ("No certification blueprint exists; weights are editorial
(**assumed**)", verified `content/TRACKS.md:784-785`).

---

## 3. Source pools

"Allowed" means: usable in a question's `source:` field under AUTHORING rule 1 (primary
source, no blogs). "Seed" means: fine for finding a scenario, but the `source:` must be
the underlying spec or vendor doc.

| Pool | URL | What it seeds | Verified | Allowed as `source:` |
| --- | --- | --- | :---: | --- |
| GitHub Security Advisories | <https://github.com/advisories> | Real fixed-version diffs: affected range, patched version, severity, workaround. Reviewed advisories "contain information about the range of released package versions where the problem exists, and the earliest version where the problem was fixed" | yes (2026-09-29; three advisories opened, see below) | **Yes** for GitHub-reviewed advisories. Unreviewed (NVD mirror) entries: treat as NVD |
| NVD / CVE records | <https://services.nvd.nist.gov/rest/json/cves/2.0?cveId=…> | Canonical description, CWE mapping, CVSS | yes (API queried 2026-09-29; the HTML detail page returns nothing usable to a fetcher — use the API) | **Yes** |
| CISA KEV | <https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json> | "Is this exploited in the wild" for triage items. Catalogue 2026.09.27, **1,728 entries** | yes (feed downloaded 2026-09-29) | **Yes** |
| OWASP Cheat Sheet Series | <https://cheatsheetseries.owasp.org/> | Defensive mechanism + concrete parameters (Argon2id, SSRF allowlists, CSRF) | yes (28 sheets pulled from the repo, 2026-09-29) | **Yes** — OWASP flagship documentation |
| OWASP ASVS 5.0 | <https://github.com/OWASP/ASVS/tree/master/5.0/en> | Requirement text per chapter; domain skeleton | yes (2026-09-29) | **Yes** |
| RFC 9700 (OAuth 2.0 Security BCP, BCP 240, January 2025) | <https://www.rfc-editor.org/rfc/rfc9700.txt> | Redirect-URI exact matching, PKCE, open redirectors, mix-up | yes (full text, 2026-09-29) | **Yes** |
| RFC 8725 (JWT BCP) | <https://www.rfc-editor.org/rfc/rfc8725.txt> | Algorithm verification, `alg:none`, key/algorithm binding | yes (full text, 2026-09-29) | **Yes** |
| `draft-ietf-httpbis-rfc6265bis` | <https://datatracker.ietf.org/doc/draft-ietf-httpbis-rfc6265bis/> | Cookie semantics, `SameSite`, prefixes | yes (2026-09-29): **draft-22, 1 December 2025, in RFC Editor final review, not yet an RFC** | **Owner call.** A draft can change; recommend citing MDN for cookie behaviour and the draft only where MDN is silent |
| MDN Web Docs | developer.mozilla.org | `Set-Cookie`, CORS, CSP directives, `X-Forwarded-For`, Trusted Types | yes (5 pages, 2026-09-29) | **Yes** — already the precedent for `frontend-engineering` (AUTHORING.md: frontend "cites web.dev, MDN") |
| W3C CSP Level 3 | <https://www.w3.org/TR/CSP3/> | Exact algorithm text ("Does a source list allow all inline behavior for type?") | yes — **W3C Working Draft, 16 September 2026** | **Yes**, with the caveat that it is a WD; MDN is the friendlier cite for behaviour |
| WHATWG URL Standard | <https://url.spec.whatwg.org/> | Backslash-as-slash, IPv4 number parsing — the mechanism behind open-redirect and SSRF bypasses | yes (2026-09-29) | **Yes** |
| Framework security docs | Django <https://docs.djangoproject.com/en/stable/topics/security/> (6.1) · Rails <https://guides.rubyonrails.org/security.html> (8.1.4) · Express <https://expressjs.com/en/advanced/best-practice-security.html> · Spring advisories <https://spring.io/security> · Next.js advisories via GHSA | Per-framework defaults and the exact API that fixes a class of bug | yes (4 pages, 2026-09-29) | **Yes** |
| Language/runtime docs | Node `crypto` (v22.x), Python `tarfile`, Python `xml`, PEP 706, npm `audit`/`sbom`, GitHub docs (secret removal, push protection), go.dev/doc/security/vuln | Verified behaviour for code items | yes (8 pages, 2026-09-29) | **Yes** |
| First-party incident reports | Vercel on CVE-2025-29927 <https://vercel.com/blog/postmortem-on-next-js-middleware-bypass> · Okta AD/LDAP DelAuth <https://trust.okta.com/security-advisories/okta-ad-ldap-delegated-authentication-username/> · CircleCI 4 Jan 2023 <https://circleci.com/blog/jan-4-2023-incident-report/> · GitHub stolen OAuth tokens <https://github.blog/news-insights/company-news/security-alert-stolen-oauth-user-tokens/> · CISA alert on tj-actions <https://www.cisa.gov/news-events/alerts/2025/03/18/…> | The "never invent an incident" anchors | yes (5 reports, 2026-09-29) | **Yes** — first-party postmortems, which is what AUTHORING requires ("A real incident still needs its postmortem URL") |
| OWASP community attack pages | <https://community.owasp.org/attacks/Regular_expression_Denial_of_Service_-_ReDoS> | Evil-regex definition and patterns (`(a+)+$`, `([a-zA-Z]+)*$`, `(a\|aa)+$`, `(a\|a?)+$`) | yes (2026-09-29) | **Owner call.** Wiki-style, named individual authors, undated. Recommend: seed only; cite CWE-1333 or the runtime's own docs |
| **OWASP WSTG** | <https://owasp.org/www-project-web-security-testing-guide/> | Test procedures per vulnerability class; a ready-made checklist of "what a pentester finds in your app" | yes — **v4.2 stable, v5.0 in development**, OWASP flagship, CC-BY-SA | **Allowed, with a limit.** It is OWASP documentation, versioned and licensed like the cheat sheets — not a blog. But it is written for the tester, so its "how to test" text is not a defensive mechanism. Recommend: allowed as `source:` for *what a finding looks like*, never for *why the fix works* |
| **PortSwigger Web Security Academy** | <https://portswigger.net/web-security> | Vulnerability taxonomy, labs, and "How to prevent X" sections (verified present on the SQLi page: "You can prevent most instances of SQL injection using parameterized queries instead of string concatenation…") | yes (2026-09-29) | **Owner call; recommend seed only.** Reasoning: it is first-party vendor documentation by the Burp authors, not a blog — but (a) it is offensive-first and its pages carry working exploitation payloads (`' OR 1=1--`, `' UNION SELECT username, password FROM users--`), which sits badly with the content-safety rule in §5, and (b) every defensive claim it makes is available in a cheat sheet, RFC or MDN page that is a better `source:`. Nothing is lost by seed-only |

Rejected as sources: Snyk Learn, auth0 blog, Stack Exchange, vendor marketing pages,
and every "top 10 security tips" article — blogs, per AUTHORING rule 1.

---

## 4. Scenario catalogue

Thirty-four job moments a working developer actually hits. "Overlap" names the existing
lesson to cross-list with `also`, or `—` for none. All URLs verified 2026-09-29 unless
marked.

| # | Job moment | Level | Format | Overlap | Primary source |
| --- | --- | :---: | --- | --- | --- |
| 1 | PR review: a query built with an f-string; the "fix" escapes quotes | L1 | `predict-run` | — | cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html |
| 2 | Sort order comes from `?sort=`, which cannot be a bind parameter | L2 | `review-diff` | — | same (identifiers: "input validation or query redesign is the most appropriate defense") |
| 3 | Shell-out to a converter with a user filename | L2 | `debug-snippet` | linux | cwe.mitre.org/data/definitions/78.html |
| 4 | `GET /invoices/{id}` returns another tenant's invoice | L2 | `mcq` | backend-engineering-L2-04 | cheatsheetseries.owasp.org/cheatsheets/Insecure_Direct_Object_Reference_Prevention_Cheat_Sheet.html ("use complex identifiers as a defense-in-depth measure, but remember that access control is [essential]") |
| 5 | `PATCH /users/:id` lets a user set `role` | L2 | `fill-blank` | nestjs-L1-04 | guides.rubyonrails.org/action_controller_overview.html (`params.expect`, `ActiveModel::ForbiddenAttributesError`) |
| 6 | New controller ships with no guard; everything else has one | L2 | `what-breaks` | nestjs-L2-03 | api-security.owasp.org (API5:2023 Broken Function Level Authorization) |
| 7 | Avatar-URL fetcher reaches `169.254.169.254` via a hostname the attacker controls | L3 | `what-breaks` | agentic-BR-03, aws-cloud-L2-01 | cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html |
| 8 | Same fetcher follows a 302 to an internal host | L3 | `mcq` | — | same ("Disable the support for the following of the redirection in your web client") |
| 9 | JWT verified without an algorithm allowlist (RS256→HS256) | L3 | `debug-snippet` | nestjs-L3-05, nestjs-BR-02 | rfc-editor.org/rfc/rfc8725 §3.1 + GHSA-c2ff-88x2-x9pg (fast-jwt, CVE-2023-48223) |
| 10 | Verifier trusts `kid`/`jku` from the token | L3 | `mcq` | — | cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_Cheat_Sheet.html (`jwk`, `jku`, `x5u`, `x5c`, `kid` "Risk of untrusted key usage") |
| 11 | Session id survives login; a fixed cookie is reused | L3 | `order-steps` | — | guides.rubyonrails.org/security.html ("issue a new session identifier and declare the old one invalid after a successful login") |
| 12 | Password change leaves other sessions alive | L3 | `mcq` | — | docs.djangoproject.com/en/stable/topics/auth/default/ (`update_session_auth_hash` "rotates the session key so that a stolen session cookie will be invalidated") |
| 13 | CSRF: an export action reachable by GET, with `SameSite=Lax` | L2 | `mcq` | nestjs-BR-02 | cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html ("If any state-changing operation … is reachable via a GET request, SameSite=Lax will not stop it") |
| 14 | `Sec-Fetch-Site` check as the CSRF defence, no fallback | L4 | `what-breaks` | — | same ("a fallback … is a mandatory requirement") |
| 15 | CORS reflects `Origin` with credentials; the regex is unanchored | L2 | `read-the-output` | nestjs-L3-08 | developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS |
| 16 | Stored XSS through a Markdown renderer | L2 | `predict-run` | — | marked.js.org ("Marked does not sanitize the output HTML") + XSS Prevention cheat sheet (DOMPurify) |
| 17 | `javascript:` URL in a user-supplied link | L2 | `mcq` | — | cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html ("React cannot handle `javascript:` or `data:` URLs without specialized validation") |
| 18 | CSP ships with `'unsafe-inline'` beside a nonce | L3 | `mcq` | frontend-L4-03 | w3.org/TR/CSP3/ §6.7.3.2: a source list with a nonce-source or hash-source returns "Does Not Allow" for inline |
| 19 | Trusted Types to kill DOM-XSS sinks | L4 | `mcq` | — | developer.mozilla.org/en-US/docs/Web/API/Trusted_Types_API ("passing strings into injection sinks will result in a `TypeError`"; Baseline 2026) |
| 20 | Path traversal in a file download, "fixed" with a prefix check | L2 | `review-diff` | — | cwe.mitre.org/data/definitions/22.html |
| 21 | Zip-slip: import job extracts an uploaded archive | L3 | `version-shift` | — | docs.python.org/3.14/library/tarfile.html + peps.python.org/pep-0706 (3.12–3.13 `DeprecationWarning` + `fully_trusted`; 3.14 defaults to `data`) |
| 22 | Upload handler trusts the extension / `Content-Type` | L2 | `mcq` | — | cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html (double extensions `.jpg.php`, null bytes) |
| 23 | `pickle.loads` / `yaml.load` on a queue payload | L4 | `debug-snippet` | — | cheatsheetseries.owasp.org/cheatsheets/Deserialization_Cheat_Sheet.html |
| 24 | XXE in an XML import | L4 | `cloze-config` | — | docs.python.org/3.12/library/xml.html (defusedxml "recommended for any server code that parses untrusted XML data") |
| 25 | Open redirect in the post-login `?next=` | L2 | `predict-run` | — | rfc-editor.org/rfc/rfc9700 §4.11.1 ("Clients MUST NOT expose open redirectors") + url.spec.whatwg.org (backslash treated as slash) |
| 26 | `redirect_uri` matched by prefix, not exact string | L3 | `what-breaks` | — | rfc-editor.org/rfc/rfc9700 §2.1 ("authorization servers MUST utilize exact string matching except for port numbers in localhost redirection URIs of native apps") |
| 27 | Mobile client's auth code flow without PKCE | L3 | `mcq` | — | rfc-editor.org/rfc/rfc9700 §2.1.1 ("Public clients MUST use PKCE") |
| 28 | Password hashing choice and parameters | L2 | `cloze-config` | nestjs-BR-02 | cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html (Argon2id m=19456, t=2, p=1; bcrypt work factor ≥10 and 72-byte limit; PBKDF2-HMAC-SHA256 600,000) |
| 29 | Auth cache keyed on `bcrypt(userId+username+password)` | L4 | `what-breaks` | — | trust.okta.com advisory 1 Nov 2024 ("The Bcrypt algorithm was used to generate the cache key where we hash a combined string of userId + username + password"; username ≥52 chars) |
| 30 | A live credential is committed to a public repo | L3 | `order-steps` | kubernetes-L1-05 | docs.github.com … removing-sensitive-data-from-a-repository ("as a first step you need to revoke and/or rotate that secret") + push protection docs |
| 31 | Secrets land in request logs / error reports | L3 | `mcq` | frontend-L4-03 | cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html (access tokens on the never-log list; CR/LF sanitisation, CWE-117) |
| 32 | Advisory triage: is the vulnerable function reachable? | L3 | `mcq` | go-L3-08 | go.dev/doc/security/vuln ("only surfaces vulnerabilities that actually affect you, based on which functions in your code are transitively calling vulnerable functions") + docs.npmjs.com/cli/v10/commands/npm-audit |
| 33 | SBOM / lockfile: what shipped in Friday's build | L3 | `command-recall` | — | docs.npmjs.com/cli/v10/commands/npm-sbom (CycloneDX/SPDX, `--package-lock-only`) |
| 34 | A compromised CI action prints secrets into public logs | L4 | `order-steps` | — | GHSA-mrrh-fwg8-r2c3 / CVE-2025-30066 ("extracted secrets from the Runner Worker process memory and printed them in GitHub Actions logs") + the CISA alert |
| 35 | Rate-limit bypass by spoofing `X-Forwarded-For` | L3 | `mcq` | backend-L3-06, nestjs-L3-08 | developer.mozilla.org … /X-Forwarded-For ("Any security-related use … *must only* use IP addresses added by a trusted proxy") |
| 36 | Webhook signature compared with `==` | L4 | `debug-snippet` | — | nodejs.org/docs/latest-v22.x/api/crypto.html (`crypto.timingSafeEqual`, `TypeError` on unequal byte length) + cwe.mitre.org/data/definitions/208.html |
| 37 | TOCTOU: check the file, then open it | L4 | `what-breaks` | linux | cwe.mitre.org/data/definitions/367.html |
| 38 | ReDoS in a validation regex on a request path | L4 | `read-the-output` | algorithms-BR-03 | cwe.mitre.org/data/definitions/1333.html |
| 39 | Prototype pollution through a deep merge of a request body | L4 | `min-edit` | — | cheatsheetseries.owasp.org/cheatsheets/Prototype_Pollution_Prevention_Cheat_Sheet.html (`new Map()`, `Object.create(null)`, `--disable-proto=delete`) |
| 40 | A framework header bypasses the middleware your authz lives in | BR | `mcq` | — | GHSA-f82v-jwr5-mffw (CVE-2025-29927) + vercel.com postmortem ("Next.js uses an internal `x-middleware-subrequest` header to detect and prevent recursion") |
| 41 | Error handler fails open on a downstream timeout | BR | `what-breaks` | — | top10.owasp.org/2025/A10_2025-Mishandling_of_Exceptional_Conditions/ |
| 42 | Nothing alerts when authorization checks start failing | L4 | `order-steps` | sre-L3-03 | top10.owasp.org/2025/A09… + Logging cheat sheet |

(Rows are numbered to 42 because six job moments split cleanly into two items each;
34 distinct scenarios, 42 candidate cards.)

---

## 5. Engagement, format, and the content-safety rule

**Schema: recommend schema 2** (~20 items per lesson). Reasons, each checkable:
security items live or die on a real artifact, and schema 2 is where the artifact
formats are — `review-diff` (min. 2 at L3/L4), `read-the-output`, `compiler-says`,
`min-edit`, `tap-line`, plus the mandatory `### Verified-output` on every runnable item
(SCHEMA.md → "Schema 2"). The bank-wide framing audit
(`docs/real-world-framing-audit-2026-09-28.md`) measured **~26% job-moment stems at
L2/L3 against a 50% target**; a track authored at schema 2 with the stem rule applied
from the first item starts on the right side of that number instead of needing
enrichment later. Cost, stated plainly: ~20 items × 30 lessons = ~600 questions, and
the schema-2 quota table (hands-on ≥6, traps ≥3, `case-file` exactly 1, variant
families ≥4 per lesson) is the real work.

**`### Why not`, not `### Tradeoffs`.** `### Tradeoffs` is gated in
`scripts/validate_content.py:44` to `{backend-engineering, frontend-engineering, sre}`
(verified by reading the file, 2026-09-29): adding `appsec` to `SCENARIO_SKILLS` would
change a shipped validator and force *every* `mcq`/`what-breaks` item in the track into
the verdict grammar. That grammar suits "which strategy fits these constraints"; most
appsec items are "which defect is this", where one option is *wrong*, not
*situationally worse*. Recommend: `### Why not` as the default, and the four BR lessons
carry `### Probe`. If the owner wants verdict-style items, the cleanest route is a
`### Tradeoffs` section on BR items only — which needs a validator change and therefore
a decision (open question O4).

**Formats that carry a security card daily**, in the order I would lean on them:

1. `review-diff` — the single most job-shaped format here. A real advisory's fix is a
   ready-made diff, and "which line do you block" is literally the reviewer's job.
2. `read-the-output` — verbatim response headers, a log line, a scanner finding.
3. `debug-snippet` — the classic "what is the defect" over 8 lines of a handler.
4. `predict-run` with `### Verified-output` — the escaped-vs-parameterised proof; the
   output *is* the argument, and it cannot be hand-waved.
5. `min-edit` — "make the smallest change that stops it" forces the precise fix.
6. `order-steps` — incident sequences: secret rotation, session invalidation, advisory
   response. Ordering is where people actually get it wrong (rewrite-before-revoke).
7. `version-shift` — genuinely rich here: `tarfile` filters 3.12→3.14, `SameSite`
   defaults, jsonwebtoken 8→9, helmet 7→8.
8. `what-breaks` — the guard that looks right and fails on one input class.
9. `cloze-config` — one blank in a CSP header, an Argon2id parameter, a cookie
   attribute.

**Content-safety rule (to be copied into the track's TRACKS.md preamble and enforced in
review):**

> Every `appsec` item teaches detection or repair. A payload appears only at the
> smallest size needed to recognise the flaw in the learner's own code — `0 OR 1=1`,
> `../`, `alg: HS256`, `__proto__` — never a working exploit chain, never a
> shell-spawning gadget, never a bypass tuned for a named product's current release.
> Targets are always the learner's own service: a localhost reproduction, a diff, a log
> line from a fictional company. No item names a real third-party system as a target,
> and no item asks the learner to produce an attack. Reproductions run in throwaway
> containers with no network route off the host. Where a real incident is used, it is
> the vendor's own published postmortem, cited by URL.

---

## 6. Track proposal

**Id: `appsec`.** Chosen over `web-security` because: (a) the scope is broader than the
browser — token handling, dependency triage, CI integrity and log hygiene are in it, and
`web-security` invites "isn't this frontend?" confusion against the existing
`frontend-engineering` track; (b) it matches the job title and the team name a developer
actually deals with ("the appsec team left a comment on your PR"); (c) it is short,
which matters for ids that get typed into `also:` lists. **Assumed** — it is a naming
judgment, and the owner may prefer `web-security` for search-term reasons.

**Blurb (draft for TRACKS.md):**

> Finding and fixing the security defects in code you ship: the check that is missing,
> the input that is trusted, the token that verifies itself, the dependency that turned
> hostile. Defensive only — every item is a detection or a fix, never an exploit. Tool
> facts belong to the tool's track (`nestjs`, `postgres`, `aws-cloud`,
> `agentic-engineering`); this track cross-lists them with `also` and owns the
> application-level defect.

**Domains and weights** (weights **assumed**/editorial, anchored to the OWASP
Top 10:2025 ranking and the ASVS 5.0 chapter split, both verified 2026-09-29):

| Domain | Weight | Anchored to | Lessons |
| --- | :---: | --- | :---: |
| `access-control` | 20% | A01:2025 (rank 1, includes SSRF and CSRF); ASVS V8; API1/3/5:2023 | 6 |
| `browser-and-client` | 17% | ASVS V3 Web Frontend Security; A05 (XSS share); CWE-79 rank 1 in CWE Top 25 2025 | 6 |
| `input-and-injection` | 15% | A05:2025; ASVS V1, V2, V5; CWE-89/78/22/94 | 5 |
| `tokens-and-oauth` | 12% | ASVS V9, V10; RFC 9700, RFC 8725 | 3 |
| `secrets-and-crypto` | 11% | A04:2025; ASVS V11, V14 | 3 |
| `supply-chain` | 10% | A03:2025 (new, rank 3) | 3 |
| `authn-and-sessions` | 8% | A07:2025; ASVS V6, V7 | 2 |
| `logging-and-failure` | 7% | A09:2025 + A10:2025 (both new/renamed) | 2 |

**Version pins for runnable code** (every version below read from a command run
2026-09-29, never recalled):

| Pin | Value | Command |
| --- | --- | --- |
| Node | `22.23.3`, npm 10.9.9 | `docker run --rm node:22 node -v` |
| Express | `5.2.1` | `npm view express version` |
| Python | `3.12.14` (plus `3.14.7` for `version-shift` items) | `docker run --rm python:3.12 python -V` |
| Django / Flask | `6.1.1` / `3.1.3` | `pip index versions django\|flask` |
| jsonwebtoken / fast-jwt / jose | `9.0.3` / `6.3.3` / `6.2.12` | `npm view <pkg> version` |
| bcryptjs / pyca bcrypt / argon2-cffi / PyJWT | `3.0.3` / `5.0.0` / `25.1.0` / `2.15.1` | as above |
| helmet / cors / marked / dompurify | `8.3.0` / `2.8.6` / `18.0.14` / `3.4.16` | as above |
| Docker engine | `29.4.0` | `docker info` |

Proposed frontmatter pin string: `"Node 22.23.3, Express 5.2.1, Python 3.12.14 (code
items); concepts unpinned"` — the same shape `backend-engineering` uses.

**Lesson table** (TRACKS.md format, plus a cross-list column that would live in the
lessons' `also:` fields, not in the table):

| Lesson id | Title | Level | Track | Target Q | Status | Cross-list (`also`) |
| --- | --- | :---: | --- | :---: | --- | --- |
| appsec-L1-01-trust-boundaries-input | Trust boundaries and untrusted input | L1 | input-and-injection | 20 | planned | agentic-engineering-L1-06-untrusted-input-basics |
| appsec-L1-02-sql-and-command-injection | SQL and command injection | L1 | input-and-injection | 20 | planned | — |
| appsec-L1-03-where-the-check-goes | Where the access check goes | L1 | access-control | 20 | planned | backend-engineering-L2-04-authn-authz-basics |
| appsec-L1-04-session-cookies | Session cookies and their flags | L1 | authn-and-sessions | 20 | planned | — |
| appsec-L1-05-security-headers | Security headers that earn their place | L1 | browser-and-client | 20 | planned | nestjs-L3-08-security-hardening |
| appsec-L2-01-object-level-authorization | Object-level authorization | L2 | access-control | 20 | planned | backend-engineering-L2-04-authn-authz-basics |
| appsec-L2-02-mass-assignment | Mass assignment and property-level auth | L2 | access-control | 20 | planned | nestjs-L1-04-pipes-validation-basics |
| appsec-L2-03-xss-in-rendered-content | XSS through rendered content | L2 | browser-and-client | 20 | planned | — |
| appsec-L2-04-csrf-and-samesite | CSRF, SameSite and Fetch Metadata | L2 | browser-and-client | 20 | planned | nestjs-BR-02-auth-design-defense |
| appsec-L2-05-cors-and-origins | CORS and origin checks | L2 | browser-and-client | 20 | planned | nestjs-L3-08-security-hardening |
| appsec-L2-06-path-traversal-uploads | Path traversal and file uploads | L2 | input-and-injection | 20 | planned | — |
| appsec-L2-07-password-storage | Password storage | L2 | secrets-and-crypto | 20 | planned | nestjs-BR-02-auth-design-defense |
| appsec-L3-01-jwt-verification | Verifying JWTs | L3 | tokens-and-oauth | 20 | planned | nestjs-L3-05-passport-jwt |
| appsec-L3-02-oauth-redirects-pkce | OAuth redirects and PKCE | L3 | tokens-and-oauth | 20 | planned | — |
| appsec-L3-03-ssrf-and-egress | SSRF and egress control | L3 | access-control | 20 | planned | agentic-engineering-BR-03-agent-security-what-breaks |
| appsec-L3-04-secrets-in-code-and-logs | Secrets in code, logs and history | L3 | secrets-and-crypto | 20 | planned | kubernetes-L1-05-config-secrets |
| appsec-L3-05-dependency-advisories | Triaging dependency advisories | L3 | supply-chain | 20 | planned | go-L3-08-modules-versioning |
| appsec-L3-06-session-lifecycle | Session lifecycle: fixation, rotation, logout | L3 | authn-and-sessions | 20 | planned | — |
| appsec-L3-07-csp-and-trusted-types | CSP and Trusted Types | L3 | browser-and-client | 20 | planned | frontend-engineering-L4-03-error-monitoring |
| appsec-L3-08-tenant-isolation-in-queries | Tenant isolation in queries | L3 | access-control | 20 | planned | postgres-L4-05-rls-audit |
| appsec-L4-01-deserialization-parsers | Deserialization and parser attacks | L4 | input-and-injection | 20 | planned | — |
| appsec-L4-02-prototype-pollution | Prototype pollution and object merges | L4 | input-and-injection | 20 | planned | — |
| appsec-L4-03-resource-exhaustion | ReDoS and resource exhaustion | L4 | logging-and-failure | 20 | planned | algorithms-BR-03-worst-case-what-breaks |
| appsec-L4-04-crypto-misuse | Crypto misuse: comparison, randomness, key handling | L4 | secrets-and-crypto | 20 | planned | — |
| appsec-L4-05-build-and-ci-integrity | Build and CI integrity | L4 | supply-chain | 20 | planned | — |
| appsec-L4-06-logging-and-detection | Logging, alerting and detection gaps | L4 | logging-and-failure | 20 | planned | sre-L3-03-incident-triage |
| appsec-BR-01-access-control-design-defense | Access-control design: defend your choice | BR | access-control | 20 | planned | — |
| appsec-BR-02-browser-trust-defense | Browser trust boundaries: defend your choice | BR | browser-and-client | 20 | planned | nestjs-BR-02-auth-design-defense |
| appsec-BR-03-advisory-response-what-breaks | Advisory response: what breaks | BR | supply-chain | 20 | planned | — |
| appsec-BR-04-token-strategy-defense | Token strategy: defend your choice | BR | tokens-and-oauth | 20 | planned | nestjs-BR-02-auth-design-defense |

30 lessons. Target Q of 20 assumes schema 2 throughout (SCHEMA.md: schema-2 lessons hold
16–24 items, target 20); on schema 1 every row becomes 12, BR 10.

**Pilot recommendation.** Author three lessons first — `appsec-L2-06-path-traversal-uploads`,
`appsec-L3-01-jwt-verification` and `appsec-BR-03-advisory-response-what-breaks` — one
per difficulty shape, and re-key them cold before committing to the other 27. That is
the pattern `scenario-tracks` used (memory: "pilots before fan-out").

---

## 7. Twelve sample questions

All twelve are drafted in exact SCHEMA.md block format and **pass
`scripts/validate_content.py` with zero errors and zero warnings** (run 2026-09-29;
see the note below on how). They span L1→BR and nine formats: `predict-run`, `mcq`,
`review-diff`, `read-the-output`, `fill-blank`, `debug-snippet`, `what-breaks`,
`order-steps`, `min-edit`. Seven carry `### Verified-output` from a real local
reproduction. Keys land A×2, B×3, C×2, D×2 across the nine option items; the key is the
strictly longest option in 2 of 9 (22%, gate is 40%).

**How they were validated.** `validate_content.py` checks one lesson file whose
questions share one lesson id, so the twelve were placed in a single harness file,
`/tmp/ss-secres/appsec-L2-01-proof-samples.md`, with ids `…-q01`…`-q12`. The script
does refuse absolute paths outside the repo — not by design but by crash: `main()` calls
`p.relative_to(ROOT)` when printing a result line, which raises `ValueError` for
`/tmp/...` (verified 2026-09-29). Nothing was copied into `content/`; the check was run
by importing the module and calling `check_lesson(path)` directly, which is the same
code path the CLI uses. **If these ship, they get the real ids below and must be
re-validated in place.**

| Sample id | Intended lesson | Level | Format | Verified-output |
| --- | --- | :---: | --- | :---: |
| q01 | appsec-L1-02-sql-and-command-injection | L1 | predict-run | yes |
| q02 | appsec-L1-04-session-cookies | L1 | mcq | — |
| q03 | appsec-L2-06-path-traversal-uploads | L2 | review-diff | yes |
| q04 | appsec-L2-05-cors-and-origins | L2 | read-the-output | yes |
| q05 | appsec-L2-02-mass-assignment | L2 | fill-blank | — |
| q06 | appsec-L3-01-jwt-verification | L3 | debug-snippet | yes |
| q07 | appsec-L3-03-ssrf-and-egress | L3 | what-breaks | yes |
| q08 | appsec-L3-04-secrets-in-code-and-logs | L3 | order-steps | — |
| q09 | appsec-L4-02-prototype-pollution | L4 | min-edit | yes |
| q10 | appsec-L4-04-crypto-misuse | L4 | what-breaks | yes |
| q11 | appsec-BR-02-browser-trust-defense | BR | mcq (+ Probe) | — |
| q12 | appsec-BR-03-advisory-response-what-breaks | BR | mcq (+ Probe) | — |

Reproductions, all in throwaway containers named `ss-secres-*` with no traffic leaving
the host (`--network none` where the item allowed it; the two HTTP items bound
`127.0.0.1` *inside* the container and curled it from the same container):

| Item | Reproduction | Result |
| --- | --- | --- |
| q01 | sqlite3, concat vs escaped vs parameterised, payload `0 OR 1=1` | escaped returns all three rows including another tenant's; parameterised returns `[]` |
| q03 | Express 5.2.1 download route, three guard versions | prefix check without `path.sep` serves `/srv/exports-archive/payroll.csv`; with it, 403 |
| q04 | Express + cors 2.8.6, `origin: /example\.com$/`, four origins | `https://evilexample.com` is reflected with `Access-Control-Allow-Credentials: true` |
| q06 | fast-jwt 3.3.1 vs 3.3.2, RSA public key in PKCS#1 PEM, HS256-forged token | 3.3.1 accepts the forged admin token; 3.3.2 rejects the key |
| q07 | Node DNS lookup of three URLs, `--add-host avatars.attacker.test:169.254.169.254` | the decimal form normalises and is blocked; the attacker-controlled *name* passes the check and resolves to the metadata address |
| q09 | naive deep merge of `{"__proto__":{"isAdmin":true}}` | an unrelated `{}` reports `isAdmin: true`; the one-line key guard prints `undefined` |
| q10 | bcryptjs 3.0.3 with a 73-byte `userId+username` prefix | `compare()` returns `true` for the wrong password and for the empty password |

Two further reproductions ran but are not among the twelve (mechanisms banked for §4
rows 21, 25, 36): Python `tarfile` (3.12.14 extracts `../../escaped.txt` with a
`DeprecationWarning`; 3.14.7 raises `OutsideDestinationError`; `filter="data"` raises it
on 3.12 too); `new URL()` resolution showing `//evil.example` and `/\evil.example` both
leaving the site through a `startsWith('/')` check; and `crypto.timingSafeEqual`
throwing `ERR_CRYPTO_TIMING_SAFE_EQUAL_LENGTH` on unequal lengths. The `===`-vs-constant-time
*timing* was measured at ~11 ns/op for a first-character mismatch vs ~5 ns/op for a
last-character mismatch over 20M iterations — a real ordering, but far too noisy and
JIT-dependent to key a question on, so the crypto item keys on the length check instead.

## appsec-L2-01-proof-samples-q01

```yaml
id: appsec-L2-01-proof-samples-q01
format: predict-run
difficulty: 2
tags: [sql-injection, escaping, parameterised-query]
source: https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html
last-verified: 2026-09-29
status: draft
```

### Stem

A PR closes an injection report on the invoice lookup by doubling the
quotes in the id (`by_id_escaped`). QA then sends `id=0 OR 1=1` as
tenant 7. What does the `escaped:` line print?

### Code

```python
import sqlite3
db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE invoices (id INTEGER PRIMARY KEY, tenant_id INTEGER, total INTEGER);
INSERT INTO invoices VALUES (1, 7, 4000), (2, 7, 1200), (3, 9, 99000);
""")

def by_id_escaped(tenant, invoice_id):
    safe = str(invoice_id).replace("'", "''")
    sql = f"SELECT id, tenant_id, total FROM invoices WHERE tenant_id = {tenant} AND id = {safe}"
    return db.execute(sql).fetchall()

def by_id_param(tenant, invoice_id):
    sql = "SELECT id, tenant_id, total FROM invoices WHERE tenant_id = ? AND id = ?"
    return db.execute(sql, (tenant, invoice_id)).fetchall()

evil = "0 OR 1=1"
print("escaped:", by_id_escaped(7, evil))
print("param  :", by_id_param(7, evil))
```

### Options

- A) `escaped: []`, because doubling the quotes neutralises the payload before the statement runs
- B) `escaped: [(1, 7, 4000), (2, 7, 1200), (3, 9, 99000)]`
- C) `escaped: [(1, 7, 4000), (2, 7, 1200)]`, because the tenant filter survives the injected clause
- D) `escaped: sqlite3.OperationalError`, because the injected clause breaks the statement

### Answer

B

### Why

The payload carries no quote, so quote-doubling changes nothing: the
text lands in the statement as SQL. `tenant_id = 7 AND id = 0 OR 1=1`
groups as `(tenant_id = 7 AND id = 0) OR 1=1`, since `AND` binds tighter
than `OR`, and the trailing truth makes every row match — tenant 9's
invoice included. The parameterised call sends the same string as a
value, so it is compared to `id` and matches nothing. OWASP files
escaping under "STRONGLY DISCOURAGED".

### Why not

- A) Escaping only defends the string-literal boundary; a numeric slot has no quotes to escape.
- C) The tenant clause is still in the text, but the injected `OR` makes the whole predicate true.
- D) The result is valid SQL, which is what makes injection dangerous rather than noisy.

### Verified-output

```
escaped: [(1, 7, 4000), (2, 7, 1200), (3, 9, 99000)]
param  : []
```
docker python:3.12 (Python 3.12.14), sqlite3 stdlib

## appsec-L2-01-proof-samples-q02

```yaml
id: appsec-L2-01-proof-samples-q02
format: mcq
difficulty: 2
tags: [httponly, samesite, stored-xss]
source: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie
last-verified: 2026-09-29
status: draft
```

### Stem

A pentest report on your own app shows stored XSS in the comment
renderer. The session cookie is
`Set-Cookie: sid=...; Path=/; Secure; HttpOnly; SameSite=Lax`. What can
the injected script still do with that session?

### Options

- A) Read `sid` out of `document.cookie` and post the value to a server the attacker controls
- B) Nothing with the session: `HttpOnly` hides the cookie and `Secure` keeps it on HTTPS
- C) Nothing with the session: `SameSite=Lax` stops requests the script makes from carrying it
- D) Call your own endpoints from the page, with the browser attaching `sid` to each request

### Answer

D

### Why

`HttpOnly` removes the cookie from `document.cookie`; it does not stop
the browser from attaching it. Script injected into your own origin
makes same-site, same-origin requests, so `SameSite` never applies and
`Secure` is satisfied. The attacker acts as the user from inside the
page rather than stealing the value.

### Why not

- A) That is the theft `HttpOnly` blocks, and it is the reason people read the flag as a full fix.
- B) The flags protect the cookie's value, not the authority the browser grants to the page.
- C) `SameSite` classifies the site that initiated the request; here that site is yours.

## appsec-L2-01-proof-samples-q03

```yaml
id: appsec-L2-01-proof-samples-q03
format: review-diff
difficulty: 3
tags: [path-traversal, resolved-path, prefix-check]
source: https://cwe.mitre.org/data/definitions/22.html
last-verified: 2026-09-29
status: draft
```

### Stem

The PR answers a traversal report on the export download. One line must
be blocked before merge: which, and which comment names the real risk?

### Diff

```diff
--- a/routes/exports.js
+++ b/routes/exports.js
@@ -1,6 +1,10 @@
 const BASE = '/srv/exports';
 router.get('/download', async (req, res) => {
-  const file = path.join(BASE, req.query.name);
+  const file = path.resolve(BASE, req.query.name);
+  if (!file.startsWith(BASE)) {
+    return res.status(403).send('forbidden');
+  }
   res.type('text/plain').send(await fs.readFile(file, 'utf8'));
 });
```

### Comments

- A) line 7: `path.resolve` keeps a leading `/` in `name`, so an absolute path escapes the base entirely
- B) line 6: the old `path.join` already collapsed `..`, so this rewrite adds cost and changes nothing
- C) line 8: the prefix has no separator, so `/srv/exports-archive/payroll.csv` passes the check
- D) line 11: reading the file before the response is sent leaves the handler open to a race on deletion

### Answer

line 8, C

### Why

`resolve` does collapse `..`, so `../.env` is caught — but the guard
compares against the string `/srv/exports`, and every sibling whose name
starts with those characters shares that prefix. `../exports-archive/payroll.csv`
resolves to `/srv/exports-archive/payroll.csv`, which passes. Comparing
against `BASE + path.sep` (or `path.relative(BASE, file)` not starting
with `..`) closes it, as the run below shows.

### Why not

- A) `path.resolve(BASE, '/etc/passwd')` does return `/etc/passwd`, but that case is caught by this same prefix check; the sibling case is not.
- B) `join` collapses `..` after concatenating, which is exactly how `../.env` reached the reader before the change.
- D) A deleted file yields an error, not a disclosure; the finding under review is read access to other tenants' exports.

### Verified-output

```
v2 name=q3.csv -> q3 report for tenant 7
v2 name=../.env -> forbidden
v2 name=../exports-archive/payroll.csv -> tenant 9 payroll
v3 name=../exports-archive/payroll.csv -> forbidden
```
docker node:22 (v22.23.3), express 5.2.1; v2 is the PR, v3 adds `path.sep` to the prefix

## appsec-L2-01-proof-samples-q04

```yaml
id: appsec-L2-01-proof-samples-q04
format: read-the-output
difficulty: 3
tags: [cors, origin-reflection, credentials]
source: https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS
last-verified: 2026-09-29
status: draft
```

### Stem

To let preview deployments call the API, a PR sets
`cors({ origin: /example\.com$/, credentials: true })`. Four origins
were replayed against the running service. What does the output show?

### Output

```
Origin: https://app.example.com
  Access-Control-Allow-Origin: https://app.example.com
  Access-Control-Allow-Credentials: true
Origin: https://pr-88.preview.example.com
  Access-Control-Allow-Origin: https://pr-88.preview.example.com
  Access-Control-Allow-Credentials: true
Origin: https://evilexample.com
  Access-Control-Allow-Origin: https://evilexample.com
  Access-Control-Allow-Credentials: true
Origin: https://example.com.evil.test
  Access-Control-Allow-Credentials: true
```

### Options

- A) A page at `evilexample.com` can read authenticated responses, since the pattern matches on string end
- B) Nothing is wrong: `evilexample.com` is a subdomain of `example.com`, so the allowlist is behaving as written
- C) The last origin is the dangerous one, since it carries `Access-Control-Allow-Credentials` with no matching allow-origin
- D) The header set is safe in every case, because a browser refuses credentials whenever the origin is reflected

### Answer

A

### Why

The pattern is unanchored on the left, so it matches the *string* end
rather than a domain boundary: `evilexample.com` ends in `example.com`.
The reflected origin plus `Access-Control-Allow-Credentials: true` is
what lets the attacker's page read the response body of a
cookie-authenticated request. Matching a parsed origin against an
explicit list — or anchoring on `https://` and `.example.com` — is the
fix.

### Why not

- B) `evilexample.com` is a different registrable domain; a subdomain would be `x.example.com`, which the dot makes explicit.
- C) That response has no allow-origin header, so the browser blocks the read; the credentials header alone grants nothing.
- D) Browsers reject the wildcard with credentials, not a reflected concrete origin — reflection is what makes this pattern dangerous.

### Verified-output

```
Origin: https://evilexample.com
  Access-Control-Allow-Origin: https://evilexample.com
  Vary: Origin
  Access-Control-Allow-Credentials: true
```
docker node:22 (v22.23.3), express 5.2.1, cors 2.8.6, requests to 127.0.0.1 inside the container

## appsec-L2-01-proof-samples-q05

```yaml
id: appsec-L2-01-proof-samples-q05
format: fill-blank
difficulty: 2
tags: [mass-assignment, strong-parameters, dto]
source: https://guides.rubyonrails.org/action_controller_overview.html
last-verified: 2026-09-29
status: draft
```

### Stem

A `PATCH /users/:id` that accepts `params[:user]` wholesale let a
customer set `role` on their own account. Fill the blank so the update
takes only `name` and `email`.

### Code

```ruby
def update
  @user = User.find(params[:id])
  @user.update(user_params)
end

private

def user_params
  params.____(user: [:name, :email])
end
```

### Answer

`expect` (Rails 8; `require(:user).permit(:name, :email)` is the
pre-8 form and is also accepted)

### Why

Rails refuses mass assignment from raw params: an unpermitted hash
raises `ActiveModel::ForbiddenAttributesError`. `params.expect` both
requires the `:user` key and permits exactly the listed attributes,
returning 400 when the shape is wrong, so `role` never reaches the
model. The defence is an allowlist of bindable fields, not a check for
known-bad ones.

## appsec-L2-01-proof-samples-q06

```yaml
id: appsec-L2-01-proof-samples-q06
format: debug-snippet
difficulty: 4
tags: [jwt, algorithm-confusion, verification]
source: https://github.com/advisories/GHSA-c2ff-88x2-x9pg
last-verified: 2026-09-29
status: draft
also: [nestjs-BR-02-auth-design-defense]
```

### Stem

An advisory triage reproduces a forged admin token against the code
below, which verifies with the RSA public key the service publishes.
What is the defect?

### Code

```js
const { createVerifier } = require('fast-jwt');      // 3.3.1
const pubPem = fs.readFileSync('/etc/keys/jwt-pub.pem', 'utf8');
// -----BEGIN RSA PUBLIC KEY-----

const verify = createVerifier({ key: pubPem });
module.exports = (token) => verify(token);           // returns { sub, role }
```

### Options

- A) The key is read once at boot, so a rotated signing key keeps verifying tokens that should now be rejected
- B) The public key is readable by anyone, so any client can mint tokens that this verifier accepts as genuine
- C) The verifier takes the algorithm from the token, so a token headed `HS256` is checked with the public key as an HMAC secret
- D) The verifier skips expiry, so an old admin token stays valid long after the session that issued it ended

### Answer

C

### Why

With no `algorithms` option, the library picks the algorithm from the
token header. The attacker sends `alg: HS256` and signs with the
published public key bytes as the shared secret; verification recomputes
the same HMAC and passes. RFC 8725 states the caller must specify a
supported set of algorithms, and the library must use no others.
CVE-2023-48223 is the same bug one level down: fast-jwt's PEM matcher
recognised `BEGIN PUBLIC KEY` but not `BEGIN RSA PUBLIC KEY`, so the
RSA-formatted key fell through to the HMAC path.

### Why not

- A) Rotation matters, but the reproduction forges a token against the *current* key.
- B) A public key verifies signatures; it forges nothing until the verifier is willing to treat it as a secret.
- D) `fast-jwt` checks `exp` by default, and the forged token carries a fresh one anyway.

### Verified-output

```
fast-jwt 3.3.1 | -----BEGIN RSA PUBLIC KEY-----
createVerifier({ key })                         -> accepted {"sub":"42","role":"admin"}
createVerifier({ key, algorithms: ['RS256'] })  -> FAST_JWT_INVALID_KEY Invalid public key provided for algorithms RS256.
fast-jwt 3.3.2 | -----BEGIN RSA PUBLIC KEY-----
createVerifier({ key })                         -> FAST_JWT_INVALID_KEY Unsupported PEM public key.
```
docker node:22 (v22.23.3), fast-jwt 3.3.1 then 3.3.2, RSA-2048 key generated locally

## appsec-L2-01-proof-samples-q07

```yaml
id: appsec-L2-01-proof-samples-q07
format: what-breaks
difficulty: 4
tags: [ssrf, dns-resolution, metadata-service]
source: https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html
last-verified: 2026-09-29
status: draft
also: [agentic-engineering-BR-03-agent-security-what-breaks]
```

### Stem

The avatar importer fetches a URL the user supplies, behind the
hostname blocklist below. What breaks?

### Scenario

```
BLOCKED = ['169.254.169.254', 'localhost', '127.0.0.1', 'metadata.google.internal']
hostCheck(u) = !BLOCKED.includes(new URL(u).hostname)

http://169.254.169.254/latest/meta-data/   hostname=169.254.169.254   allowed=false
http://2852039166/latest/meta-data/        hostname=169.254.169.254   allowed=false
http://avatars.attacker.test/a.png         hostname=avatars.attacker.test  allowed=true  -> connects to 169.254.169.254
```

### Options

- A) Decimal and hexadecimal forms of the address slip past the list, because the parser leaves them as typed
- B) The check reads the hostname while the connection uses whatever that name resolves to, and a name can resolve anywhere
- C) The list omits the IPv6 metadata address, so an attacker reaches the same service over IPv6 instead
- D) Redirects are followed, so an allowed host can answer with a 302 that points the fetcher at the metadata service

### Answer

B

### Why

A name-based blocklist decides on text; the socket decides on the
resolved address. An attacker who controls a DNS zone points a
harmless-looking name at `169.254.169.254` and the fetcher connects
there with the instance's credentials in reach. OWASP's guidance is to
resolve first, validate every returned A and AAAA record, and re-check
after each redirect — with an allowlist of destinations rather than a
list of known-bad ones.

### Why not

- A) The WHATWG URL parser normalises `2852039166` to `169.254.169.254`, as the run shows, so that form is already caught.
- C) An IPv6 gap is real but is another entry on the same doomed list; the name indirection defeats the list however long it grows.
- D) Redirect-following is a second bypass worth closing, but here the very first request already lands on the metadata service.

### Verified-output

```
http://2852039166/latest/meta-data/          hostname=169.254.169.254      allowed=false  connects to 169.254.169.254
http://avatars.attacker.test/a.png           hostname=avatars.attacker.test allowed=true   connects to 169.254.169.254
```
docker node:22 (v22.23.3), `--network none --add-host avatars.attacker.test:169.254.169.254`; no packet leaves the container

## appsec-L2-01-proof-samples-q08

```yaml
id: appsec-L2-01-proof-samples-q08
format: order-steps
difficulty: 3
tags: [secret-leak, git-history, rotation]
source: https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository
last-verified: 2026-09-29
status: draft
```

### Stem

A live database password sits in a `.env` committed to your public
repository three weeks ago. Order the response.

### Steps

- A) Rewrite the history with `git-filter-repo` and force-push the cleaned branches
- B) Issue a new password, switch the running services to it, and disable the old one
- C) Ask support to purge cached views and pull-request references to the old commits
- D) Turn on push protection so the next copy of that secret is refused at the push
- E) Search the repository's forks and clones for the commit that still carries it

### Answer

B, A, E, C, D

### Why

Rewriting history first leaves the credential live for as long as the
rewrite takes, and the value is already in clones, forks, cached views
and anyone's `git log`. Revocation is what ends the exposure; the
rewrite, the fork sweep and the support request reduce what is left to
find. Push protection is the control that stops the next one, which is
why it lands after the incident rather than inside it.

## appsec-L2-01-proof-samples-q09

```yaml
id: appsec-L2-01-proof-samples-q09
format: min-edit
difficulty: 4
tags: [prototype-pollution, deep-merge, allowlist]
source: https://cheatsheetseries.owasp.org/cheatsheets/Prototype_Pollution_Prevention_Cheat_Sheet.html
last-verified: 2026-09-29
status: draft
```

### Stem

`PATCH /me/preferences` deep-merges the request body into defaults, and
after one request every later plain object reports `isAdmin: true`. Make
the smallest edit that stops it.

### Code

```js
function merge(target, source) {
  for (const key of Object.keys(source)) {
    if (typeof source[key] === 'object' && source[key] !== null) {
      if (typeof target[key] !== 'object') target[key] = {};
      merge(target[key], source[key]);
    } else {
      target[key] = source[key];
    }
  }
  return target;
}

const body = JSON.parse('{"theme":"dark","__proto__":{"isAdmin":true}}');
const prefs = merge({ theme: 'light' }, body);
const session = {};
console.log('prefs.theme      =', prefs.theme);
console.log('session.isAdmin  =', session.isAdmin);
console.log('own property?    =', Object.hasOwn(session, 'isAdmin'));
```

### Expected

```
prefs.theme      = dark
session.isAdmin  = undefined
own property?    = false
```

### Answer

Insert one line as the first statement of the loop body:
`if (key === '__proto__' || key === 'constructor') continue;`
(accepted: the same guard naming `__proto__`, `constructor` and
`prototype`, or an allowlist test such as
`if (!ALLOWED.has(key)) continue;`)

### Why

`JSON.parse` keeps `__proto__` as an own, enumerable key, so
`Object.keys` hands it to the merge; `target['__proto__']` reads
`Object.prototype`, and the recursion writes `isAdmin` onto it. Every
object that inherits from it then answers the lookup, which is why an
unrelated `session` object reports admin. Skipping the key at the loop
head — or merging into a `Map`, or an object made with
`Object.create(null)` — keeps the write inside the target.

### Verified-output

```
prefs.theme      = dark
session.isAdmin  = true
own property?    = false
```
docker node:22 (v22.23.3), before the edit; `node --disable-proto=delete` also prints `undefined`, which is defence in depth, not the fix

## appsec-L2-01-proof-samples-q10

```yaml
id: appsec-L2-01-proof-samples-q10
format: what-breaks
difficulty: 4
tags: [bcrypt, input-limit, credential-cache]
source: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
last-verified: 2026-09-29
status: draft
```

### Stem

An auth cache keys each successful login on
`bcrypt(userId + username + password)` and checks new logins with
`compare()`. Okta's advisory of 1 November 2024 describes this exact
construction. What breaks?

### Scenario

```
userId   = '00u1f3k2j1a7bq9xz4d6'                       (20 bytes)
username = 'ana.maria.fernandes-oliveira@finance.accounts.example'  (53 bytes)
key      = bcrypt(userId + username + 'correct-horse-battery', cost 10)

compare(userId + username + 'correct-horse-battery', key) -> ?
compare(userId + username + 'cowrong',               key) -> ?
compare(userId + username + '',                      key) -> ?
```

### Options

- A) Long usernames make the hash slow enough that the login path times out under a burst of attempts
- B) The prefix fills bcrypt's 72-byte input, so any password authenticates that user
- C) The cache key changes whenever the user edits their profile name, so every login misses and rehashes
- D) Two users who share a password collide on one cache entry, letting either reuse the other's session

### Answer

B

### Why

bcrypt takes at most 72 bytes of input; longer input is truncated by
most implementations, which is why OWASP tells you to cap the password
at 72 bytes. Here `userId + username` is already 73, so the password
contributes nothing to the hash and `compare()` returns true for any
password — including the empty one, as the run shows. Okta's advisory
names the same cache key and a username of 52 characters or more.

### Why not

- A) Cost 10 is unchanged by input length; bcrypt's work factor is set by rounds, not bytes.
- C) A changed username does change the key, but the finding is authentication with the wrong password, not a cache miss.
- D) The salt in each hash keeps equal passwords apart; truncation, not collision, is what admits the attacker.

### Verified-output

```
bcryptjs 3.0.3 | prefix bytes: 73
right password  -> true
wrong password  -> true
empty password  -> true
```
docker node:22 (v22.23.3), bcryptjs 3.0.3, cost 10

## appsec-L2-01-proof-samples-q11

```yaml
id: appsec-L2-01-proof-samples-q11
format: mcq
difficulty: 5
tags: [csrf, samesite, fetch-metadata]
source: https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html
last-verified: 2026-09-29
status: draft
```

### Stem

You kept per-session CSRF tokens on the cookie-authenticated transfer
endpoints rather than deleting them once `SameSite=Lax` shipped. A
reviewer calls the tokens dead weight. Which argument defends the
choice?

### Options

- A) `Lax` is applied by the browser, and a same-site subdomain an attacker controls can issue the request with the cookie attached
- B) `Lax` still sends the cookie on top-level navigations with safe methods, so any state change reachable by GET stays exposed
- C) `Lax` is only a default, and any browser can be configured by the user to send cookies on cross-site POSTs regardless
- D) `Lax` has no effect on requests made by `fetch()`, which is how a cross-site page would submit the transfer form

### Answer

B

### Why

`Lax` withholds the cookie from cross-site subresource loads and
cross-site POSTs, which removes the classic form-post CSRF. It keeps
sending it on top-level navigations that use safe methods, so a
state-changing GET — an export link, a "confirm" URL, a legacy
handler — is still reachable from a link on any site. OWASP's position
is that `SameSite` is defence in depth combined with a token or
double-submit pattern, not a replacement.

### Probe

Your `Sec-Fetch-Site` check rejects `cross-site` on unsafe methods.
Which requests does that miss, and what must stay behind it?

### Why not

- A) A subdomain is same-site, so the cookie is attached — but that is an argument about the site boundary, not about what `Lax` permits.
- C) Users do not hand-tune `SameSite`; treating the attribute as user-configurable misreads where it is enforced.
- D) `fetch()` from another site is exactly what `Lax` blocks; the gap is the navigation, not the API call.

## appsec-L2-01-proof-samples-q12

```yaml
id: appsec-L2-01-proof-samples-q12
format: mcq
difficulty: 5
tags: [advisory-triage, reachability, virtual-patch]
source: https://github.com/advisories/GHSA-f82v-jwr5-mffw
last-verified: 2026-09-29
status: draft
```

### Stem

A critical advisory lands on the framework you deploy: a request header
skips middleware, and your authorization check lives in middleware. The
upgrade needs a release window you do not have until Monday. Which
response do you ship today?

### Options

- A) Strip the header at the edge for every inbound request, and take the upgrade in Monday's window
- B) Move the authorization check out of middleware into each route handler, then upgrade when convenient
- C) Wait for the upgrade: the advisory's own fix is the only change that removes the bypass for good
- D) Add a rule that alerts when the header appears, so the bypass is caught and handled as an incident

### Answer

A

### Why

The header is internal to the framework, so no legitimate client sends
it, and removing it at the edge closes the path without touching
application code — the vendor names exactly this as the workaround when
patching is infeasible. It is a bridge, not a cure: the edge is one more
place to get right, so the upgrade still ships. Reachability decides
urgency here, and the vulnerable path is the one holding your
authorization.

### Probe

A second advisory lands the same week, in a parsing function your code
never calls. What changes about this decision?

### Why not

- B) The right destination in the long run, and too large a change to make correctly under time pressure on an auth path.
- C) True and insufficient: the endpoint is exposed for three days while the window is arranged.
- D) Detection without prevention leaves the bypass working; it belongs alongside the block, not instead of it.


---

## 8. Open questions for the grill

**O1. Schema 1 or schema 2?** Schema 2 is ~600 questions and the strictest quotas in the
bank; schema 1 is ~350 and ships sooner but gives up `review-diff`, `min-edit` and
mandatory `### Verified-output` — the three things that make security items feel like
work rather than trivia. *Recommendation: schema 2, piloted on three lessons before the
other 27 are scheduled.*

**O2. Track id `appsec` or `web-security`?** *Recommendation: `appsec` (§6 reasoning).
Decide now — lesson ids are never renamed.*

**O3. Where does the line with `backend-engineering` sit?** `backend-engineering-L2-04`
already owns IDOR, token tampering and audience confusion as *strategy under
constraints*. *Recommendation: appsec owns the defect-in-an-artifact framing (diff, log,
advisory) and cross-lists; backend keeps the "which approach ships Friday" framing. If
the owner would rather not split a concept at all, the alternative is to grow
`backend-engineering`'s `access-security` domain from 10% and skip a new track — cheaper,
but it leaves the browser, supply-chain and crypto material homeless.*

**O4. `### Why not` or `### Tradeoffs`?** Adding `appsec` to `SCENARIO_SKILLS` in the
validator forces verdict grammar on every option item. *Recommendation: `### Why not`
everywhere; revisit only if the four BR lessons feel flat, and then change the validator
deliberately.*

**O5. Is PortSwigger's Web Security Academy allowed as a `source:`?** It is first-party
vendor documentation with real prevention sections, but it is offensive-first and its
pages carry working payloads. *Recommendation: seed only — never in the `source:` field.
Owner call.*

**O6. Is OWASP WSTG allowed as a `source:`?** *Recommendation: yes, but only for "what
the finding looks like"; the mechanism cite must be a cheat sheet, RFC, spec or vendor
doc.*

**O7. How much of `cookies` may cite `draft-ietf-httpbis-rfc6265bis`?** It is draft-22 in
RFC Editor final review, not yet an RFC. *Recommendation: cite MDN for behaviour; use
the draft only where MDN is silent, and re-check when the RFC number lands — this is a
content-rot tripwire worth writing into the track's pin note.*

**O8. Does the track ship in the launch bundle or wait, like the scenario tracks?**
ADR-0003 holds `backend-engineering`, `frontend-engineering` and `sre` until the MVP
checkpoint. *Recommendation: hold `appsec` the same way and decide at the same
checkpoint; it is the fourth-largest authoring commitment in the bank.*

**O9. Real CVEs by name, or anonymised?** Every incident item here names a real
advisory with a first-party URL (fast-jwt, Next.js, Okta, tj-actions). *Recommendation:
name them — AUTHORING's "never invent an incident" rule points this way, and a real CVE
is what makes the card memorable. Re-verify the URLs quarterly like every other source.*

**O10. Who cold re-keys?** Security items are the easiest place in the bank to write a
defensible-looking key that a specialist would argue with. *Recommendation: apply the
scenario-track rule (`AUTHORING.md` → "Cold re-key") to every appsec lesson, not just
BR: a second agent answers from the stem alone, and a different pick means the item gets
rewritten, not defended.*

---

## 9. Sources that failed

Recorded so the next session does not repeat them (all 2026-09-29):

- `owasp.org/Top10/2025` → 308 to `top10.owasp.org/2025`; `owasp.org/API-Security/…` →
  308 to `api-security.owasp.org/…`. Use the new hosts directly.
- `cwe.mitre.org/top25/` links the current list as `www.cwe.org/top25/archive/2025/…`,
  which **404s**; `cwe.mitre.org/top25/archive/2025/2025_cwe_top25.html` serves it.
- `giac.org/certifications/web-application-defender-gweb` → 404. The real path is
  `/certifications/certified-web-application-defender-gweb`.
- NVD's HTML detail page (`nvd.nist.gov/vuln/detail/CVE-…`) returned no usable content
  to a fetcher. The REST API (`services.nvd.nist.gov/rest/json/cves/2.0?cveId=…`) works
  and is the citable machine source; note both the API response and the CISA KEV feed
  contain raw control characters that break `json.load` with default `strict=True`.
- W3C CSP3's §6.7.3.2 algorithm text was not extractable through a summarising fetch;
  the page had to be downloaded and de-tagged locally to quote it.
- `github.com/OWASP/ASVS` via a plain fetch does not list the chapters; `gh api
  repos/OWASP/ASVS/contents/5.0/en` does.
- Neither `top10.owasp.org/2025` nor its introduction page carries a publication date or
  an RC/final marker. "The most current released version is the OWASP Top 10 2025"
  (project page) is the strongest statement available — **so "2025 is final" is recorded
  here as verified-by-that-sentence, not by a release announcement.**
- The `jsonwebtoken` RS256→HS256 reproduction **did not reproduce** on 8.5.1 or 9.0.3
  with either SPKI or PKCS#1 keys (`JsonWebTokenError: invalid algorithm` in all four
  runs) — the library binds key type to algorithm. The algorithm-confusion item was
  rebuilt on `fast-jwt` 3.3.1 vs 3.3.2 (CVE-2023-48223), where it reproduces exactly.
  Worth remembering: the famous bug class is not present in every library people assume
  it is, and an unreproduced claim would have shipped as a wrong question.
- `bcryptjs` does not export `./package.json`, so `require('bcryptjs/package.json')`
  throws `ERR_PACKAGE_PATH_NOT_EXPORTED`; read the version from `npm ls` instead.
