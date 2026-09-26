---
lesson: nestjs-L1-02-controllers-routing
title: Controllers & routing
skill: nestjs
track: request-lifecycle
level: L1
status: verified
version-pin: "NestJS 12.x (Node 22)"
question-count: 12
updated: 2026-09-26
---

## nestjs-L1-02-controllers-routing-q01

```yaml
id: nestjs-L1-02-controllers-routing-q01
skill: nestjs
level: L1
lesson: nestjs-L1-02-controllers-routing
format: mcq
difficulty: 1
tags: [status-codes, post, http-code]
source: https://docs.nestjs.com/controllers
last-verified: 2026-09-26
status: verified
```

### Stem

A `@Post()` handler returns `{ got: body }` and has no other decorators.
Which status code does the client receive?

### Options

- A) 200, the same default Nest uses for every HTTP verb
- B) 201, the POST default unless `@HttpCode()` overrides it
- C) 202, because Nest treats POST handlers as async work
- D) 204, because a POST creates state and returns no body

### Answer

B

### Why

The docs: "The response's status code is 200 by default, except for POST
requests, which use 201." `@HttpCode()` overrides it per handler (a real run
returned `201 {"got":{"a":1}}`).

### Why not

- A) Plain Express `res.json()` behavior; Nest adds the POST exception.
- C) 202 Accepted is a semantic choice you opt into with `@HttpCode(202)`.
- D) Nest serializes whatever the handler returns; nothing forces an empty
  body.

## nestjs-L1-02-controllers-routing-q02

```yaml
id: nestjs-L1-02-controllers-routing-q02
skill: nestjs
level: L1
lesson: nestjs-L1-02-controllers-routing
format: predict-output
difficulty: 2
trap: true
tags: [route-params, types, pipes]
source: https://docs.nestjs.com/application/validation
last-verified: 2026-09-26
status: verified
```

### Stem

No pipes are configured anywhere. What body does `GET /cats/42` return?

### Code

```ts
@Controller('cats')
export class CatsController {
  @Get(':id')
  one(@Param('id') id: number) {
    return { id, type: typeof id };
  }
}
```

### Answer

`{"id":"42","type":"string"}`

### Why

Route parameters arrive from the URL as strings. The `: number` annotation is
erased at compile time and Nest does not convert on its own; conversion needs
`ParseIntPipe` or `ValidationPipe({ transform: true })`.

### Verified-output

```text
GET /cats/42 -> 200 {"id":"42","type":"string"}
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3; the harness prints `METHOD path -> status body`

## nestjs-L1-02-controllers-routing-q03

```yaml
id: nestjs-L1-02-controllers-routing-q03
skill: nestjs
level: L1
lesson: nestjs-L1-02-controllers-routing
format: predict-output
difficulty: 2
trap: true
tags: [route-order, route-params, static-routes]
source: https://docs.nestjs.com/controllers
last-verified: 2026-09-26
status: verified
```

### Stem

What body does `GET /cats/breed` return?

### Code

```ts
@Controller('cats')
export class CatsController {
  @Get(':id')
  one(@Param('id') id: string) {
    return { id };
  }

  @Get('breed')
  breed() {
    return 'breed-route';
  }
}
```

### Answer

`{"id":"breed"}`

### Why

Routes are registered in declaration order and the first match wins, so
`:id` captures `breed` before the static route is ever tried. The docs say to
declare parameterized paths after static ones; v12's opt-in
`routeResolutionStrategy: 'specificity'` also fixes it, but the default is
`'declaration'`.

### Verified-output

```text
GET /cats/breed -> 200 {"id":"breed"}
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3; the harness prints `METHOD path -> status body`

## nestjs-L1-02-controllers-routing-q04

