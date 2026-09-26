---
lesson: nestjs-L3-05-passport-jwt
title: Passport & JWT auth
skill: nestjs
track: security-auth
level: L3
status: verified
version-pin: "NestJS 12.x (Node 22)"
question-count: 12
updated: 2026-09-26
---

## nestjs-L3-05-passport-jwt-q01

```yaml
id: nestjs-L3-05-passport-jwt-q01
skill: nestjs
level: L3
lesson: nestjs-L3-05-passport-jwt
format: predict-output
difficulty: 3
tags: [passport, local-strategy, validate]
source: https://docs.nestjs.com/recipes/passport
last-verified: 2026-09-26
status: verified
```

### Stem

`POST /login` sends `{"username":"john","password":"nope"}`. What status and
body come back?

### Code

```ts
@Injectable()
export class LocalStrategy extends PassportStrategy(Strategy) {
  async validate(username: string, password: string) {
    if (username === 'john' && password === 'changeme') return { userId: 1, username };
    return null;
  }
}

@UseGuards(AuthGuard('local')) @Post('login')
login(@Request() req) { return req.user; }
```

### Answer

`401 {"message":"Unauthorized","statusCode":401}`

### Why

Passport treats a falsy result from the verify callback as a failed
authentication, and the built-in `AuthGuard` turns that into an
`UnauthorizedException`; the handler never runs.

### Verified-output

```text
POST /login -> 401 {"message":"Unauthorized","statusCode":401}
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, @nestjs/passport 12.0.0, passport-local 1.0.0

## nestjs-L3-05-passport-jwt-q02

```yaml
id: nestjs-L3-05-passport-jwt-q02
skill: nestjs
level: L3
lesson: nestjs-L3-05-passport-jwt
format: mcq
difficulty: 4
trap: true
tags: [passport, local-strategy, missing-credentials]
source: https://github.com/jaredhanson/passport-local/blob/v1.0.0/lib/strategy.js
last-verified: 2026-09-26
status: verified
```

### Stem

`validate()` in q01's strategy logs every attempt for brute-force alerting. A
bot posts `{"username":"john"}` with no password, thousands of times. What
does the alerting see?

### Options

- A) Nothing: passport-local fails with 401 before it calls `validate()`
- B) Every attempt, since `validate()` runs with `password` set to undefined
- C) Every attempt, since the password defaults to an empty string instead
- D) Nothing, but only because Nest's `ValidationPipe` rejects them with 400

### Answer

A

### Why

passport-local checks that both fields are present and calls
`this.fail({ message: 'Missing credentials' }, 400)` before invoking the
verify callback; the Nest guard reports that as 401 (real run: 401, no
`validate` call logged). Count failures in the guard, not only in
`validate()`.

### Why not

- B) The strategy stops before the verify callback when a field is missing.
- C) The strategy does not substitute a default password.
- D) Guards run before pipes, and no pipe is involved here.

## nestjs-L3-05-passport-jwt-q03

```yaml
id: nestjs-L3-05-passport-jwt-q03
skill: nestjs
level: L3
lesson: nestjs-L3-05-passport-jwt
format: predict-output
difficulty: 3
variant-of: nestjs-L3-05-passport-jwt-q01
tags: [passport, validate, exceptions]
source: https://docs.nestjs.com/recipes/passport
last-verified: 2026-09-26
status: verified
```

### Stem

This time `validate()` throws instead of returning `null`. What body does the
client get?

### Code

```ts
async validate(username: string, password: string) {
  const user = await this.authService.validateUser(username, password);
  if (!user) throw new UnauthorizedException('bad password');
  return user;
}
```

### Answer

`{"message":"bad password","error":"Unauthorized","statusCode":401}`

### Why

An exception thrown from `validate()` propagates through the guard to the
exceptions layer unchanged, so its message reaches the client; returning
`null` produces the generic `Unauthorized` body instead.

### Verified-output

```text
POST /login -> 401 {"message":"bad password","error":"Unauthorized","statusCode":401}
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, @nestjs/passport 12.0.0, passport-local 1.0.0

