---
lesson: appsec-L2-01-object-level-authorization
title: Object-level authorization
skill: appsec
track: access-control
level: L2
status: verified
version-pin: "Node 22.23.3, Express 5.2.1, Python 3.12.14, Flask 3.1.3 (code items); concepts unpinned"
question-count: 12
updated: 2026-09-29
---

## appsec-L2-01-object-level-authorization-q01

```yaml
id: appsec-L2-01-object-level-authorization-q01
format: predict-output
difficulty: 2
tags: [object-level-authz, update-path, two-user-test]
source: https://cheatsheetseries.owasp.org/cheatsheets/Insecure_Direct_Object_Reference_Prevention_Cheat_Sheet.html
last-verified: 2026-09-29
status: verified
```

### Stem

Your two-user test runs against a PR that adds `PATCH /invoices/:id`; invoice 9001 belongs to user 57. What do the second and third lines print?

### Code

```js
import { makeApp, run } from './h.mjs'
// makeApp(): Express 5 app whose auth stub sets req.user.id from the token
// run(): sends each call as that user, prints "user METHOD path [body] -> status [body if 200]"
const app = makeApp()
const invoices = new Map([[9001, { id: 9001, ownerId: 57, memo: 'Q3 retainer' }]])

app.get('/invoices/:id', (req, res) => {
  const inv = invoices.get(Number(req.params.id))
  if (!inv || inv.ownerId !== req.user.id) return res.sendStatus(404)
  res.json(inv)
})

app.patch('/invoices/:id', (req, res) => {
  const inv = invoices.get(Number(req.params.id))
  if (!inv) return res.sendStatus(404)
  inv.memo = req.body.memo
  res.sendStatus(204)
})

await run(app, [
  [41, 'GET', '/invoices/9001'],
  [41, 'PATCH', '/invoices/9001', { memo: 'paid, ignore' }],
  [57, 'GET', '/invoices/9001'],
])
```

### Options

- A) The PATCH gets 404, and 57 then reads memo `Q3 retainer`, as the GET check guards the path
- B) The PATCH gets 204, and 57 then reads memo `paid, ignore`, as nothing compares owners on it
- C) The PATCH gets 404, and 57 then reads memo `paid, ignore`, as the write lands before the 404
- D) The PATCH gets 403, and 57 then reads memo `Q3 retainer`, as Express reuses the GET check

### Answer

B

### Why

The owner comparison lives inside the GET handler, and Express sends each method to its own handler, so the PATCH runs with an existence check only: it answers 204 and rewrites 57's memo. OWASP's IDOR cheat sheet asks for the two-user check on "all operations involving object references, including read, create, update, delete, export"; the fix is the same owner check in the PATCH handler, best through one shared loader both routes call.

### Why not

- A) `app.get` guards GET only; a check protects the handlers it is written in, not the URL.
- C) There is no owner comparison in the PATCH handler to produce a 404; the 204 is the tell.
- D) Express does not carry a check from one method's handler to another's, and nothing in this code sends 403.

### Verified-output

```
41 GET   /invoices/9001 -> 404
41 PATCH /invoices/9001 {"memo":"paid, ignore"} -> 204
57 GET   /invoices/9001 -> 200 {"id":9001,"ownerId":57,"memo":"paid, ignore"}
```
docker node:22 (Node v22.23.3), express 5.2.1; the app listens on 127.0.0.1 inside the container and the harness sends `Authorization: Bearer <user id>` to a test auth stub

## appsec-L2-01-object-level-authorization-q02

```yaml
id: appsec-L2-01-object-level-authorization-q02
format: debug-snippet
difficulty: 3
tags: [nested-resources, parent-child-check, bola]
source: https://owasp.org/API-Security/editions/2023/en/0xa1-broken-object-level-authorization/
last-verified: 2026-09-29
status: verified
```

### Stem

A pentest finding on your own app: user 41, a member of org 3 only, read org 8's project 77 with the second request below. What is the defect?

### Code