```yaml
id: nestjs-L1-02-controllers-routing-q04
skill: nestjs
level: L1
lesson: nestjs-L1-02-controllers-routing
format: fill-blank
difficulty: 1
tags: [status-codes, decorators, http-code]
source: https://docs.nestjs.com/controllers
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so this POST handler answers 202 instead of the default.

### Code

```ts
@Post('accepted')
@____(202)
accept() {
  return 'queued';
}
```

### Answer

`HttpCode`

### Why

`@HttpCode()` (from `@nestjs/common`) sets a static status code for a handler.
For a status decided at runtime, throw an exception or use the library
response object instead.

## nestjs-L1-02-controllers-routing-q05

```yaml
id: nestjs-L1-02-controllers-routing-q05
skill: nestjs
level: L1
lesson: nestjs-L1-02-controllers-routing
format: debug-snippet
difficulty: 2
tags: [res-decorator, library-specific, responses]
source: https://docs.nestjs.com/controllers
last-verified: 2026-09-26
status: verified
```

### Stem

Requests to this endpoint never finish; the client eventually times out.
What is wrong?

### Code

```ts
@Get('report')
report(@Res() res: Response) {
  return { ready: true };
}
```

### Options

- A) Injecting `@Res()` hands the response to you; the return value is ignored
- B) Handlers that inject `@Res()` must be `async` so Nest can await the result
- C) A handler returning a literal object needs `@HttpCode(200)` to be sent
- D) `Response` must come from `@nestjs/common`, or Nest cannot serialize it

### Answer

A

### Why

`@Res()` switches the handler to library-specific mode: "you become
responsible for managing the response" — call `res.json(...)`, or use
`@Res({ passthrough: true })` to keep Nest's standard handling. In a real run
the request hung until the client aborted it.

### Why not

- B) Sync handlers are fine; async-ness does not change who sends the
  response.
- C) The default status applies automatically in standard mode; `@HttpCode`
  never gates sending.
- D) `Response` is the Express type here; the import is a compile-time
  annotation and does not change runtime behavior.

## nestjs-L1-02-controllers-routing-q06

```yaml
id: nestjs-L1-02-controllers-routing-q06
skill: nestjs
level: L1
lesson: nestjs-L1-02-controllers-routing
format: predict-output
difficulty: 2
tags: [express-5, wildcards, route-params]
min-version: "NestJS 11"
source: https://expressjs.com/en/guide/migrating-5/
last-verified: 2026-09-26
status: verified
```

### Stem

NestJS 11+ runs on Express 5. What body does `GET /files/a/b/c.txt` return?

### Code

```ts
@Controller('files')
export class FilesController {
  @Get('*path')
  wild(@Param('path') p: unknown) {
    return { p };
  }
}
```

### Answer

`{"p":["a","b","c.txt"]}`

### Why

Express 5 (path-to-regexp 8) requires named wildcards, and a wildcard captures
the matched segments as an array, not a single string. Code written for Express
4 that calls `p.split('/')` breaks here.

### Verified-output

```text
GET /files/a/b/c.txt -> 200 {"p":["a","b","c.txt"]}
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, express 5.2.1, TypeScript 6.0.3; the harness prints `METHOD path -> status body`

## nestjs-L1-02-controllers-routing-q07

```yaml
id: nestjs-L1-02-controllers-routing-q07
skill: nestjs
level: L1
lesson: nestjs-L1-02-controllers-routing
format: mcq
difficulty: 2
tags: [express-5, wildcards, upgrades]
min-version: "NestJS 11"
source: https://docs.nestjs.com/controllers
last-verified: 2026-09-26
status: verified
```

### Stem

After an upgrade to NestJS 12, a controller still declares `@Get('*')` under
`@Controller('old')`. What happens at startup?

### Options

- A) Startup fails with a path-to-regexp error about a missing parameter name
- B) The route registers literally and matches only a path containing `*`
- C) The route silently matches exactly one path segment below `/old`
- D) A `LegacyRouteConverter` warning is logged and it becomes `/old/{*path}`

### Answer

D

### Why

Express 5 needs named wildcards (`*splat`, `{*splat}`). Nest detects the old
form and logs `Unsupported route path: "/old/*" … Attempting to auto-convert
to "/old/{*path}"...`, then registers the converted route (captured from a
real v12 run). Treat the warning as a to-do; rewrite the path yourself.