## nestjs-L3-05-passport-jwt-q04

```yaml
id: nestjs-L3-05-passport-jwt-q04
skill: nestjs
level: L3
lesson: nestjs-L3-05-passport-jwt
format: debug-snippet
difficulty: 3
tags: [passport, local-strategy, username-field]
source: https://docs.nestjs.com/recipes/passport
last-verified: 2026-09-26
status: verified
```

### Stem

The frontend switched the login body to `{"email":"a@b.c","password":"x"}`,
and every login now returns 401 with `validate()` never called. What fixes it?

### Code

```ts
@Injectable()
export class LocalStrategy extends PassportStrategy(Strategy) {
  constructor(private authService: AuthService) { super(); }
  async validate(email: string, password: string) { /* ... */ }
}
```

### Options

- A) Rename the first `validate()` parameter from `email` back to `username`
- B) Add `@Body('email')` to the first parameter of the `validate()` method
- C) Call `super({ usernameField: 'email' })` in the strategy's constructor
- D) Register `PassportModule.register({ property: 'email' })` in the module

### Answer

C

### Why

passport-local reads `username` and `password` from the body by default;
"Pass an options object to specify different property names, for example:
`super({ usernameField: 'email' })`" (real run: `username` body → 401,
`email` body → 201).

### Why not

- A) Parameter names are irrelevant; Passport passes values positionally.
- B) `validate()` is a Passport callback, not a route handler, so parameter
  decorators do not apply.
- D) `property` names the request field the user is stored on, not the input.

## nestjs-L3-05-passport-jwt-q05

```yaml
id: nestjs-L3-05-passport-jwt-q05
skill: nestjs
level: L3
lesson: nestjs-L3-05-passport-jwt
format: fill-blank
difficulty: 3
tags: [passport-jwt, bearer-token, extract-jwt]
source: https://docs.nestjs.com/recipes/passport
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the extractor so the JWT is read from `Authorization: Bearer <token>`.

### Code

```ts
super({
  jwtFromRequest: ExtractJwt.____(),
  ignoreExpiration: false,
  secretOrKey: jwtConstants.secret,
});
```

### Answer

`fromAuthHeaderAsBearerToken`

### Why

`jwtFromRequest` supplies how the token is found on the request; the
recipe uses "the standard approach of supplying a bearer token in the
`Authorization` header", which this extractor parses.

## nestjs-L3-05-passport-jwt-q06

```yaml
id: nestjs-L3-05-passport-jwt-q06
skill: nestjs
level: L3
lesson: nestjs-L3-05-passport-jwt
format: predict-output
difficulty: 4
tags: [passport-jwt, validate, auth-info]
source: https://docs.nestjs.com/recipes/passport
last-verified: 2026-09-26
status: verified
```

### Stem

A valid token for `sub: 1, username: 'john'` hits this route. What body is
returned?

### Code

```ts
async validate(payload: any) {
  return [{ userId: payload.sub, username: payload.username }, { scope: 'read' }];
}