```js
const members = { 41: [3] }  // user 41 belongs to org 3 only
const projects = new Map([[77, { id: 77, orgId: 8, name: 'payroll-2027' }]])

function requireMember(req, res, next) {
  if (!members[req.user.id]?.includes(Number(req.params.orgId))) return res.sendStatus(404)
  next()
}

app.get('/orgs/:orgId/projects/:projectId', requireMember, (req, res) => {
  const p = projects.get(Number(req.params.projectId))
  if (!p) return res.sendStatus(404)
  res.json(p)
})
```

```
41 GET   /orgs/8/projects/77 -> 404
41 GET   /orgs/3/projects/77 -> 200 {"id":77,"orgId":8,"name":"payroll-2027"}
```

### Options

- A) `requireMember` trusts `orgId` from the path; read the org from the token so the caller cannot pick it
- B) Project ids are small sequential integers; random UUIDs would keep project 77 out of reach
- C) The handler never checks that project 77 belongs to org 3; load it only where id and org both match
- D) `req.params.orgId` is a string, so `includes` compares `'3'` with `3` and the check fails open

### Answer

C

### Why

The membership check answers "may user 41 act in org 3?", which is true; the handler then loads project 77 by its own id, so the org in the path and the org of the project are never compared. API1:2023 asks for the check "in every function that uses an input from the client to access a record in the database", and `projectId` is such an input. Adding `p.orgId === Number(req.params.orgId)` (or `WHERE id = ? AND org_id = ?`) turned the same request into a 404.

### Why not

- A) The path's org is checked against 41's memberships, so choosing org 3 grants nothing 41 lacks, and a user in several orgs needs the path to name one.
- B) The IDOR cheat sheet treats complex ids as defense in depth only; a project id seen in a link or an export would still open the project.
- D) The code converts with `Number()` before `includes`, and a failed membership test returns 404, which fails closed.

### Verified-output

```
41 GET   /orgs/8/projects/77 -> 404
41 GET   /orgs/3/projects/77 -> 200 {"id":77,"orgId":8,"name":"payroll-2027"}
41 GET   /orgs/3/projects/77 -> 404
```
docker node:22 (Node v22.23.3), express 5.2.1; the third line is a separate run with `p.orgId !== Number(req.params.orgId)` added to the handler's 404 condition

## appsec-L2-01-object-level-authorization-q03

```yaml
id: appsec-L2-01-object-level-authorization-q03
format: what-breaks
difficulty: 3
tags: [batch-endpoint, per-object-check, bola]
source: https://owasp.org/API-Security/editions/2023/en/0xa1-broken-object-level-authorization/
last-verified: 2026-09-29
status: verified
```

### Stem

A PR adds a batch lookup so the invoice list screen makes one call instead of 50. What breaks?

### Scenario

```js
app.post('/invoices/batch-get', (req, res) => {
  const found = req.body.ids.map(id => invoices.get(id)).filter(Boolean)
  if (found.length && found[0].ownerId !== req.user.id) return res.sendStatus(404)
  res.json(found)
})
```

### Options

- A) A caller who lists one of their own ids first gets every other listed invoice back with it
- B) A caller who sends an empty `ids` list gets every invoice in the table, as nothing filters it
- C) A caller who lists only other users' ids gets all of them, as a batch skips the object check
- D) A caller who sends ids as strings, like `"9001"`, skips the check, since Map lookups coerce

### Answer

A

### Why

The check reads `found[0]` only, so it authorizes the first invoice and lets the rest of the list ride on it: `[9001]` got 404, but `[9002, 9001]` returned 57's invoice beside 41's own. API1:2023's GraphQL scenario has the same shape, a list of ids acted on "without any further permission checks". The fix checks every element, for example keeping only invoices whose `ownerId` matches, or querying `WHERE id IN (...) AND owner_id = ?`.

### Why not

- B) Mapping an empty list looks nothing up, and the handler returns only what it found; the run returned `[]`.
- C) The first id is checked, so a list of foreign ids alone gets 404; the leak needs one owned id in front.
- D) Map keys compare without type coercion, so `"9001"` finds nothing and the run returned `[]`.

### Verified-output

