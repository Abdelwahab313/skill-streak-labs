---
lesson: nestjs-L4-04-fastify-performance
title: Fastify adapter & performance
skill: nestjs
track: advanced
level: L4
status: verified
version-pin: "NestJS 12.x (Node 22)"
question-count: 12
updated: 2026-09-26
---

## nestjs-L4-04-fastify-performance-q01

```yaml
id: nestjs-L4-04-fastify-performance-q01
skill: nestjs
level: L4
lesson: nestjs-L4-04-fastify-performance
format: what-breaks
difficulty: 4
trap: true
tags: [fastify, listen, containers]
source: https://docs.nestjs.com/http/performance
last-verified: 2026-09-26
status: verified
```

### Stem

A service switches to `FastifyAdapter` and deploys in a container, publishing
port 3000. Health checks from outside the container start failing. Why?

### Scenario

```ts
const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter());
await app.listen(3000);
```

### Options

- A) Fastify binds only to `localhost`, so outside connections are refused
- B) Fastify needs `app.register()` for each route before it will respond
- C) Fastify drops HTTP/1.1 keep-alive probes unless `http2: true` is set
- D) Fastify listens on a random port whenever an explicit host is missing

### Answer

A

### Why

"By default, Fastify listens only on the `localhost` interface … To accept
connections on other hosts, specify `'0.0.0.0'`" (real run: bound to `::1`,
connection via the container's eth0 address → `ECONNREFUSED`; with
`'0.0.0.0'` it answered). The Express adapter bound to `::` by default.

### Why not

- B) Nest registers the routes on Fastify itself.
- C) Keep-alive probes work without HTTP/2.
- D) The port given to `listen()` is used as-is.

## nestjs-L4-04-fastify-performance-q02

```yaml
id: nestjs-L4-04-fastify-performance-q02
skill: nestjs
level: L4
lesson: nestjs-L4-04-fastify-performance
format: debug-snippet
difficulty: 4
tags: [fastify, redirects, library-specific]
source: https://github.com/fastify/fastify/blob/v5.12.5/docs/Guides/Migration-Guide-V5.md
last-verified: 2026-09-26
status: verified
```

### Stem

After the Fastify switch this handler returns 500 with
`Called reply with an invalid status code: /login`. What fixes it?

### Code

```ts
@Get()
index(@Res() res) {
  res.redirect(302, '/login');
}
```

### Options

- A) Add `@Redirect()` next to `@Res()` so Nest handles the redirect by itself
- B) Return `{ url: '/login', statusCode: 302 }` while still using `@Res()`
- C) Call `res.redirect('/login', 302)` or `res.status(302).redirect('/login')`
- D) Wrap the call in `res.raw.redirect(302, '/login')` to reach Node's API

### Answer

C

### Why

Fastify 5's `reply.redirect(url, code?)` takes the URL first, so `302` became
the URL and `'/login'` the status code (real run: `FST_ERR_BAD_STATUS_CODE`).
The Nest docs use `res.status(302).redirect('/login')`, which answered 302 in
the same run.

### Why not

- A) With `@Res()` the handler owns the response; `@Redirect()` is ignored.
- B) A returned object is ignored once `@Res()` is injected.
- D) Node's raw `ServerResponse` has no `redirect()` method.

## nestjs-L4-04-fastify-performance-q03

```yaml
id: nestjs-L4-04-fastify-performance-q03
skill: nestjs
level: L4
lesson: nestjs-L4-04-fastify-performance
format: predict-output
difficulty: 4
trap: true
tags: [fastify, middleware, raw-request]
source: https://docs.nestjs.com/http/performance
last-verified: 2026-09-26
status: verified
```

### Stem

On the Fastify adapter, this class middleware is bound with
`forRoutes('*path')`. What does it log for `GET /q?a=1`?

### Code

```ts
use(req: any, res: any, next: () => void) {
  console.log(req.constructor.name, typeof res.status, JSON.stringify(req.query));
  next();
}
```

### Answer

`IncomingMessage undefined {"a":"1"}`

### Why

"Middleware functions receive the raw `req` and `res` objects instead of
Fastify's wrappers", because Nest runs them through `@fastify/middie`: Node's
`ServerResponse` has no `status()`, so Express-style `res.status(403).json()`
throws. The query string is still parsed.

### Verified-output

```text
IncomingMessage undefined {"a":"1"}
```

docker node:22 (v22.23.3), @nestjs/platform-fastify 12.1.0, fastify 5.12.5

## nestjs-L4-04-fastify-performance-q04

```yaml
id: nestjs-L4-04-fastify-performance-q04
skill: nestjs
level: L4
lesson: nestjs-L4-04-fastify-performance
format: predict-output
difficulty: 4
trap: true
tags: [fastify, body-limit, express]
source: https://github.com/fastify/fastify/blob/v5.12.5/docs/Reference/Server.md
last-verified: 2026-09-26
status: verified
```

### Stem

The same app posts a 200 KB JSON body to `@Post('body')` on each adapter
with default settings. What two statuses come back?

### Code