@UseGuards(AuthGuard('jwt')) @Get('profile')
profile(@Request() req) { return { user: req.user, authInfo: req.authInfo }; }
```

### Answer

`{"user":{"userId":1,"username":"john"},"authInfo":{"scope":"read"}}`

### Why

"You can also return an array, where the first value becomes the `user`
object and the second value becomes the `authInfo` object (`req.authInfo`)."
A plain object return sets only `req.user`.

### Verified-output

```text
GET /profile -> 200 {"user":{"userId":1,"username":"john"},"authInfo":{"scope":"read"}}
```

docker node:22 (v22.23.3), @nestjs/passport 12.0.0, @nestjs/jwt 12.0.2, passport-jwt 4.0.1

## nestjs-L3-05-passport-jwt-q07

```yaml
id: nestjs-L3-05-passport-jwt-q07
skill: nestjs
level: L3
lesson: nestjs-L3-05-passport-jwt
format: mcq
difficulty: 3
tags: [passport-jwt, bearer-token, authorization-header]
source: https://github.com/mikenicholson/passport-jwt/blob/v4.0.1/lib/extract_jwt.js
last-verified: 2026-09-26
status: verified
```

### Stem

A new mobile client sends `Authorization: eyJhbGciOi…` (a valid token, no
scheme). The strategy uses `fromAuthHeaderAsBearerToken()`. What happens?

### Options

- A) 200, since the extractor accepts a bare token when no scheme is present
- B) 400, since the header value is not a valid HTTP credentials format
- C) 200 after a warning is logged about the missing `Bearer` scheme prefix
- D) 401, since the extractor finds no token and the strategy fails it

### Answer

D

### Why

The extractor only returns the credentials when the header's scheme matches
`bearer`; with no match it returns `null`, and passport-jwt fails
authentication with "No auth token" (real run: 401 for the bare token, 200
with `Bearer ` prepended).

### Why not

- A) Without the scheme the extractor returns nothing.
- B) The strategy fails authentication; it does not reject the header format.
- C) There is no fallback path and nothing is logged.

## nestjs-L3-05-passport-jwt-q08

```yaml
id: nestjs-L3-05-passport-jwt-q08
skill: nestjs
level: L3
lesson: nestjs-L3-05-passport-jwt
format: what-breaks
difficulty: 3
trap: true
tags: [passport-jwt, token-expiry, security]
source: https://docs.nestjs.com/recipes/passport
last-verified: 2026-09-26
status: verified
```

### Stem

To stop "random logouts" during a demo, a PR flips one option in
`JwtStrategy`. What changes in production?

### Scenario

```diff
 super({
   jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
-  ignoreExpiration: false,
+  ignoreExpiration: true,
   secretOrKey: jwtConstants.secret,
 });