```
41 POST  /invoices/batch-get {"ids":[9001]} -> 404
41 POST  /invoices/batch-get {"ids":[9002,9001]} -> 200 [{"id":9002,"ownerId":41,"total":120},{"id":9001,"ownerId":57,"total":4000}]
41 POST  /invoices/batch-get {"ids":[]} -> 200 []
41 POST  /invoices/batch-get {"ids":["9001"]} -> 200 []
```
docker node:22 (Node v22.23.3), express 5.2.1; invoice 9001 belongs to user 57, 9002 to user 41

## appsec-L2-01-object-level-authorization-q04

```yaml
id: appsec-L2-01-object-level-authorization-q04
format: mcq
difficulty: 2
tags: [uuid-ids, security-through-obscurity, bola]
source: https://www.rfc-editor.org/rfc/rfc9562.html#name-security-considerations
last-verified: 2026-09-29
status: verified
also: [backend-engineering-L2-04-authn-authz-basics]
```

### Stem

A pentest finding on your own app: signed in to tenant 7, the tester opened tenant 12's invoice with that invoice's real id, `GET /invoices/3f9c2b1e-…`. A teammate proposes closing it as won't-fix because invoice ids are random UUIDv4s; what do you reply?

### Options

- A) Agree: with 122 random bits the id must have been handed over, and a leaked id is its holder's risk
- B) Agree once the route is rate-limited, since guessing is the only way to reach another tenant's UUID
- C) Disagree, and encrypt the ids in URLs so each tenant can only hold references minted for that tenant
- D) Disagree: holding an invoice's real id is not permission to read it; the handler must check tenant

### Answer

D

### Why

A random UUID makes an id hard to guess, not forbidden to use; however the tester came by it, the server served another tenant's invoice to whoever named it. RFC 9562 says UUIDs "MUST NOT be used as security capabilities (identifiers whose mere possession grants access)", and OWASP's IDOR cheat sheet: "even with complex identifiers, access control checks are essential. If attackers obtain URLs for unauthorized objects, the application should still block their access attempts."

### Why not

- A) Ids travel in exports, links, logs and other API responses as a matter of course; treating each of those as the holder's risk turns every shared reference into access.
- B) A rate limit slows guessing, and the finding needed one request with a known id.
- C) The IDOR cheat sheet: "Avoid encrypting identifiers as it can be challenging to do so securely"; and an encrypted reference that tenant 12 forwards still opens the invoice.

## appsec-L2-01-object-level-authorization-q05

```yaml
id: appsec-L2-01-object-level-authorization-q05
format: mcq
difficulty: 2
tags: [403-vs-404, existence-disclosure, enumeration]
source: https://www.rfc-editor.org/rfc/rfc9110.html#name-403-forbidden
last-verified: 2026-09-29
status: verified
also: [backend-engineering-L2-04-authn-authz-basics]
```

### Stem

A security review of your document API asks what the log below, from one user walking three ids, tells that user. What does user 41 learn from it?

```
41 GET   /documents/5001 -> 403
41 GET   /documents/5002 -> 404
41 GET   /documents/5003 -> 403
```

### Options

- A) That documents 5001 and 5003 exist and belong to someone else, and that 5002 does not exist
- B) Nothing 41 can act on, since a 403 carries neither the document content nor any owner detail
- C) That 41 lacks the role for reading documents, since a 403 refuses the route and a 404 the object
- D) Nothing new, since the ids are sequential and 41 could already infer that 5001 to 5003 exist

### Answer

A

### Why

The handler answers 404 for a missing document and 403 for someone else's, so the status is an existence oracle: walking ids maps which documents exist and how fast new ones appear. RFC 9110 lets a server that wishes to "hide" the current existence of a forbidden target resource "instead respond with a status code of 404 (Not Found)"; answering 404 in both branches, as an owner-scoped lookup does naturally, removes the oracle.

### Why not

- B) Existence is information: it yields document counts, creation rates and a list of real ids to try against the next bug.
- C) The same route answered 404 for 5002, so 41 reached the object lookup; a missing role would refuse every id alike, and these 403s come from the owner comparison.
- D) Sequential ids say which numbers were issued, not which rows still exist or whose they are; 5002 is absent, and only the status told 41 so.

### Verified-output

