---
lesson: nestjs-L1-05-exceptions-basics
title: Exceptions basics
skill: nestjs
track: request-lifecycle
level: L1
status: verified
version-pin: "NestJS 12.x (Node 22)"
question-count: 12
updated: 2026-09-26
---

## nestjs-L1-05-exceptions-basics-q01

```yaml
id: nestjs-L1-05-exceptions-basics-q01
skill: nestjs
level: L1
lesson: nestjs-L1-05-exceptions-basics
format: predict-output
difficulty: 1
tags: [built-in-filter, internal-server-error, error-leakage]
source: https://docs.nestjs.com/exception-filters
last-verified: 2026-09-26
status: verified
```

### Stem

No filters are configured. What response body does the client get?

### Code

```ts
@Get('plain')
plain() {
  throw new Error('db password=hunter2');
}
```

### Answer

`{"statusCode":500,"message":"Internal server error"}`

### Why

The built-in global filter recognizes only `HttpException` and subclasses;
anything else becomes a generic 500 whose body never includes the original
message. The error is logged server-side instead, so internal details do not
leak to clients.

### Verified-output

```text
GET /plain -> 500 {"statusCode":500,"message":"Internal server error"}
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3; the harness prints `METHOD path -> status body`

## nestjs-L1-05-exceptions-basics-q02

```yaml
id: nestjs-L1-05-exceptions-basics-q02
skill: nestjs
level: L1
lesson: nestjs-L1-05-exceptions-basics
format: predict-output
difficulty: 2
tags: [not-found-exception, built-in-exceptions, error-shape]
source: https://docs.nestjs.com/exception-filters
last-verified: 2026-09-26
status: verified
```

### Stem

What response body does this handler produce?

### Code

```ts
@Get('nfmsg')
find() {
  throw new NotFoundException('Cat 7 not found');
}
```

### Answer

`{"message":"Cat 7 not found","error":"Not Found","statusCode":404}`

### Why

Built-in HTTP exceptions put your string in `message` and add the standard
reason phrase as `error`. The status comes from the class, so no numeric code
is repeated in handlers.

### Verified-output

```text
GET /nfmsg -> 404 {"message":"Cat 7 not found","error":"Not Found","statusCode":404}
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3; the harness prints `METHOD path -> status body`

## nestjs-L1-05-exceptions-basics-q03

```yaml
id: nestjs-L1-05-exceptions-basics-q03
skill: nestjs
level: L1
lesson: nestjs-L1-05-exceptions-basics
format: predict-output
difficulty: 2
tags: [not-found-exception, built-in-exceptions, error-shape]
source: https://docs.nestjs.com/exception-filters
last-verified: 2026-09-26
status: verified
```

### Stem

Same exception, no argument this time. What response body is sent?

### Code

```ts
@Get('nf')
find() {
  throw new NotFoundException();
}
```

### Answer

`{"message":"Not Found","statusCode":404}`

### Why

With no argument the reason phrase itself becomes `message`, and no separate
`error` field is added (compare q02, where a custom message moved `Not Found`
into `error`). Clients that parse `error` must handle both shapes.

### Verified-output

```text
GET /nf -> 404 {"message":"Not Found","statusCode":404}
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3; the harness prints `METHOD path -> status body`

## nestjs-L1-05-exceptions-basics-q04

```yaml
id: nestjs-L1-05-exceptions-basics-q04
skill: nestjs
level: L1
lesson: nestjs-L1-05-exceptions-basics
format: mcq
difficulty: 2
tags: [http-exception, error-shape, response-body]
source: https://docs.nestjs.com/exception-filters
last-verified: 2026-09-26
status: verified
```

### Stem

A handler runs
`throw new HttpException({ status: 403, error: 'custom body' }, 403)`. What
body does the client receive?

### Options

- A) `{"statusCode":403,"message":{"status":403,"error":"custom body"}}`
- B) `{"status":403,"error":"custom body"}`, the object used as the body
- C) `{"statusCode":403,"message":"Forbidden","error":"custom body"}`
- D) `{"statusCode":500,"message":"Internal server error"}` for bad args

### Answer

B

### Why

When the first argument is an object, Nest serializes it as the entire
response body; only a string argument is wrapped into
`{ statusCode, message }` (both shapes captured from real runs).

### Why not

- A) Assumes objects get nested under `message` the way strings are placed.
- C) Assumes Nest merges your fields into its default template.
- D) An object argument is valid input, not a malformed exception.

## nestjs-L1-05-exceptions-basics-q05

```yaml
id: nestjs-L1-05-exceptions-basics-q05
skill: nestjs
level: L1
lesson: nestjs-L1-05-exceptions-basics
format: fill-blank
difficulty: 1
tags: [built-in-exceptions, not-found-exception, http-status]
source: https://docs.nestjs.com/exception-filters
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so the client receives a 404 when the cat is missing.