```

### Options

- A) Tokens are refreshed on each request, so sessions extend automatically
- B) Expired tokens keep authenticating, so a leaked token never stops working
- C) Nothing, since `JwtModule`'s `expiresIn` still rejects expired tokens
- D) All tokens fail verification until they are re-signed without `exp`

### Answer

B

### Why

With `ignoreExpiration: false`, passport-jwt rejects a token past its `exp`
with 401; setting it to `true` skips that check while the signature still
verifies (real run: an expired token → 401 on the strict strategy, 200 on the
lenient one).

### Why not

- A) Nothing issues new tokens; the old one just stays valid.
- C) `expiresIn` only sets `exp` when signing; the check happens at verify.
- D) Tokens with `exp` still verify; only the expiry check is skipped.

## nestjs-L3-05-passport-jwt-q09

```yaml
id: nestjs-L3-05-passport-jwt-q09
skill: nestjs
level: L3
lesson: nestjs-L3-05-passport-jwt
format: debug-snippet
difficulty: 3
tags: [passport, named-strategies, auth-guard]
source: https://docs.nestjs.com/recipes/passport
last-verified: 2026-09-26
status: verified
```

### Stem

Every request to `GET /profile` returns 500, and the log shows
`Error: Unknown authentication strategy "jwt"`. What is wrong?

### Code

```ts
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt-access') { /* ... */ }

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {}
```

### Options

- A) `JwtStrategy` also needs a `@Strategy('jwt')` decorator to register it
- B) `PassportModule` must be imported with `defaultStrategy: 'jwt'` set
- C) `JwtModule` must be registered before `PassportModule` in the imports
- D) The strategy was renamed `'jwt-access'`; the guard must use that name

### Answer

D

### Why

The second argument to `PassportStrategy()` names the strategy, replacing its
default name (`'jwt'` for passport-jwt), and `AuthGuard(name)` looks it up by
that name (real run with a mismatched name: 500,
`Unknown authentication strategy`).

### Why not

- A) There is no such decorator; the name comes from `PassportStrategy()`.
- B) `defaultStrategy` applies only to `AuthGuard()` called with no name.
- C) Import order does not affect strategy registration.

## nestjs-L3-05-passport-jwt-q10

```yaml
id: nestjs-L3-05-passport-jwt-q10
skill: nestjs
level: L3
lesson: nestjs-L3-05-passport-jwt
format: what-breaks
difficulty: 4
trap: true
tags: [passport, request-scope, strategies]
source: https://docs.nestjs.com/recipes/passport
last-verified: 2026-09-26
status: verified
```

### Stem

A multi-tenant PR makes `LocalStrategy` request-scoped so it can inject the
current tenant. What happens on `POST /login`?

### Scenario

```ts
@Injectable({ scope: Scope.REQUEST })
export class LocalStrategy extends PassportStrategy(Strategy) {
  constructor(@Inject(REQUEST) private req: Request, private auth: AuthService) { super(); }
}
```

### Options

- A) 500 `Unknown authentication strategy "local"`; it is never instantiated
- B) It works, with one strategy instance created and registered per request
- C) It works, but the strategy is shared, so tenants can leak across requests
- D) 401 for every login, since the request object is injected as `undefined`

### Answer

A

### Why

Passport registers strategies on its global instance, so "if you configure
your strategy to be request-scoped, Nest never instantiates it" (real run:
500, `Unknown authentication strategy`). Keep the strategy singleton, set
`passReqToCallback: true`, and resolve request-scoped services with
`ContextIdFactory.getByRequest(request)` inside `validate()`.

### Why not

- B) Nothing ties a request-scoped strategy to a route, so it is never built.
- C) No instance exists to be shared.
- D) The failure happens before any strategy runs.

## nestjs-L3-05-passport-jwt-q11

```yaml
id: nestjs-L3-05-passport-jwt-q11
skill: nestjs
level: L3
lesson: nestjs-L3-05-passport-jwt
format: mcq
difficulty: 3
tags: [passport, strategy-chain, auth-guard]
source: https://docs.nestjs.com/recipes/passport
last-verified: 2026-09-26
status: verified
```

### Stem

A route uses `AuthGuard(['api-key', 'jwt'])`. A request carries only a valid
JWT, so the `api-key` strategy fails. What happens?

### Options

- A) 401, because the first strategy in the list failed and halted the chain
- B) 500, because two strategies cannot share one guard on the same route
- C) 200, because the `jwt` strategy succeeds after the first one has failed
- D) 200, but only after both strategies' `validate()` methods have succeeded

### Answer

C

### Why

"Authentication failures proceed through each strategy in series, and
authentication fails only if all strategies fail"; the first strategy to
succeed, redirect or error halts the chain (real run with a failing first
strategy: 200 with the JWT user).

### Why not

- A) A failure moves on to the next strategy; only success or error halts.
- B) An array of names is the documented way to chain strategies.
- D) One success is enough; the failing strategy never produces a user.

## nestjs-L3-05-passport-jwt-q12

```yaml
id: nestjs-L3-05-passport-jwt-q12
skill: nestjs
level: L3
lesson: nestjs-L3-05-passport-jwt
format: order-steps
difficulty: 3
tags: [passport-jwt, request-lifecycle, auth-guard]
source: https://docs.nestjs.com/recipes/passport
last-verified: 2026-09-26
status: verified
```

### Stem

Order what happens when `GET /profile` arrives with a valid bearer token and
`@UseGuards(JwtAuthGuard)`.

### Steps

- A) passport-jwt verifies the signature and the `exp` claim
- B) `JwtStrategy.validate(payload)` runs with the decoded JSON
- C) `JwtAuthGuard` invokes the strategy registered as `'jwt'`
- D) The route handler runs and can read `req.user`
- E) `jwtFromRequest` extracts the token from the `Authorization` header
- F) The value `validate()` returned is assigned to `req.user`

### Answer

C, E, A, B, F, D

### Why

"Passport first verifies the JWT's signature and decodes the JSON. It then
invokes our `validate()` method", and "the value returned from `validate()`
becomes the `user` property of the `Request` object"; only then does the
guard let the handler run.