### Why not

- A) Raw `path-to-regexp` 8 does reject it (`TypeError: Missing parameter
  name at index 6: /old/*` on 8.4.2), but Nest converts before it gets there.
- B) `*` is not treated as a literal; it is converted into a named wildcard.
- C) The converted `{*path}` matches any depth, not one segment.

### Verified-output

```text
[Nest] 96  - 09/26/2026, 10:48:53 AM     LOG [NestFactory] Starting Nest application...
[Nest] 96  - 09/26/2026, 10:48:53 AM     LOG [InstanceLoader] AppModule dependencies initialized +4ms
[Nest] 96  - 09/26/2026, 10:48:53 AM     LOG [RoutesResolver] OldController {/old}: +2ms
[Nest] 96  - 09/26/2026, 10:48:53 AM    WARN [LegacyRouteConverter] Unsupported route path: "/old/*". In previous versions, the symbols ?, *, and + were used to denote optional or repeating path parameters. The latest version of "path-to-regexp" now requires the use of named parameters. For example, instead of using a route like /users/* to capture all routes starting with "/users", you should use /users/*path. For more details, refer to the migration guide. Attempting to auto-convert to "/old/{*path}"...
[Nest] 96  - 09/26/2026, 10:48:53 AM     LOG [RouterExplorer] Mapped {/old/*, GET} route +0ms
[Nest] 96  - 09/26/2026, 10:48:53 AM     LOG [NestApplication] Nest application successfully started +1ms
GET /old/a -> 200 old
GET /old/a/b/c -> 200 old
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3, default logger with `NO_COLOR=1`, then two GET requests

## nestjs-L1-02-controllers-routing-q08

```yaml
id: nestjs-L1-02-controllers-routing-q08
skill: nestjs
level: L1
lesson: nestjs-L1-02-controllers-routing
format: predict-output
difficulty: 3
trap: true
tags: [express-5, query-parser, query-params]
min-version: "NestJS 11"
source: https://expressjs.com/en/guide/migrating-5/
last-verified: 2026-09-26
status: verified
```

### Stem

Default NestJS 12 app on the Express adapter, no extra settings. What body
does `GET /q?filter[name]=tom` return?

### Code

```ts
@Controller('q')
export class QController {
  @Get()
  get(@Query() q: Record<string, unknown>) {
    return q;
  }
}
```

### Answer

`{"filter[name]":"tom"}`

### Why

Express 5 changed the default query parser from `extended` (qs) to `simple`,
so bracket keys are no longer expanded into nested objects. On a
`NestExpressApplication`, `app.set('query parser', 'extended')` restores
`{"filter":{"name":"tom"}}` (both outputs captured from real runs).

### Verified-output

```text
GET /q?filter[name]=tom -> 200 {"filter[name]":"tom"}
GET /q?filter[name]=tom -> 200 {"filter":{"name":"tom"}} (app.set('query parser', 'extended'))
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, express 5.2.1, TypeScript 6.0.3; the harness prints `METHOD path -> status body`

## nestjs-L1-02-controllers-routing-q09

```yaml
id: nestjs-L1-02-controllers-routing-q09
skill: nestjs
level: L1
lesson: nestjs-L1-02-controllers-routing
format: mcq
difficulty: 2
trap: true
tags: [status-codes, delete, empty-response]
source: https://docs.nestjs.com/controllers
last-verified: 2026-09-26
status: verified
```

### Stem

A `@Delete(':id')` handler performs the delete and returns nothing. What does
the client receive?

### Options

- A) 204 No Content, because the handler produced no response body
- B) 404 Not Found, because `undefined` signals a missing resource
- C) 200 OK with an empty body, the default for non-POST handlers
- D) 500, because a handler that returns `undefined` counts as a fault

### Answer

C

### Why

The default status is 200 for every verb except POST, and Nest does not
switch to 204 when the result is empty (real run: `200` with an empty body).
If the API contract says 204, declare it with `@HttpCode(204)`.

