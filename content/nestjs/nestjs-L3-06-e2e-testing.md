---
lesson: nestjs-L3-06-e2e-testing
title: E2E testing with supertest
skill: nestjs
track: testing
level: L3
status: verified
version-pin: "NestJS 12.x (Node 22)"
question-count: 12
updated: 2026-09-26
---

## nestjs-L3-06-e2e-testing-q01

```yaml
id: nestjs-L3-06-e2e-testing-q01
skill: nestjs
level: L3
lesson: nestjs-L3-06-e2e-testing
format: what-breaks
difficulty: 3
trap: true
tags: [e2e, global-pipes, test-setup]
source: https://docs.nestjs.com/fundamentals/testing
last-verified: 2026-09-26
status: verified
```

### Stem

`main.ts` calls `app.useGlobalPipes(new ValidationPipe())`. The e2e spec
builds the app as shown and posts `{"name":5,"age":"x"}` to a DTO that
requires a string and an integer. What does the test observe?

### Scenario

```ts
const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
app = moduleRef.createNestApplication();
await app.init();
```

### Options

- A) 400 with both validation messages, the same as the deployed app
- B) 201 echoing the invalid body, because `main.ts` never runs in the test
- C) 500, because the DTO's decorators need the pipe to be registered first
- D) 400 with only the first failed property reported, then it stops there

### Answer

B

### Why

`createNestApplication()` builds a fresh app from the module; anything
`main.ts` configures on the app object (global pipes, prefix, CORS) is absent
unless the spec repeats it (real run: `201 {"created":{"name":5,"age":"x"}}`,
then 400 once the spec called `useGlobalPipes`). Register such pipes with
`APP_PIPE` in a module, or share one setup function.

### Why not

- A) Only true if the spec registers the pipe itself.
- C) Without a pipe, the validation decorators are simply never read.
- D) `ValidationPipe` reports every failed constraint by default.

## nestjs-L3-06-e2e-testing-q02

```yaml
id: nestjs-L3-06-e2e-testing-q02
skill: nestjs
level: L3
lesson: nestjs-L3-06-e2e-testing
format: fill-blank
difficulty: 3
tags: [e2e, override-module, testing-module]
source: https://docs.nestjs.com/fundamentals/testing
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so the whole `CatsModule` is replaced for this test.

### Code

```ts
const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
  .overrideModule(CatsModule)
  .____(AlternateCatsModule)
  .compile();
```

### Answer

`useModule`

### Why

The other override methods return `useClass`/`useValue`/`useFactory`;
"`overrideModule()`, on the other hand, returns an object with the
`useModule()` method" (real run: `GET /cats` answered from the alternate
module's service, `{"data":["alt"]}`).

## nestjs-L3-06-e2e-testing-q03

```yaml
id: nestjs-L3-06-e2e-testing-q03
skill: nestjs
level: L3
lesson: nestjs-L3-06-e2e-testing
format: debug-snippet
difficulty: 3
tags: [e2e, supertest, http-server]
source: https://docs.nestjs.com/fundamentals/testing
last-verified: 2026-09-26
status: verified
```

### Stem

A spec fails with `TypeError: app.address is not a function`. What fixes it?

### Code

```ts
app = moduleRef.createNestApplication();
await app.init();
const res = await request(app).get('/cats');
```

### Options

- A) Call `await app.listen(0)` before passing the `app` object to supertest
- B) Import supertest with `import * as request from 'supertest'`
- C) Replace `app.init()` with `app.getHttpAdapter().init()` in setup
- D) Pass `app.getHttpServer()` to `request()` instead of the Nest app

### Answer

D

### Why

supertest needs the underlying Node HTTP server (or a request handler), and
"the test passes `request()` a reference to the HTTP listener that underlies
Nest" via `request(app.getHttpServer())`; the Nest application object is
neither (real run: the `TypeError` above).

### Why not

- A) Listening does not turn the Nest app object into an `http.Server`.
- B) The import style is unrelated to what is passed in.
- C) There is no such adapter method; `app.init()` is correct.

## nestjs-L3-06-e2e-testing-q04

```yaml
id: nestjs-L3-06-e2e-testing-q04
skill: nestjs
level: L3
lesson: nestjs-L3-06-e2e-testing
format: what-breaks
difficulty: 4
trap: true
tags: [e2e, supertest, promises]
source: https://github.com/forwardemail/supertest/blob/v7.3.0/README.md
last-verified: 2026-09-26
status: verified
```

### Stem

`GET /cats` returns 200. What does Vitest report for this test?

### Scenario

```ts
it('/GET cats', () => {
  request(app.getHttpServer()).get('/cats').expect(500);
});
```

### Options

- A) A failure: `expected 500 "Internal Server Error", got 200 "OK"`
- B) An "unhandled rejection" error reported after the test file finishes
- C) A pass: the request is never sent, so no assertion ever runs at all
- D) A timeout, since the callback returns before supertest settles its work

### Answer

C

### Why

A supertest chain is lazy and only runs when `.end()` or `.then()` is called;
nothing is awaited or returned here, so the test body finishes with no
request made (real run: `1 passed`). Returning or awaiting the chain made the
same assertion fail with the message in A.

### Why not

- A) That output needs the chain to be returned or awaited.
- B) No promise is created, so nothing rejects later.
- D) The callback is synchronous and returns immediately; nothing is pending.

## nestjs-L3-06-e2e-testing-q05

```yaml
id: nestjs-L3-06-e2e-testing-q05
skill: nestjs
level: L3
lesson: nestjs-L3-06-e2e-testing
format: debug-snippet
difficulty: 4
trap: true
tags: [e2e, app-guard, override-provider]
source: https://docs.nestjs.com/fundamentals/testing
last-verified: 2026-09-26
status: verified
```

### Stem

`AppModule` registers `{ provide: APP_GUARD, useClass: JwtAuthGuard }`. The
spec below still gets 401 on every route. What fixes it?

### Code

```ts
const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
  .overrideGuard(JwtAuthGuard)
  .useValue({ canActivate: () => true })
  .compile();