```
41 GET   /documents/5001 -> 403
41 GET   /documents/5002 -> 404
41 GET   /documents/5003 -> 403
```
docker node:22 (Node v22.23.3), express 5.2.1; 5001 belongs to user 57, 5003 to user 88, 5002 does not exist; the handler returns 404 when the row is missing and 403 when the owner differs

## appsec-L2-01-object-level-authorization-q06

```yaml
id: appsec-L2-01-object-level-authorization-q06
format: debug-snippet
difficulty: 3
tags: [response-cache, check-before-cache, bola]
source: https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html
last-verified: 2026-09-29
status: verified
```

### Stem

A support ticket says user 41 sometimes sees another customer's invoice, starting with the caching PR; the handler and a replay are below. What is the defect?

### Code

```js
const cache = new Map()

app.get('/invoices/:id', (req, res) => {
  const key = `invoice:${req.params.id}`
  if (cache.has(key)) return res.json(cache.get(key))
  const inv = db.get(Number(req.params.id))
  if (!inv || inv.ownerId !== req.user.id) return res.sendStatus(404)
  cache.set(key, inv)
  res.json(inv)
})
```

```
41 GET   /invoices/9001 -> 404
57 GET   /invoices/9001 -> 200 {"id":9001,"ownerId":57,"total":4000}
41 GET   /invoices/9001 -> 200 {"id":9001,"ownerId":57,"total":4000}
```

### Options

- A) The cache has no expiry, so 57's invoice outlives the permission 57 held when it was stored
- B) The cache lives in one process, so two instances can disagree about who owns invoice 9001
- C) The miss path answers 404 for a stranger; a 403 would let the cache tell refusals from misses
- D) A cache hit returns before the owner check, so any caller gets whatever the owner's read stored

### Answer

D

### Why

The owner check runs only on a miss; once 57's read fills `invoice:9001`, every later request for that id returns from the first `if`, whoever sent it. OWASP's authorization cheat sheet: permission "should be validated correctly on every request". Checking ownership before the cache read fixes it; so does keying the entry by user as well as id, which gave 41 a 404 on the same replay.

### Why not

- A) Expiry shortens the window, but every fresh entry leaks the same way; 41's read came right after 57's.
- B) The replay ran on one process and still leaked; more instances only change which requests hit.
- C) The status on the miss path is not the leak; a hit answers 200 before either status is reached.

### Verified-output

```
41 GET   /invoices/9001 -> 404
57 GET   /invoices/9001 -> 200 {"id":9001,"ownerId":57,"total":4000}
41 GET   /invoices/9001 -> 200 {"id":9001,"ownerId":57,"total":4000}
57 GET   /c/invoices/9001 -> 200 {"id":9001,"ownerId":57,"total":4000}
41 GET   /c/invoices/9001 -> 404
```
docker node:22 (Node v22.23.3), express 5.2.1; the last two lines are a separate run of the fixed handler (mounted at `/c/`), whose cache key is `invoice:${req.user.id}:${req.params.id}`

## appsec-L2-01-object-level-authorization-q07

```yaml
id: appsec-L2-01-object-level-authorization-q07
format: cloze-config
difficulty: 2
tags: [shared-cache, cache-control-private, per-user-response]
source: https://www.rfc-editor.org/rfc/rfc9111.html#name-private
last-verified: 2026-09-29
status: verified
```

### Stem

Since the CDN rollout, users sometimes get someone else's invoice from `GET /api/invoices/latest`, a Bearer-authorized route that answers with `Cache-Control: public, max-age=300`. Fill in the directive that stops the CDN storing the response while the user's own browser may still keep it for 5 minutes.

### Config

```
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: ____, max-age=300
```

### Answer

`private`

### Why

The URL is the same for every user, so a shared cache that stores one user's response serves it to the next. RFC 9111 forbids a shared cache from reusing a response to a request with an `Authorization` header unless the response allows it, and `public` is one of the directives that does. `private` "indicates that a shared cache MUST NOT store the response (i.e., the response is intended for a single user)", while a private cache such as the browser may; `no-store` would also keep it off the CDN but drops the browser copy the stem keeps.

