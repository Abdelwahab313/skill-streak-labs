---
lesson: nestjs-L3-08-security-hardening
title: CORS, helmet & rate limiting
skill: nestjs
track: security-auth
level: L3
status: verified
version-pin: "NestJS 12.x (Node 22)"
question-count: 12
updated: 2026-09-26
---

## nestjs-L3-08-security-hardening-q01

```yaml
id: nestjs-L3-08-security-hardening-q01
skill: nestjs
level: L3
lesson: nestjs-L3-08-security-hardening
format: predict-output
difficulty: 3
trap: true
tags: [cors, enable-cors, defaults]
source: https://docs.nestjs.com/security/cors
last-verified: 2026-09-26
status: verified
```

### Stem

`main.ts` calls `app.enableCors()` with no options (Express adapter). A
preflight arrives from `https://evil.example` asking for `DELETE`. Which two
headers come back?

### Code

```text
OPTIONS /t
Origin: https://evil.example
Access-Control-Request-Method: DELETE
```

### Answer

`Access-Control-Allow-Origin: *` and
`Access-Control-Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE`

### Why

With no options the Express `cors` package allows every origin and
advertises `GET,HEAD,PUT,PATCH,POST,DELETE`, so `enableCors()` alone opens
the API to any site. Pass an explicit `origin` for anything that is not a
public API.

### Verified-output

```text
cors-default preflight 204 * GET,HEAD,PUT,PATCH,POST,DELETE -
```

docker node:22 (v22.23.3), @nestjs/platform-express 12.1.0

## nestjs-L3-08-security-hardening-q02

```yaml
id: nestjs-L3-08-security-hardening-q02
skill: nestjs
level: L3
lesson: nestjs-L3-08-security-hardening
format: what-breaks
difficulty: 4
trap: true
tags: [cors, credentials, origin-reflection]
source: https://github.com/expressjs/cors/blob/v2.8.6/README.md
last-verified: 2026-09-26
status: verified
```

### Stem

The SPA uses cookie auth, and `'*'` refuses credentials, so a PR ships the
config below. What does it change?

### Scenario

```ts
app.enableCors({ origin: true, credentials: true });
```

### Options

- A) Any site can make credentialed calls, as every origin is echoed back
- B) Only the site that served the SPA is allowed, since `true` means "self"
- C) Browsers reject it, since `credentials` cannot be combined with `true`
- D) Only same-site origins pass, since `true` limits CORS to one domain

### Answer

A

### Why

`origin: true` reflects the request's `Origin` header, so every site gets
`Access-Control-Allow-Origin: <its own origin>` plus
`Access-Control-Allow-Credentials: true`, and its scripts can read
cookie-authenticated responses (real run: `https://evil.example true`).
List the allowed origins explicitly.

### Why not

- B) `true` reflects whatever origin asks; it has no notion of "self".
- C) The echoed value is a concrete origin, which browsers accept.
- D) No same-site check is applied by the reflection.

## nestjs-L3-08-security-hardening-q03

```yaml
id: nestjs-L3-08-security-hardening-q03
skill: nestjs
level: L3
lesson: nestjs-L3-08-security-hardening
format: fill-blank
difficulty: 3
min-version: "NestJS 12.1"
tags: [security-headers, helmet, version-shift]
source: https://docs.nestjs.com/security/helmet
last-verified: 2026-09-26
status: verified
```

### Stem

On NestJS 12.1, fill the call that sets Helmet 8's default security headers
without installing any package.

### Code

```ts
const app = await NestFactory.create(AppModule);
app.____();
await app.listen(process.env.PORT ?? 3000);
```

### Answer

`useSecurityHeaders`

### Why

"Starting with NestJS v12.1, Nest can set these headers for you with
`app.useSecurityHeaders()`. It uses the same defaults as Helmet 8, works the
same way on Express and Fastify, and needs no extra package." Earlier
versions need `app.use(helmet())`.

## nestjs-L3-08-security-hardening-q04

```yaml
id: nestjs-L3-08-security-hardening-q04
skill: nestjs
level: L3
lesson: nestjs-L3-08-security-hardening
format: predict-output
difficulty: 3
min-version: "NestJS 12.1"
tags: [security-headers, x-powered-by, defaults]
source: https://docs.nestjs.com/security/helmet
last-verified: 2026-09-26
status: verified
```

### Stem

With `app.useSecurityHeaders()` and no options on the Express adapter, what
does this print for a normal route?

### Code

```ts
const r = await fetch(url + '/a');
console.log(r.headers.get('x-frame-options'), r.headers.get('x-powered-by'));
```

### Answer

`SAMEORIGIN null`

### Why

The defaults match Helmet 8: `X-Frame-Options: SAMEORIGIN`, and "the
`X-Powered-By` header is removed". Without the call, the same route sends
`X-Powered-By: Express` and no `X-Frame-Options`.

### Verified-output