```

### Options

- A) Call `overrideProvider(APP_GUARD)` with the stub guard as its value
- B) Use `useExisting: JwtAuthGuard` for `APP_GUARD`, list the guard, then override it
- C) Move the `.overrideGuard(...)` call after `.compile()` so it applies to the built app
- D) Mark `JwtAuthGuard` as `@Global()` so the override can reach its module

### Answer

B

### Why

With `useClass`, Nest instantiates the guard anonymously behind the multi
`APP_GUARD` token, so there is no `JwtAuthGuard` provider to override (real
run: 401 for both `overrideGuard` and `overrideProvider`). The docs switch to
`useExisting` and list the class as a provider; then
`.overrideProvider(JwtAuthGuard)` applied (real run: 200).

### Why not

- A) `APP_GUARD` is a multi-provider token shared by every global guard.
- C) Overrides must be declared before `compile()`.
- D) `@Global()` applies to modules, not guards.

## nestjs-L3-06-e2e-testing-q06

```yaml
id: nestjs-L3-06-e2e-testing-q06
skill: nestjs
level: L3
lesson: nestjs-L3-06-e2e-testing
format: predict-output
difficulty: 4
tags: [e2e, request-scope, context-id]
source: https://docs.nestjs.com/fundamentals/testing
last-verified: 2026-09-26
status: verified
```

### Stem

`RequestLog` is request-scoped and the controller pushes `'findAll'` into its
`entries` on each `GET /cats`. What does the last line print?

### Code

```ts
const contextId = ContextIdFactory.create();
vi.spyOn(ContextIdFactory, 'getByRequest').mockImplementation(() => contextId);

await request(app.getHttpServer()).get('/cats');
await request(app.getHttpServer()).get('/cats');

const log = await moduleRef.resolve(RequestLog, contextId);
console.log(JSON.stringify(log.entries));
```

### Answer

`["findAll","findAll"]`

### Why

Forcing `getByRequest()` to return one pre-made id makes Nest build every
request's sub-tree under that id, so both requests share one `RequestLog`
and the test can resolve it afterwards. Without the spy, `resolve()` created
a fresh, empty instance (`[]`).

### Verified-output

```text
["findAll","findAll"]
```

vitest 4.1.11, docker node:22 (v22.23.3), @nestjs/testing 12.1.0

## nestjs-L3-06-e2e-testing-q07

```yaml
id: nestjs-L3-06-e2e-testing-q07
skill: nestjs
level: L3
lesson: nestjs-L3-06-e2e-testing
format: fill-blank
difficulty: 3
variant-of: nestjs-L3-06-e2e-testing-q06
tags: [e2e, context-id, spies]
source: https://docs.nestjs.com/fundamentals/testing
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the method to spy on so every incoming request lands in one DI sub-tree.

### Code

```ts
const contextId = ContextIdFactory.create();
vi.spyOn(ContextIdFactory, '____').mockImplementation(() => contextId);
```

### Answer

`getByRequest`

### Why

Nest calls `ContextIdFactory.getByRequest()` to find the context id of each
incoming request; replacing it pins all requests to `contextId`, which the
test then passes to `moduleRef.resolve()`.

## nestjs-L3-06-e2e-testing-q08

```yaml
id: nestjs-L3-06-e2e-testing-q08
skill: nestjs
level: L3
lesson: nestjs-L3-06-e2e-testing
format: mcq
difficulty: 4
tags: [testing-module, http-adapter-host, compile]
source: https://docs.nestjs.com/fundamentals/testing
last-verified: 2026-09-26
status: verified
```

### Stem

A provider reads `HttpAdapterHost.httpAdapter` in its constructor. In a spec
that only calls `compile()`, what does it see?

### Options

- A) The Express adapter, since `@nestjs/platform-express` is installed
- B) A lazily created proxy that resolves to the adapter on first access
- C) An error during `compile()`, since `HttpAdapterHost` is not provided
- D) `undefined`, since no HTTP adapter or server exists at compile time

### Answer

D

### Why