## appsec-L2-01-object-level-authorization-q08

```yaml
id: appsec-L2-01-object-level-authorization-q08
format: fill-blank
difficulty: 2
tags: [owner-scoped-query, trusted-identity, bola]
source: https://cheatsheetseries.owasp.org/cheatsheets/Insecure_Direct_Object_Reference_Prevention_Cheat_Sheet.html
last-verified: 2026-09-29
status: verified
also: [backend-engineering-L2-04-authn-authz-basics]
```

### Stem

A review comment asks you to scope the invoice lookup to its owner inside the query, using an owner value the client cannot edit. Fill the blank.

### Code

```js
// auth middleware has run: req.user = { id: <user id from the verified token> }
app.get('/invoices/:id', (req, res) => {
  const inv = db.prepare(
    'SELECT id, total FROM invoices WHERE id = ? AND owner_id = ?'
  ).get(Number(req.params.id), ____)
  if (!inv) return res.sendStatus(404)
  res.json(inv)
})
```

### Answer

`req.user.id`

### Why

The query now returns only rows the caller owns, so another user's invoice and a missing one both come back empty and answer 404: in the run, user 41 got 9101 and a 404 for 9001, which user 57 still reads. The IDOR cheat sheet says to "use datasets that users have access to" and to "determine the currently authenticated user from session information"; an owner taken from `req.query`, `req.body` or a header puts the key back under the caller's control (CWE-639).

### Verified-output

```
41 GET   /invoices/9101 -> 200 {"id":9101,"total":120}
41 GET   /invoices/9001 -> 404
41 GET   /invoices/9002 -> 404
41 GET   /invoices/9003 -> 404
41 GET   /invoices/9004 -> 404
41 GET   /invoices/9005 -> 404
41 GET   /invoices/9006 -> 404
57 GET   /invoices/9001 -> 200 {"id":9001,"total":4000}
```
docker node:22 (Node v22.23.3, built-in `node:sqlite`, which also printed its ExperimentalWarning to stderr), express 5.2.1; table holds 9001 (owner 57) and 9101 (owner 41)

## appsec-L2-01-object-level-authorization-q09

```yaml
id: appsec-L2-01-object-level-authorization-q09
format: mcq
difficulty: 3
tags: [authz-failure-logging, enumeration-detection, alerting]
source: https://owasp.org/Top10/2025/A01_2025-Broken_Access_Control/
last-verified: 2026-09-29
status: verified
```

### Stem

After the owner-scoped fix ships, the access log shows the run below from one account, and nothing alerted. Which signal do you alert on?

```
41 GET   /invoices/9101 -> 200 {"id":9101,"total":120}
41 GET   /invoices/9001 -> 404
41 GET   /invoices/9002 -> 404
41 GET   /invoices/9003 -> 404
41 GET   /invoices/9004 -> 404
41 GET   /invoices/9005 -> 404
41 GET   /invoices/9006 -> 404
```

### Options

- A) The API's 5xx error rate, because an enumeration run makes the invoice handlers throw
- B) Refused object lookups per account, logged as authorization failures and counted per window
- C) Requests per source IP across every route, because one attacker sends from one address
- D) Successful reads of invoices the caller does not own, counted from the 200 responses

### Answer

B

### Why

With the fix in place, probing other people's invoices produces only refusals, so a run of refused lookups by one account is the signal. OWASP's logging cheat sheet lists "Authorization (access control) failures" among events to always log, and A01:2025 says to "Log access control failures, alert admins when appropriate (e.g., repeated failures)". The handler should record each refusal as an event with user and object id, not leave it as an anonymous 404 in the access log.

### Why not

- A) The refusals here are clean 404s from a working check; nothing throws.
- C) Accounts share NAT and proxy addresses, and one account can spread across many; the stable identity in this log is the account.
- D) If the app could tell a read was of someone else's invoice, the check would have refused it; a working fix leaves no such 200s to count.

## appsec-L2-01-object-level-authorization-q10

```yaml
id: appsec-L2-01-object-level-authorization-q10
format: what-breaks
difficulty: 2
tags: [client-side-check, server-side-authz, delete-route]
source: https://github.com/OWASP/ASVS/blob/v5.0.0/5.0/en/0x17-V8-Authorization.md
last-verified: 2026-09-29
status: verified
```

