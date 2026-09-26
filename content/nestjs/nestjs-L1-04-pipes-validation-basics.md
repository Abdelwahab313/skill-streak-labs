---
lesson: nestjs-L1-04-pipes-validation-basics
title: Pipes & validation basics
skill: nestjs
track: request-lifecycle
level: L1
status: verified
version-pin: "NestJS 12.x (Node 22)"
question-count: 12
updated: 2026-09-26
---

## nestjs-L1-04-pipes-validation-basics-q01

```yaml
id: nestjs-L1-04-pipes-validation-basics-q01
skill: nestjs
level: L1
lesson: nestjs-L1-04-pipes-validation-basics
format: predict-output
difficulty: 1
tags: [parse-int-pipe, built-in-pipes, bad-request]
source: https://docs.nestjs.com/pipes
last-verified: 2026-09-26
status: verified
```

### Stem

What status code and `message` does `GET /p/int/abc` produce?

### Code

```ts
@Controller('p')
export class PController {
  @Get('int/:id')
  int(@Param('id', ParseIntPipe) id: number) {
    return { id };
  }
}
```

### Answer

`400` with message `Validation failed (numeric string is expected)`

### Why

`ParseIntPipe` throws a `BadRequestException` when the string is not numeric;
because pipes run inside the exceptions zone, the handler never runs and the
built-in filter answers
`{"message":"Validation failed (numeric string is expected)","error":"Bad Request","statusCode":400}`.

### Verified-output

```text
GET /p/int/abc -> 400 {"message":"Validation failed (numeric string is expected)","error":"Bad Request","statusCode":400}
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3; the harness prints `METHOD path -> status body`

## nestjs-L1-04-pipes-validation-basics-q02

```yaml
id: nestjs-L1-04-pipes-validation-basics-q02
skill: nestjs
level: L1
lesson: nestjs-L1-04-pipes-validation-basics
format: mcq
difficulty: 2
trap: true
tags: [parse-int-pipe, integers, validation]
source: https://docs.nestjs.com/pipes
last-verified: 2026-09-26
status: verified
```

### Stem

The same `@Param('id', ParseIntPipe)` handler receives `GET /p/int/4.5`.
What happens?

### Options

- A) The handler runs with `id === 4`, truncated like `parseInt('4.5')`
- B) The handler runs with `id === 4.5`, since the string is numeric
- C) A 400 is returned before the handler runs, as `4.5` is no integer
- D) The handler runs with `id` set to `NaN`, which the pipe passes on

### Answer

C

### Why

`ParseIntPipe` validates that the whole string is an integer before
converting; `4.5` fails with the same `Validation failed (numeric string is
expected)` 400 (real run). Use `ParseFloatPipe` when decimals are valid.

### Why not

- A) Assumes the pipe is a thin wrapper over `parseInt`, which does truncate.
- B) Conflates "numeric" with "integer"; that is `ParseFloatPipe`'s job.
- D) Pipes that fail throw; they never forward `NaN`.

## nestjs-L1-04-pipes-validation-basics-q03

```yaml
id: nestjs-L1-04-pipes-validation-basics-q03
skill: nestjs
level: L1
lesson: nestjs-L1-04-pipes-validation-basics
format: fill-blank
difficulty: 1
tags: [default-value-pipe, query-params, built-in-pipes]
source: https://docs.nestjs.com/pipes
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so a request without `?page` gets `page === 1` instead of a
400 from `ParseIntPipe`.

### Code

```ts
@Get('def')
list(@Query('page', new ____(1), ParseIntPipe) page: number) {
  return { page };
}
```

### Answer

`DefaultValuePipe`

### Why

`DefaultValuePipe` replaces `undefined`/`null` with the given value; it runs
first, so `ParseIntPipe` then receives a value it accepts (real run:
`{"page":1}` without the query parameter).

## nestjs-L1-04-pipes-validation-basics-q04

```yaml
id: nestjs-L1-04-pipes-validation-basics-q04
skill: nestjs
level: L1
lesson: nestjs-L1-04-pipes-validation-basics
format: predict-output
difficulty: 2
trap: true
tags: [pipe-order, default-value-pipe, parse-int-pipe]
source: https://docs.nestjs.com/pipes
last-verified: 2026-09-26
status: verified
```

### Stem

The pipes are listed in the opposite order. What status does `GET /p/defwrong`
(no `page` parameter) return?

### Code

```ts
@Get('defwrong')
list(@Query('page', ParseIntPipe, new DefaultValuePipe(1)) page: number) {
  return { page };
}
```

### Answer

`400`

### Why

Pipes in one decorator run left to right. `ParseIntPipe` sees `undefined`
first and throws `Validation failed (numeric string is expected)` before the
default can apply; the docs say to place `DefaultValuePipe` before any
`Parse*` pipe.

### Verified-output