### Code

```ts
const cat = await this.cats.findOne(id);
if (!cat) {
  throw new ____(`Cat ${id} not found`);
}
return cat;
```

### Answer

`NotFoundException`

### Why

`NotFoundException` is one of the built-in `HttpException` subclasses from
`@nestjs/common`; the built-in filter turns it into a 404 with your message.

## nestjs-L1-05-exceptions-basics-q06

```yaml
id: nestjs-L1-05-exceptions-basics-q06
skill: nestjs
level: L1
lesson: nestjs-L1-05-exceptions-basics
format: mcq
difficulty: 3
tags: [http-exception, description, error-shape]
source: https://docs.nestjs.com/exception-filters
last-verified: 2026-09-26
status: verified
```

### Stem

`throw new BadRequestException('Something bad happened', { description: 'Some
error description' })` — where does the `description` text end up?

### Options

- A) In the `error` field of the JSON body, replacing `"Bad Request"`
- B) In the server log only; the response body stays at its default
- C) In a new `description` field added next to `message` in the body
- D) In the HTTP status line, as the reason phrase sent after the code

### Answer

A

### Why

Real run: `{"message":"Something bad happened","error":"Some error
description","statusCode":400}`. For built-in exceptions, `description`
overrides the reason phrase that normally fills `error`.

### Why not

- B) That describes `cause`, which is kept for logging and not serialized.
- C) No new field is invented; the existing `error` slot is reused.
- D) Nest does not customize the status-line reason phrase.

## nestjs-L1-05-exceptions-basics-q07

```yaml
id: nestjs-L1-05-exceptions-basics-q07
skill: nestjs
level: L1
lesson: nestjs-L1-05-exceptions-basics
format: debug-snippet
difficulty: 2
tags: [exception-filters, catch-decorator, filter-scope]
source: https://docs.nestjs.com/exception-filters
last-verified: 2026-09-26
status: verified
```

### Stem

The filter should format every error on this route, but a thrown `Error`
still yields the default `{"statusCode":500,"message":"Internal server
error"}`. Why?

### Code

```ts
@Catch(HttpException)
export class HttpOnly implements ExceptionFilter {
  catch(e: HttpException, host: ArgumentsHost) {
    host.switchToHttp().getResponse()
      .status(e.getStatus()).json({ custom: true });
  }
}

@Get('filtered')
@UseFilters(HttpOnly)
run() { throw new Error('boom'); }
```

### Options

- A) Route-scoped filters only apply to async handlers, not to synchronous handlers
- B) `@UseFilters()` needs the class instance, `new HttpOnly()`, to activate
- C) The filter must be registered in the module's `providers` array first
- D) `@Catch(HttpException)` limits it to HTTP exceptions; `Error` falls through

### Answer

D

### Why

`@Catch()` lists the exception types a filter handles; a plain `Error` is not
an `HttpException`, so it falls through to the built-in global filter (real
run: `NotFoundException` got `{"custom":true}`, `Error('boom')` got the
default 500). Use `@Catch()` with no arguments to catch everything.

### Why not

- A) Filters handle sync and async throws alike.
- B) Passing the class is valid and lets Nest instantiate it with DI.
- C) Filters bound by `@UseFilters()` need no `providers` entry.

## nestjs-L1-05-exceptions-basics-q08