```ts
const big = JSON.stringify({ s: 'x'.repeat(200 * 1024) });
for (const adapter of ['fastify', 'express'])
  console.log(adapter, (await post(adapter, '/body', big)).status);
```

### Answer

`fastify 201` and `express 413`

### Why

Fastify's `bodyLimit` defaults to 1048576 bytes (1 MiB), while Express's JSON
parser defaults to `'100kb'` (real run: Express rejected with
`limit: 102400`). Switching adapters silently changes which payloads get
through, in both directions.

### Verified-output

```text
fastify 201
express 413
```

docker node:22 (v22.23.3), @nestjs/platform-fastify 12.1.0, @nestjs/platform-express 12.1.0

## nestjs-L4-04-fastify-performance-q05

```yaml
id: nestjs-L4-04-fastify-performance-q05
skill: nestjs
level: L4
lesson: nestjs-L4-04-fastify-performance
format: what-breaks
difficulty: 4
trap: true
tags: [fastify, cors, preflight]
source: https://docs.nestjs.com/security/cors
last-verified: 2026-09-26
status: verified
```

### Stem

An SPA on another origin calls `PUT /profile`. The API moves from Express to
Fastify with `app.enableCors()` unchanged. What happens?

### Scenario

```ts
app.enableCors(); // no options, before and after the switch
```

### Options

- A) Nothing changes, since `enableCors()` has the same defaults on every adapter
- B) The preflight omits `PUT`, since Fastify's default allows GET, HEAD, POST
- C) Every cross-origin request fails, since Fastify needs `@fastify/cors`
- D) The `PUT` succeeds, but response headers become unreadable to the SPA

### Answer

B

### Why

"The Express cors package answers `GET,HEAD,PUT,PATCH,POST,DELETE`, while
@fastify/cors answers only the CORS-safelisted methods: `GET,HEAD,POST`", so
the browser blocks the `PUT` at preflight (real run on Fastify:
`GET,HEAD,POST`). List `methods` explicitly.

### Why not

- A) The two underlying packages have different defaults.
- C) Nest wires `@fastify/cors` for you when you call `enableCors()`.
- D) The request never gets past the preflight.

## nestjs-L4-04-fastify-performance-q06

```yaml
id: nestjs-L4-04-fastify-performance-q06
skill: nestjs
level: L4
lesson: nestjs-L4-04-fastify-performance
format: debug-snippet
difficulty: 5
trap: true
tags: [fastify, route-config, upgrades]
source: https://github.com/fastify/fastify/blob/v5.12.5/docs/Guides/Migration-Guide-V5.md
last-verified: 2026-09-26
status: verified
```

### Stem

This handler, copied from an older example, returns 500 with
`Cannot read properties of undefined (reading 'output')` on Fastify 5. What
fixes it?

### Code

```ts
@RouteConfig({ output: 'hello world' })
@Get()
index(@Req() req) {
  return req.routeConfig.output;
}
```

### Options

- A) Move `@RouteConfig()` below `@Get()` so it is applied to the route first
- B) Read the value as `Reflect.getMetadata('output', req)` inside the handler
- C) Import `RouteConfig` from `@nestjs/common` instead of the Fastify package
- D) Read it from `req.routeOptions.config.output`, where Fastify 5 exposes it

### Answer

D

### Why

Fastify deprecated `request.routeConfig` ("Use `request.routeOptions.config`",
FSTDEP016) and v5 no longer provides it (real run: `routeConfig` undefined,
`routeOptions.config` = `{"output":"hello world",…}`).

### Why not

- A) Decorator order does not change where Fastify exposes the config.
- B) The config is not stored as reflect metadata on the request.
- C) `RouteConfig` is exported by `@nestjs/platform-fastify`.

## nestjs-L4-04-fastify-performance-q07

```yaml
id: nestjs-L4-04-fastify-performance-q07
skill: nestjs
level: L4
lesson: nestjs-L4-04-fastify-performance
format: what-breaks
difficulty: 3
tags: [fastify, library-specific, responses]
source: https://docs.nestjs.com/http/performance
last-verified: 2026-09-26
status: verified
```

### Stem

A CSV export handler uses `@Res()`. What happens after the Fastify switch?

### Scenario

```ts
@Get('export')
export(@Res() res) {
  res.json({ rows: this.rows() });
}
```

### Options

- A) It works, since Nest maps `res.json()` onto the Fastify reply for you
- B) It works, but the response is sent as `text/plain` instead of JSON
- C) The request hangs, since the reply is never actually sent to the client
- D) It returns 500 with `TypeError: res.json is not a function` in the log

### Answer

D

### Why

`@Res()` injects the library-specific response, a Fastify `Reply`, which has
`send()` but no `json()` (real run: `TypeError: res.json is not a function`).
"Recipes that rely on Express may not work": return the value and let Nest
serialize it, or call `res.send()`.

### Why not

- A) Nest does not shim Express methods onto the Fastify reply.
- B) The call throws before anything is sent.
- C) The thrown error is turned into a 500 by the exceptions layer.

## nestjs-L4-04-fastify-performance-q08