### Why not

- A) Some frameworks infer 204 from an empty result; Nest does not.
- B) Only a thrown `NotFoundException` (or an unmatched route) yields 404.
- D) Returning nothing is legal; only thrown errors become 500s.

## nestjs-L1-02-controllers-routing-q10

```yaml
id: nestjs-L1-02-controllers-routing-q10
skill: nestjs
level: L1
lesson: nestjs-L1-02-controllers-routing
format: fill-blank
difficulty: 2
tags: [express-5, optional-params, route-syntax]
min-version: "NestJS 11"
source: https://expressjs.com/en/guide/migrating-5/
last-verified: 2026-09-26
status: verified
```

### Stem

On NestJS 11+ (Express 5), fill the blank so the handler serves both
`/opt/items` and `/opt/items/9`, with `id` undefined on the first.

### Code

```ts
@Controller('opt')
export class OptController {
  @Get('items____')
  items(@Param('id') id?: string) {
    return { id: id ?? null };
  }
}
```

### Answer

`{/:id}`

### Why

Express 5 dropped the `?` optional marker (`:id?`); optional parts are
wrapped in braces. Real run: `/opt/items` → `{"id":null}`,
`/opt/items/9` → `{"id":"9"}`.

## nestjs-L1-02-controllers-routing-q11

```yaml
id: nestjs-L1-02-controllers-routing-q11
skill: nestjs
level: L1
lesson: nestjs-L1-02-controllers-routing
format: mcq
difficulty: 2
tags: [res-decorator, passthrough, headers]
source: https://docs.nestjs.com/controllers
last-verified: 2026-09-26
status: verified
```

### Stem

A handler must set a custom header from runtime data but still return its
result the normal Nest way. Which parameter decorator fits?

### Options

- A) `@Res({ passthrough: true }) res`, then `res.setHeader(...)` and return
- B) `@Res() res`, then `res.setHeader(...)` and return the value as usual
- C) `@Req() req`, then `req.headers[...] = ...` so Nest copies it over
- D) `@Headers() headers`, then mutate the object before the handler returns

### Answer

A

### Why

`passthrough: true` gives access to the native response object while Nest
still serializes the return value and applies `@HttpCode()`/interceptors (a
real run returned the header `X-A: 1` plus the JSON body).

### Why not

- B) Plain `@Res()` puts the handler in library-specific mode; the return
  value is ignored and the request hangs.
- C) `req.headers` are the incoming request headers; Nest copies nothing back.
- D) `@Headers()` also reads request headers; mutating that object sends
  nothing.

## nestjs-L1-02-controllers-routing-q12

```yaml
id: nestjs-L1-02-controllers-routing-q12
skill: nestjs
level: L1
lesson: nestjs-L1-02-controllers-routing
format: mcq
difficulty: 2
tags: [query-params, arrays, types]
source: https://nodejs.org/docs/latest-v22.x/api/querystring.html
last-verified: 2026-09-26
status: verified
```

### Stem

`GET /cats?x=1&x=2` hits a handler with `@Query('x') x: string`. What is `x`
at runtime?

### Options

- A) `'2'`, since the last occurrence of a repeated key overwrites the first
- B) `'1'`, since the first occurrence of a repeated key wins and is kept
- C) `['1', '2']`, an array of strings, despite the `string` annotation
- D) `'1,2'`, since repeated keys are joined with commas into one string

### Answer

C

### Why

Express 5's default `simple` query parser is Node's `querystring`, which turns
repeated keys into an array (real run: `"x":["1","2"]`), and the TypeScript
annotation does not constrain runtime values. Validate with
`ParseArrayPipe` or a DTO instead of trusting the type.

### Why not

- A) "Last wins" is how many header and form parsers behave, not this one.
- B) "First wins" is the URLSearchParams `.get()` habit.
- D) Comma-joining is how some HTTP clients serialize arrays, not how the
  server parses repeats.