```text
GET /p/defwrong -> 400 {"message":"Validation failed (numeric string is expected)","error":"Bad Request","statusCode":400}
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3; the harness prints `METHOD path -> status body`

## nestjs-L1-04-pipes-validation-basics-q05

```yaml
id: nestjs-L1-04-pipes-validation-basics-q05
skill: nestjs
level: L1
lesson: nestjs-L1-04-pipes-validation-basics
format: mcq
difficulty: 2
trap: true
tags: [validation-pipe, whitelist, dto]
source: https://docs.nestjs.com/application/validation
last-verified: 2026-09-26
status: verified
```

### Stem

With `app.useGlobalPipes(new ValidationPipe())` and no options, a client
POSTs `{"name":"Tom","age":3,"extra":1}` to a `CreateCatDto` body that only
declares `name` and `age`. What does the handler receive?

### Options

- A) The whole payload, `extra` included, since no whitelist option is set
- B) Only `name` and `age`, because undecorated properties are dropped
- C) Nothing: a 400 names `extra` as a property that should not exist
- D) Only `name` and `age`, because DTO classes act as a strict schema

### Answer

A

### Why

Validation checks the decorated properties and, by default, leaves the rest
alone (real run: the handler saw `extra: 1`). Stripping needs
`whitelist: true`; rejecting needs `forbidNonWhitelisted: true` as well.

### Why not

- B) That is `whitelist: true` behavior, not the default.
- C) That is `forbidNonWhitelisted: true` behavior.
- D) A TypeScript class is not a runtime schema; unknown keys survive unless
  an option strips them.

## nestjs-L1-04-pipes-validation-basics-q06

```yaml
id: nestjs-L1-04-pipes-validation-basics-q06
skill: nestjs
level: L1
lesson: nestjs-L1-04-pipes-validation-basics
format: predict-output
difficulty: 2
tags: [validation-pipe, class-validator, error-shape]
source: https://docs.nestjs.com/application/validation
last-verified: 2026-09-26
status: verified
```

### Stem

`ValidationPipe()` is global. What is the response body for
`POST /p/cat` with `{"name":5,"age":-1}`?

### Code

```ts
class CreateCatDto {
  @IsString() name: string;
  @IsInt() @Min(0) age: number;
}

@Post('cat')
cat(@Body() dto: CreateCatDto) {
  return dto;
}
```

### Answer

`{"message":["name must be a string","age must not be less than 0"],"error":"Bad Request","statusCode":400}`

### Why

`ValidationPipe` collects every failed constraint and throws one
`BadRequestException` whose `message` is an array of class-validator
messages — one entry per failed rule, not just the first.

### Verified-output

```text
POST /p/cat -> 400 {"message":["name must be a string","age must not be less than 0"],"error":"Bad Request","statusCode":400}
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, class-validator 0.15.1, TypeScript 6.0.3; the harness prints `METHOD path -> status body`

## nestjs-L1-04-pipes-validation-basics-q07

```yaml
id: nestjs-L1-04-pipes-validation-basics-q07
skill: nestjs
level: L1
lesson: nestjs-L1-04-pipes-validation-basics
format: fill-blank
difficulty: 1
tags: [validation-pipe, whitelist, options]
source: https://docs.nestjs.com/application/validation
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so properties without validation decorators are silently
removed from validated bodies.

### Code

```ts
app.useGlobalPipes(new ValidationPipe({ ____: true }));
```

### Answer

`whitelist`

### Why

`whitelist: true` strips "any properties that do not use any validation
decorators" (real run: `extra` vanished and the request still succeeded).
Add `forbidNonWhitelisted: true` to reject such requests instead.

## nestjs-L1-04-pipes-validation-basics-q08

```yaml
id: nestjs-L1-04-pipes-validation-basics-q08
skill: nestjs
level: L1
lesson: nestjs-L1-04-pipes-validation-basics
format: predict-output
difficulty: 2
tags: [validation-pipe, forbid-non-whitelisted, error-shape]
source: https://docs.nestjs.com/application/validation
last-verified: 2026-09-26
status: verified
```

### Stem

The global pipe is `new ValidationPipe({ whitelist: true,
forbidNonWhitelisted: true })`. What status and `message` does the q06 handler
return for `{"name":"Tom","age":3,"extra":1}`?

### Code

```ts
app.useGlobalPipes(
  new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
);
```

### Answer

`400` with message `["property extra should not exist"]`

### Why

With `forbidNonWhitelisted`, the validator throws instead of stripping; the
message names each unexpected property. The option only has effect together
with `whitelist: true`.

### Verified-output

```text
POST /p/cat -> 400 {"message":["property extra should not exist"],"error":"Bad Request","statusCode":400}
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, class-validator 0.15.1, TypeScript 6.0.3; the harness prints `METHOD path -> status body`

## nestjs-L1-04-pipes-validation-basics-q09

```yaml
id: nestjs-L1-04-pipes-validation-basics-q09
skill: nestjs
level: L1
lesson: nestjs-L1-04-pipes-validation-basics
format: mcq
difficulty: 2
trap: true
tags: [validation-pipe, transform, dto]
source: https://docs.nestjs.com/application/validation
last-verified: 2026-09-26
status: verified
```

### Stem

With a plain `new ValidationPipe()`, a valid body reaches
`cat(@Body() dto: CreateCatDto)`. What does `dto instanceof CreateCatDto`
evaluate to?