```yaml
id: nestjs-L1-05-exceptions-basics-q08
skill: nestjs
level: L1
lesson: nestjs-L1-05-exceptions-basics
format: fill-blank
difficulty: 2
tags: [exception-filters, catch-decorator, catch-all]
source: https://docs.nestjs.com/exception-filters
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so this filter handles every exception type, not only HTTP
ones.

### Code

```ts
@____()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    // ...
  }
}
```

### Answer

`Catch`

### Why

`@Catch()` with an empty argument list makes the filter a catch-all; with
arguments it matches only those exception classes and their subclasses.

## nestjs-L1-05-exceptions-basics-q09

```yaml
id: nestjs-L1-05-exceptions-basics-q09
skill: nestjs
level: L1
lesson: nestjs-L1-05-exceptions-basics
format: mcq
difficulty: 2
tags: [guards, forbidden-exception, error-shape]
source: https://docs.nestjs.com/guards
last-verified: 2026-09-26
status: verified
```

### Stem

A guard's `canActivate()` returns `false`. What response does the client
get?

### Options

- A) 401 with `"message":"Unauthorized"`, prompting the client to log in
- B) 404 with `"message":"Not Found"`, hiding that the route exists at all
- C) 403 with `"message":"Forbidden resource"` and `"error":"Forbidden"`
- D) 500 with `"message":"Internal server error"`, as no response was set

### Answer

C

### Why

Returning `false` makes Nest throw a `ForbiddenException`, answered as
`{"message":"Forbidden resource","error":"Forbidden","statusCode":403}` (real
run). For a 401, throw `UnauthorizedException` from the guard yourself.

### Why not

- A) 401 is only produced if the guard throws `UnauthorizedException`.
- B) Hiding routes needs an explicit `NotFoundException`.
- D) A denied guard is an expected outcome, not an unhandled fault.

## nestjs-L1-05-exceptions-basics-q10

```yaml
id: nestjs-L1-05-exceptions-basics-q10
skill: nestjs
level: L1
lesson: nestjs-L1-05-exceptions-basics
format: mcq
difficulty: 2
tags: [async-handlers, exceptions, promises]
source: https://docs.nestjs.com/exception-filters
last-verified: 2026-09-26
status: verified
```

### Stem

An `async` handler awaits a query and then throws
`new ForbiddenException('late')`. What happens?

### Options

- A) An unhandled promise rejection is logged and the process may exit
- B) It is handled like a synchronous throw: 403 with `"message":"late"`
- C) A 500 is sent, because the exception type is lost across the `await`
- D) The request hangs, because filters only see synchronous exceptions

### Answer

B

### Why

Nest awaits the handler's promise inside its exceptions zone, so a rejection
reaches the same filters as a synchronous throw (real run:
`{"message":"late","error":"Forbidden","statusCode":403}`).

### Why not

- A) The Express 4-era habit of wrapping async routes to avoid unhandled
  rejections; Nest already does the awaiting.
- C) The rejection carries the original exception object, class intact.
- D) Filters are not limited to synchronous code.

## nestjs-L1-05-exceptions-basics-q11

```yaml
id: nestjs-L1-05-exceptions-basics-q11
skill: nestjs
level: L1
lesson: nestjs-L1-05-exceptions-basics
format: mcq
difficulty: 2
tags: [http-exception, cause, logging]
source: https://docs.nestjs.com/exception-filters
last-verified: 2026-09-26
status: verified
```

### Stem

A handler throws `new BadRequestException('Bad input', { cause: dbError })`.
Where does `dbError` appear?

### Options

- A) In a `cause` field of the JSON response body, serialized as a string
- B) In the `error` field of the JSON response, replacing the phrase
- C) In the `message` field, appended after the text `Bad input`
- D) On the exception object for logging, but not in the response body

### Answer

D

### Why

The docs describe `cause` as not serialized into the response but useful for
logging: it is stored on the exception so a filter or logger can inspect the
underlying error (real run: the body contained only `message`, `error` and
`statusCode`).

### Why not

- A) Serializing `cause` would leak internals; Nest keeps it off the wire.
- B) That is what `description` does, not `cause`.
- C) The message is left exactly as passed.

## nestjs-L1-05-exceptions-basics-q12

```yaml
id: nestjs-L1-05-exceptions-basics-q12
skill: nestjs
level: L1
lesson: nestjs-L1-05-exceptions-basics
format: predict-output
difficulty: 1
tags: [http-exception, error-shape, http-status]
source: https://docs.nestjs.com/exception-filters
last-verified: 2026-09-26
status: verified
```

### Stem

What response body does this handler produce?

### Code

```ts
@Get('http')
deny() {
  throw new HttpException('Forbidden', HttpStatus.FORBIDDEN);
}
```

### Answer

`{"statusCode":403,"message":"Forbidden"}`

### Why

With a string first argument, the base `HttpException` builds
`{ statusCode, message }` from the status and your string; unlike the
built-in subclasses, it adds no `error` field.

### Verified-output

```text
GET /http -> 403 {"statusCode":403,"message":"Forbidden"}
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3; the harness prints `METHOD path -> status body`