"When your application is compiled with the `compile()` method,
`HttpAdapterHost#httpAdapter` is still undefined, because no HTTP adapter or
server has been created" (real run: `undefined` after `compile()`, `object`
after `createNestApplication()`).

### Why not

- A) Installing the platform does not create an adapter; the app does.
- B) There is no proxy; the property is simply unset.
- C) `HttpAdapterHost` itself is provided; only its adapter is missing.

## nestjs-L3-06-e2e-testing-q09

```yaml
id: nestjs-L3-06-e2e-testing-q09
skill: nestjs
level: L3
lesson: nestjs-L3-06-e2e-testing
format: mcq
difficulty: 3
trap: true
tags: [e2e, supertest, assertions]
source: https://github.com/forwardemail/supertest/blob/v7.3.0/README.md
last-verified: 2026-09-26
status: verified
```

### Stem

`GET /cats` returns `{"data":["real"],"meta":{"page":1}}`. The spec asserts
`.expect(200).expect({ data: ['real'] })`. What happens?

### Options

- A) It passes, since the expected object is a subset of the actual body
- B) It passes, but only when `meta` is declared optional in the DTO class
- C) It fails, since `.expect(body)` compares the entire body for equality
- D) It fails, since `.expect()` accepts a string body and not an object

### Answer

C

### Why

Passing an object to `.expect()` asserts deep equality of the whole parsed
body, so extra fields fail the test (real run: `expected {} response body,
got { data: [ 'real' ] }` for an even smaller subset). Use a callback such as
`.expect((res) => expect(res.body).toMatchObject(...))` for partial matches.

### Why not

- A) supertest does not do subset matching for body objects.
- B) DTO declarations play no part in response assertions.
- D) Objects are accepted and compared structurally.

## nestjs-L3-06-e2e-testing-q10

```yaml
id: nestjs-L3-06-e2e-testing-q10
skill: nestjs
level: L3
lesson: nestjs-L3-06-e2e-testing
format: mcq
difficulty: 3
tags: [e2e, supertest, ephemeral-ports]
source: https://github.com/forwardemail/supertest/blob/v7.3.0/README.md
last-verified: 2026-09-26
status: verified
```

### Stem

The spec calls `app.init()` but never `app.listen()`, and
`app.getHttpServer().listening` is `false`. Why do requests still reach the
app?

### Options

- A) supertest binds the non-listening server to an ephemeral port itself
- B) `app.init()` quietly listens on port 3000 whenever it runs in a test
- C) supertest calls the controller methods directly and skips HTTP entirely
- D) `@nestjs/testing` swaps in a fake socket layer when it compiles the app

### Answer

A

### Why

"If the server is not already listening for connections then it is bound to
an ephemeral port for you", so `request(app.getHttpServer())` sends real HTTP
requests without port bookkeeping, and parallel spec files do not collide.

### Why not

- B) `init()` wires the app but opens no port (real run: `listening` false).
- C) Requests go through the full HTTP stack, guards and pipes included.
- D) The testing package does not replace the network layer.

## nestjs-L3-06-e2e-testing-q11

```yaml
id: nestjs-L3-06-e2e-testing-q11
skill: nestjs
level: L3
lesson: nestjs-L3-06-e2e-testing
format: order-steps
difficulty: 3
tags: [e2e, test-setup, global-prefix]
source: https://docs.nestjs.com/fundamentals/testing
last-verified: 2026-09-26
status: verified
```

### Stem

Order a `beforeAll` that stubs the mailer and mirrors `main.ts`'s
`api` global prefix.

### Steps

- A) `app.setGlobalPrefix('api')`
- B) `.overrideProvider(Mailer).useValue(fakeMailer)`
- C) `app = moduleRef.createNestApplication()`
- D) `Test.createTestingModule({ imports: [AppModule] })`
- E) `await app.init()`
- F) `.compile()`

### Answer

D, B, F, C, A, E

### Why

Overrides are chained on the builder before `compile()`; the prefix needs the
application object, so it follows `createNestApplication()`, and it must
precede `init()`, which registers the routes (real run: prefix set after
`init()` → `/api/cats` 404 and `/cats` 200; set before → 200 and 404).

## nestjs-L3-06-e2e-testing-q12

```yaml
id: nestjs-L3-06-e2e-testing-q12
skill: nestjs
level: L3
lesson: nestjs-L3-06-e2e-testing
format: predict-output
difficulty: 3
tags: [e2e, supertest, failures]
source: https://github.com/forwardemail/supertest/blob/v7.3.0/README.md
last-verified: 2026-09-26
status: verified
```

### Stem

`GET /cats` returns 200. What error message does this test fail with?

### Code

```ts
it('fails visibly', async () => {
  await request(app.getHttpServer()).get('/cats').expect(500);
});
```

### Answer

`expected 500 "Internal Server Error", got 200 "OK"`

### Why

Awaiting the chain runs the request and rejects on the first failed
expectation; supertest formats status mismatches with both codes and their
reason phrases, which is how q04's broken test should have failed.

### Verified-output

```text
Error: expected 500 "Internal Server Error", got 200 "OK"
```

vitest 4.1.11, docker node:22 (v22.23.3), supertest 7.3.0