### Options

- A) `true`, because validation needs an instance and passes that instance on
- B) `true`, because `@Body()` always constructs the declared parameter class
- C) It throws, because a DTO class used without transform has no prototype
- D) `false`, because the handler still gets the plain parsed JSON object

### Answer

D

### Why

`ValidationPipe` builds a class instance internally to validate, but hands the
handler the original plain object unless `transform: true` is set (real run:
`false` by default, `true` with `transform: true`). Methods defined on the DTO
class are therefore missing at runtime without transform.

### Why not

- A) The instance exists only inside the pipe; it is not what gets returned.
- B) `@Body()` only extracts `req.body`; it constructs nothing.
- C) The plain object has `Object.prototype`; the check just returns `false`.

## nestjs-L1-04-pipes-validation-basics-q10

```yaml
id: nestjs-L1-04-pipes-validation-basics-q10
skill: nestjs
level: L1
lesson: nestjs-L1-04-pipes-validation-basics
format: mcq
difficulty: 2
tags: [dto, interfaces, validation-pipe]
source: https://docs.nestjs.com/application/validation
last-verified: 2026-09-26
status: verified
```

### Stem

Why should a DTO checked by `ValidationPipe` be a class and not an
`interface`?

### Options

- A) Interfaces cannot hold property types, so bodies would be `any` in handlers
- B) Interfaces leave no runtime metadata, so the pipe has no class to validate
- C) Nest forbids interfaces in handler signatures and rejects them at startup
- D) Interfaces are validated too, but only the first matching field is checked

### Answer

B

### Why

The docs: "TypeScript does not emit metadata for generics or interfaces, so
`ValidationPipe` cannot validate DTOs declared with them." The pipe needs the
parameter's runtime class to find class-validator decorators.

### Why not

- A) Interfaces type-check handlers fine; the problem is purely at runtime.
- C) Nothing is rejected; the pipe simply has nothing to validate against, so
  the body passes through unchecked.
- D) No partial validation exists for interfaces.

## nestjs-L1-04-pipes-validation-basics-q11

```yaml
id: nestjs-L1-04-pipes-validation-basics-q11
skill: nestjs
level: L1
lesson: nestjs-L1-04-pipes-validation-basics
format: debug-snippet
difficulty: 3
trap: true
tags: [validation-pipe, transform, query-params]
source: https://docs.nestjs.com/application/validation
last-verified: 2026-09-26
status: verified
```

### Stem

The global pipe is a plain `new ValidationPipe()`. `GET /p/page?page=2`
passes validation, yet the handler's `q.page + 1` evaluates to `'21'`. Why?

### Code

```ts
class PageDto {
  @IsOptional() @Type(() => Number) @IsInt() page?: number;
}

@Get('page')
page(@Query() q: PageDto) {
  return { next: q.page + 1 };
}
```

### Options

- A) `@Type(() => Number)` needs `enableImplicitConversion` before it runs
- B) `@IsInt()` accepts numeric strings, so validation never saw a number
- C) The pipe converts a copy to validate, but returns the original string
- D) Query DTOs are skipped by `ValidationPipe`, which only checks bodies

### Answer

C

### Why

Validation runs on a class-transformer copy, where `@Type` made `page` a
number, so `@IsInt()` passes; without `transform: true` the handler receives
the untouched query object, where `page` is still `'2'` (real run:
`{"next":"21"}`; with `transform: true`, `{"next":3}`).

### Why not

- A) `@Type` works on its own; implicit conversion is the alternative when no
  `@Type` is written.
- B) `@IsInt()` rejects strings; it passed because the copy held a number.
- D) `ValidationPipe` applies to `@Query()`, `@Param()` and `@Body()` alike.

## nestjs-L1-04-pipes-validation-basics-q12

```yaml
id: nestjs-L1-04-pipes-validation-basics-q12
skill: nestjs
level: L1
lesson: nestjs-L1-04-pipes-validation-basics
format: mcq
difficulty: 2
trap: true
tags: [parse-bool-pipe, optional-params, built-in-pipes]
source: https://docs.nestjs.com/pipes
last-verified: 2026-09-26
status: verified
```

### Stem

A handler has `@Query('flag', ParseBoolPipe) flag: boolean`, and the client
omits `?flag` entirely. What happens?

### Options

- A) A 400 with `Validation failed (boolean string is expected)`
- B) The handler runs with `flag === false`, the falsy default
- C) The handler runs with `flag === undefined`, passed through
- D) The handler runs with `flag === true`, as a present-key check

### Answer

A

### Why

Built-in `Parse*` pipes reject `undefined` unless constructed with
`{ optional: true }` or preceded by `DefaultValuePipe` (real run: 400 for a
missing flag and for `flag=yes`; only `true`/`false` strings pass).

### Why not

- B) Treats the pipe as a JavaScript `Boolean()` cast; it validates instead.
- C) That is `new ParseBoolPipe({ optional: true })` behavior.
- D) Presence-as-true is an HTML boolean-attribute habit, not query parsing.