### Stem

A cleanup PR drops the owner filter from project deletion, since the route keeps `requireRole('editor')` and the UI renders Delete only on the owner's own cards. What breaks?

### Scenario

```diff
 // web/ProjectCard.jsx (unchanged)
 {project.ownerId === me.id && <button onClick={remove}>Delete</button>}

 // api/projects.js
 app.delete('/projects/:id', requireRole('editor'), (req, res) => {
-  const { changes } = db.prepare('DELETE FROM projects WHERE id = ? AND owner_id = ?')
-    .run(Number(req.params.id), req.user.id)
-  if (changes === 0) return res.sendStatus(404)
+  db.prepare('DELETE FROM projects WHERE id = ?').run(Number(req.params.id))
   res.sendStatus(204)
 })
```

### Options

- A) Nothing new, because `requireRole('editor')` still limits the route to the people allowed to delete
- B) Viewers can now delete projects, because the owner filter was what kept non-editors off the route
- C) Any editor can delete another user's project by sending the DELETE request without the web UI
- D) Only editors shown another user's card can delete it, since project ids reach clients via cards

### Answer

C

### Why

The button's condition runs in the user's browser, and the role check answers only "may this user delete projects?"; any editor's client (curl, devtools, a script) can send `DELETE /projects/:id` with any id, and the handler now deletes by id alone. ASVS 5.0 requirement 8.3.1: the application "enforces authorization rules at a trusted service layer and doesn't rely on controls that an untrusted consumer could manipulate, such as client-side JavaScript" (A01:2025's scenario #3 is the same mistake).

### Why not

- A) A role says what kind of action a user may take, not on whose project; the authorization cheat sheet: "Just because a user has access to an object of a particular type does not mean they should have access to every object of that particular type."
- B) `requireRole('editor')` still refuses viewers before the handler runs; the owner filter decided whose project, and only that is gone.
- D) Project ids here are integers that also appear in URLs, exports and logs, and the IDOR cheat sheet asks for denial "regardless of whether the object identifier is predictable or unguessable".

## appsec-L2-01-object-level-authorization-q11

```yaml
id: appsec-L2-01-object-level-authorization-q11
format: debug-snippet
difficulty: 3
tags: [check-after-write, owner-scoped-update, bola]
source: https://cwe.mitre.org/data/definitions/639.html
last-verified: 2026-09-29
status: verified
```

### Stem

A support ticket says invoice 9001, owned by user 57, changed status though nobody on 57's account touched it; the handler and that hour's request log are below. What is the defect?

### Code

```js
app.post('/invoices/:id/void', (req, res) => {
  const row = db.prepare(
    "UPDATE invoices SET status = 'void' WHERE id = ? RETURNING *"
  ).get(Number(req.params.id))
  if (!row || row.owner_id !== req.user.id) return res.sendStatus(404)
  res.json(row)
})
```

```
57 GET   /invoices/9001 -> 200 {"id":9001,"owner_id":57,"total":4000,"status":"open"}
41 POST  /invoices/9101/void -> 200 {"id":9101,"owner_id":41,"total":120,"status":"void"}
41 POST  /invoices/9001/void -> 404
57 GET   /invoices/9001 -> 200 {"id":9001,"owner_id":57,"total":4000,"status":"void"}
```

### Options

- A) SQLite returns `owner_id` as text, so `!==` misjudges owners; compare `Number(row.owner_id)` instead
- B) The UPDATE commits before the owner comparison runs; move `owner_id = ?` into the UPDATE's WHERE
- C) `RETURNING *` sends the row out ahead of the check; return only `id` and `status` from the statement
- D) The route has no role check, so any member can void; mount `requireRole('billing')` before the handler

### Answer

B

### Why

`UPDATE ... RETURNING` writes first and returns the changed row; the comparison afterwards only decides what 41 is told, so 41's third request gets a 404 while 57's invoice, `open` a moment earlier, is already void. With `WHERE id = ? AND owner_id = ?` the database refuses the write itself: in the rerun 41 still got 404 and the invoice stayed `open`, while 41 voided their own 9101. CWE-639's mitigation: "For each and every data access, ensure that the user has sufficient privilege to access the record that is being requested."