```text
SAMEORIGIN null
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, @nestjs/platform-express 12.1.0

## nestjs-L3-08-security-hardening-q05

```yaml
id: nestjs-L3-08-security-hardening-q05
skill: nestjs
level: L3
lesson: nestjs-L3-08-security-hardening
format: debug-snippet
difficulty: 3
min-version: "NestJS 12.1"
tags: [security-headers, helmet, migration]
source: https://docs.nestjs.com/security/helmet
last-verified: 2026-09-26
status: verified
```

### Stem

Migrating from `helmet({ hsts: false })`, boot now fails with the error below.
What fixes it?

### Code

```ts
app.useSecurityHeaders({ hsts: false });
// Invalid security headers configuration: unknown option "hsts"
// (helmet's legacy name, use "strictTransportSecurity").
```

### Options

- A) Install `helmet` 8 so the older option names are recognised by Nest again
- B) Move the call after `app.listen()` so that validation is skipped there
- C) Rename the option: `useSecurityHeaders({ strictTransportSecurity: false })`
- D) Pass the value as a string instead: `useSecurityHeaders({ hsts: 'false' })`

### Answer

C

### Why

Options are validated when the method is called, and "Helmet's legacy option
names are rejected with a hint to the current name"; `hsts` became
`strictTransportSecurity` (real run: the exact message above).

### Why not

- A) The built-in method does not use the `helmet` package at all.
- B) Calling it after `listen()` throws its own error.
- D) The name is rejected regardless of the value's type.

## nestjs-L3-08-security-hardening-q06

```yaml
id: nestjs-L3-08-security-hardening-q06
skill: nestjs
level: L3
lesson: nestjs-L3-08-security-hardening
format: what-breaks
difficulty: 3
min-version: "NestJS 12.1"
tags: [security-headers, bootstrap-order, listen]
source: https://docs.nestjs.com/security/helmet
last-verified: 2026-09-26
status: verified
```

### Stem

A refactor moves the security setup to after the server starts. What happens?

### Scenario

```ts
const app = await NestFactory.create(AppModule);
await app.listen(3000);
app.useSecurityHeaders();
```

### Options

- A) Headers apply only to requests that arrive after the call has run
- B) Headers apply to all requests, since the hook is resolved per request
- C) The call is ignored, and a one-time warning is logged at startup
- D) The call throws: it must run before `app.init()` or `app.listen()`

### Answer

D

### Why

"Call `useSecurityHeaders()` before `app.init()` or `app.listen()`. Calling
it afterwards, or calling it twice, throws an error" (real run with
`abortOnError: false`: `app.useSecurityHeaders() must be called before
app.init() / app.listen().`; with the default, the process exited with code 1).

### Why not

- A) Nothing is installed once the call throws.
- B) The hook is registered at call time, and this call is rejected.
- C) It fails loudly, not with a warning.

## nestjs-L3-08-security-hardening-q07

```yaml
id: nestjs-L3-08-security-hardening-q07
skill: nestjs
level: L3
lesson: nestjs-L3-08-security-hardening
format: predict-output
difficulty: 3
tags: [throttler, rate-limiting, error-shape]
source: https://docs.nestjs.com/security/rate-limiting
last-verified: 2026-09-26
status: verified
```

### Stem

`ThrottlerModule.forRoot({ throttlers: [{ ttl: 60000, limit: 3 }] })` and a
global `ThrottlerGuard`. One client sends four `GET /t` in a row. What is the
fourth response's status and body?

### Code

```ts
for (let i = 0; i < 4; i++) statuses.push((await fetch(url + '/t')).status);
```

### Answer

`429 {"statusCode":429,"message":"ThrottlerException: Too Many Requests"}`

### Why

`limit` is the maximum number of requests within `ttl` milliseconds, so the
fourth call inside the minute is rejected with a `ThrottlerException` (real
run: `200,200,200,429`, plus `Retry-After: 60` on the 429).

### Verified-output

```text
429 body {"statusCode":429,"message":"ThrottlerException: Too Many Requests"} retry-after 60
statuses 200,200,200,429
```

docker node:22 (v22.23.3), @nestjs/throttler 6.7.1, @nestjs/core 12.1.0

## nestjs-L3-08-security-hardening-q08

```yaml
id: nestjs-L3-08-security-hardening-q08
skill: nestjs
level: L3
lesson: nestjs-L3-08-security-hardening
format: what-breaks
difficulty: 3
trap: true
tags: [throttler, ttl, units]
source: https://docs.nestjs.com/security/rate-limiting
last-verified: 2026-09-26
status: verified
```

### Stem

A login route should allow 3 attempts per minute. What does this config do?

### Scenario

```ts
ThrottlerModule.forRoot({ throttlers: [{ ttl: 60, limit: 3 }] })
```

### Options

- A) It allows 3 attempts per minute, exactly as intended by the `ttl: 60` setting
- B) It throttles almost nothing: `ttl` is 60 ms, so the window keeps expiring
- C) It rejects boot, since `ttl` below 1000 is invalid for the throttler
- D) It blocks each client for 60 minutes after their third failed attempt

### Answer

B

### Why

"The `ttl` is now in **milliseconds**" (since v5); 60 means a 60 ms window,
so ordinary clients never hit the limit (real run: ten requests 30 ms apart,
all 200). Write `ttl: 60000` or `seconds(60)`.

### Why not

- A) That reading is the pre-v5 seconds unit.
- C) Any positive number is accepted.
- D) `blockDuration` defaults to the `ttl`, which is 60 ms here.

## nestjs-L3-08-security-hardening-q09

```yaml
id: nestjs-L3-08-security-hardening-q09
skill: nestjs
level: L3
lesson: nestjs-L3-08-security-hardening
format: predict-output
difficulty: 4
tags: [throttler, skip-throttle, metadata]
source: https://docs.nestjs.com/security/rate-limiting
last-verified: 2026-09-26
status: verified
```

### Stem

Same global guard, `limit: 3`. What are the statuses of five `GET /b` calls?

### Code

```ts
@SkipThrottle()
@Controller()
export class C {
  @Get('a') a() { return 'a'; }