```yaml
id: nestjs-L4-04-fastify-performance-q08
skill: nestjs
level: L4
lesson: nestjs-L4-04-fastify-performance
format: fill-blank
difficulty: 2
tags: [fastify, adapter, bootstrap]
source: https://docs.nestjs.com/http/performance
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank to run the app on Fastify.

### Code

```ts
const app = await NestFactory.create<NestFastifyApplication>(
  AppModule,
  new ____(),
);
```

### Answer

`FastifyAdapter`

### Why

Nest is framework-independent through adapters; passing `FastifyAdapter` from
`@nestjs/platform-fastify` as the second argument replaces the default
Express adapter.

## nestjs-L4-04-fastify-performance-q09

```yaml
id: nestjs-L4-04-fastify-performance-q09
skill: nestjs
level: L4
lesson: nestjs-L4-04-fastify-performance
format: fill-blank
difficulty: 3
tags: [fastify, e2e, inject]
source: https://docs.nestjs.com/fundamentals/testing
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the call that must finish before `app.inject()` in a Fastify e2e test.

### Code

```ts
app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
await app.init();
await app.getHttpAdapter().getInstance().____();
const result = await app.inject({ method: 'GET', url: '/cats' });
```

### Answer

`ready`

### Why

Fastify loads its plugins asynchronously, and the docs' Fastify testing setup
awaits the instance's `ready()` before injecting; `inject()` then runs the
request in memory without opening a port (real run: `200 ["tom"]`).

## nestjs-L4-04-fastify-performance-q10

```yaml
id: nestjs-L4-04-fastify-performance-q10
skill: nestjs
level: L4
lesson: nestjs-L4-04-fastify-performance
format: mcq
difficulty: 3
tags: [fastify, express, tradeoffs]
source: https://docs.nestjs.com/http/performance
last-verified: 2026-09-26
status: verified
```

### Stem

Fastify is "significantly faster than Express". Why does Nest still default
to Express?

### Options

- A) Express has a huge set of compatible middleware usable out of the box
- B) Fastify cannot run the guards, pipes and interceptors Nest depends on
- C) The Fastify adapter lacks support for global prefixes and versioning
- D) Nest's DI container only supports the Express request object shape

### Answer

A

### Why

"Nest still uses Express as the default HTTP provider because Express is
widely used, well known, and has an enormous set of compatible middleware,
which is available to Nest users out of the box." Fastify fits when raw speed
is the priority and the Express-specific pieces can be swapped.

### Why not

- B) Enhancers are platform-agnostic and run on both adapters.
- C) Both features work on both adapters.
- D) The DI container is independent of the HTTP platform.

## nestjs-L4-04-fastify-performance-q11

```yaml
id: nestjs-L4-04-fastify-performance-q11
skill: nestjs
level: L4
lesson: nestjs-L4-04-fastify-performance
format: mcq
difficulty: 4
variant-of: nestjs-L4-04-fastify-performance-q04
tags: [fastify, body-limit, adapter-options]
source: https://docs.nestjs.com/http/performance
last-verified: 2026-09-26
status: verified
```

### Stem

On the Fastify adapter, a bulk-import route must accept 2 MB JSON bodies,
which currently get 413. Where do you raise the limit?

### Options

- A) `@Body({ limit: '5mb' })` on the bulk-import handler's parameter
- B) `process.env.BODY_LIMIT = '5mb'`, read by the adapter when it starts
- C) `new FastifyAdapter({ bodyLimit: 5 * 1024 * 1024 })` in `main.ts`
- D) `app.use(express.json({ limit: '5mb' }))` before the listen call

### Answer

C

### Why

"You can pass options to the Fastify instance through the `FastifyAdapter`
constructor", and `bodyLimit` is the Fastify server option that caps
payloads (a per-parser `app.useBodyParser('application/json', { bodyLimit })`
also exists) (real run: a 2 MB body got 413 by default and 201 with
`bodyLimit: 5 * 1024 * 1024`).

### Why not

- A) `@Body()` takes a property name or pipes, not parser limits.
- B) Neither Nest nor Fastify reads a body limit from the environment.
- D) Express's parser does not run in front of Fastify's body parsing.

## nestjs-L4-04-fastify-performance-q12

```yaml
id: nestjs-L4-04-fastify-performance-q12
skill: nestjs
level: L4
lesson: nestjs-L4-04-fastify-performance
format: order-steps
difficulty: 3
tags: [fastify, e2e, inject]
source: https://docs.nestjs.com/fundamentals/testing
last-verified: 2026-09-26
status: verified
```

### Stem

Order a Fastify e2e test that sends one in-memory request.

### Steps

- A) `await app.getHttpAdapter().getInstance().ready()`
- B) `await app.close()`
- C) `const result = await app.inject({ method: 'GET', url: '/cats' })`
- D) `app = moduleRef.createNestApplication(new FastifyAdapter())`
- E) `await app.init()`
- F) `moduleRef = await Test.createTestingModule({ ... }).compile()`

### Answer

F, D, E, A, C, B

### Why

The adapter is chosen when the app is created from the compiled module;
`init()` wires Nest's routes, `ready()` waits for Fastify's plugins, and only
then does `inject()` exercise the full pipeline without a socket (real run:
`200 ["tom"]`); `close()` tears it down.