### Why not

- A) The log shows `"owner_id":57` as a JSON number, since `node:sqlite` returns INTEGER columns as numbers; and a failed comparison only answers 404, it cannot cause a write.
- C) 41 received a bare 404, so nothing left through `RETURNING`; the damage is the write, which trimming the returned columns leaves in place.
- D) A role says what kind of action a user may take, not on whose invoice; a billing user of 41's account would still void 57's invoice.

### Verified-output

```
57 GET   /invoices/9001 -> 200 {"id":9001,"owner_id":57,"total":4000,"status":"open"}
41 POST  /invoices/9101/void -> 200 {"id":9101,"owner_id":41,"total":120,"status":"void"}
41 POST  /invoices/9001/void -> 404
57 GET   /invoices/9001 -> 200 {"id":9001,"owner_id":57,"total":4000,"status":"void"}
41 POST  /invoices/9001/void -> 404
57 GET   /invoices/9001 -> 200 {"id":9001,"owner_id":57,"total":4000,"status":"open"}
41 POST  /invoices/9101/void -> 200 {"id":9101,"owner_id":41,"total":120,"status":"void"}
```
docker node:22 (Node v22.23.3, built-in `node:sqlite`, autocommit), express 5.2.1; the last three lines are a fresh database with `AND owner_id = ?` added to the UPDATE

## appsec-L2-01-object-level-authorization-q12

```yaml
id: appsec-L2-01-object-level-authorization-q12
format: predict-output
difficulty: 2
tags: [hidden-field-id, session-identity, bola]
source: https://cheatsheetseries.owasp.org/cheatsheets/Insecure_Direct_Object_Reference_Prevention_Cheat_Sheet.html
last-verified: 2026-09-29
status: verified
```

### Stem

Before approving a profile-edit PR, you post its form through Flask's test client, signed in as user 41, with the hidden `user_id` field set to 57. What does the script print?

### Code

```python
from flask import Flask, request, session

app = Flask(__name__)
app.secret_key = "test-only"
profiles = {41: {"email": "ana@example.test"}, 57: {"email": "bo@example.test"}}

@app.post("/update_profile")
def update_profile():
    if "uid" not in session:
        return "", 401
    uid = int(request.form["user_id"])  # hidden <input name="user_id">
    profiles[uid]["email"] = request.form["email"]
    return "", 204

client = app.test_client()
with client.session_transaction() as s:
    s["uid"] = 41
r = client.post("/update_profile", data={"user_id": "57", "email": "ana@example.test"})
print(r.status_code, profiles[57]["email"])
```

### Options

- A) `401 bo@example.test`, since the signed session cookie names 41 while the form names 57
- B) `400 bo@example.test`, since Flask refuses a form POST that carries no CSRF token
- C) `204 bo@example.test`, since the email field is written to the signed-in user's row
- D) `204 ana@example.test`, since the handler trusts the posted id over the session

### Answer

D

### Why

The session check proves only that someone is signed in; the record to change comes from `request.form["user_id"]`, which the client sends and can set to anything. OWASP's IDOR cheat sheet uses this hidden-field form as its example and says to "determine the currently authenticated user from session information": with `uid = session["uid"]`, the same post changed 41's own email and left 57's as `bo@example.test`.

### Why not

- A) Signing protects the cookie's own contents from tampering; it says nothing about form fields, and `"uid" in session` is true for 41, so the 401 branch is skipped.
- B) Flask's security docs say CSRF protection belongs in "the form validation framework, which does not exist in Flask"; this app adds none, so nothing checks a token.
- C) The row is chosen by `uid`, which comes from `request.form["user_id"]`; the session only gates the 401 branch and never picks the record.

### Verified-output

```
204 ana@example.test
```
docker python:3.12 (Python 3.12.14), Flask 3.1.3; with `uid = session["uid"]` a second run printed `204 bo@example.test ana@example.test` (57's email, then 41's)