  @SkipThrottle({ default: false })
  @Get('b') b() { return 'b'; }
}
```

### Answer

`200,200,200,429,429`

### Why

`@SkipThrottle()` on the class skips every route, and
`@SkipThrottle({ default: false })` on a route negates that for the
`default` throttler, so `/b` is limited again (real run: `/a` answered 200
five times).

### Verified-output

```text
unskipped /b 200,200,200,429,429
```

docker node:22 (v22.23.3), @nestjs/throttler 6.7.1, @nestjs/core 12.1.0

## nestjs-L3-08-security-hardening-q10

```yaml
id: nestjs-L3-08-security-hardening-q10
skill: nestjs
level: L3
lesson: nestjs-L3-08-security-hardening
format: what-breaks
difficulty: 4
trap: true
tags: [throttler, proxies, trackers]
source: https://docs.nestjs.com/security/rate-limiting
last-verified: 2026-09-26
status: verified
```

### Stem

The API moves behind a load balancer that adds `X-Forwarded-For`. Nothing
else changes. What happens under normal traffic?

### Scenario

```ts
// main.ts: no 'trust proxy' setting
{ provide: APP_GUARD, useClass: ThrottlerGuard } // limit 100 per minute
```

### Options

- A) Nothing changes, since the guard reads `X-Forwarded-For` by default
- B) Each client gets its own limit, keyed by the load balancer's port
- C) All clients share the proxy's IP as tracker and get 429 together
- D) Rate limiting turns off, since `req.ip` is empty behind a proxy

### Answer

C

### Why

The default tracker is `req.ip`, which is the proxy's address until the adapter
trusts the proxy; then every user draws from one bucket (real run: three
different `X-Forwarded-For` values all got 429 on a `limit: 1` route). Set
`app.set('trust proxy', ...)` and/or override `getTracker()`.

### Why not

- A) Forwarded headers are ignored unless the proxy is trusted.
- B) Ports are not part of the tracker.
- D) `req.ip` is set to the proxy's address, not left empty.

## nestjs-L3-08-security-hardening-q11

```yaml
id: nestjs-L3-08-security-hardening-q11
skill: nestjs
level: L3
lesson: nestjs-L3-08-security-hardening
format: mcq
difficulty: 3
tags: [throttler, storage, horizontal-scaling]
source: https://docs.nestjs.com/security/rate-limiting
last-verified: 2026-09-26
status: verified
```

### Stem

The login limit is 5 per minute with the default storage, and the API runs
4 replicas behind round-robin. How many attempts per minute can one client
make?

### Options

- A) 5, since `ThrottlerGuard` syncs its counters across all replicas
- B) Up to 20, since each replica keeps its own in-memory counters
- C) 5 per replica only while sticky sessions are enabled on the balancer
- D) 1, since the limit is divided evenly across the replicas at startup

### Answer

B

### Why

"The built-in storage is an in-memory cache", so each process counts only
what it sees; "for distributed servers, you can use the community storage
provider for Redis to have a single source of truth".

### Why not

- A) The default storage has no cross-process sync.
- C) Round-robin spreads requests over replicas regardless of stickiness.
- D) Nothing divides the limit between processes.

## nestjs-L3-08-security-hardening-q12

```yaml
id: nestjs-L3-08-security-hardening-q12
skill: nestjs
level: L3
lesson: nestjs-L3-08-security-hardening
format: fill-blank
difficulty: 3
tags: [throttler, throttle-decorator, named-throttlers]
source: https://docs.nestjs.com/security/rate-limiting
last-verified: 2026-09-26
status: verified
```

### Stem

The root config defines one unnamed throttler. Fill the key so this route
allows one call per minute.

### Code

```ts
@Throttle({ ____: { limit: 1, ttl: 60000 } })
@Get('one')
one() { return 'one'; }
```

### Answer

`default`

### Why

Since v5, `@Throttle()` takes an object keyed by throttler name; "if you
didn't set a name in the root options, use the key `default`" (real run:
`200,429,429`).
