---
lesson: nestjs-L1-06-cli-bootstrap
title: CLI & bootstrap
skill: nestjs
track: core-architecture
level: L1
status: verified
version-pin: "NestJS 12.x (Node 22)"
question-count: 12
updated: 2026-09-26
---

## nestjs-L1-06-cli-bootstrap-q01

```yaml
id: nestjs-L1-06-cli-bootstrap-q01
skill: nestjs
level: L1
lesson: nestjs-L1-06-cli-bootstrap
format: command-recall
difficulty: 1
tags: [cli, generate, service]
source: https://docs.nestjs.com/cli/usages
last-verified: 2026-09-26
status: verified
```

### Stem

Which Nest CLI command generates `src/users/users.service.ts`, registers it in
the existing `UsersModule`, and skips the spec file?

### Answer

`nest g service users --no-spec` (accepted: `nest generate service users
--no-spec`, `nest g s users --no-spec`)

### Why

`service` (alias `s`) writes the class into the `users` folder and adds it to
the nearest module's `providers` (a real run printed `CREATE
src/users/users.service.ts` and `UPDATE src/users/users.module.ts`);
`--no-spec` disables the test file.

## nestjs-L1-06-cli-bootstrap-q02

```yaml
id: nestjs-L1-06-cli-bootstrap-q02
skill: nestjs
level: L1
lesson: nestjs-L1-06-cli-bootstrap
format: command-recall
difficulty: 2
tags: [cli, dry-run, generate]
source: https://docs.nestjs.com/cli/usages
last-verified: 2026-09-26
status: verified
```

### Stem

Before generating a `users` module in a teammate's repo, you want the CLI to
list the files it would create or update without writing anything. Which
command?

### Answer

`nest g module users --dry-run` (accepted: `-d` for `--dry-run`, `generate`
for `g`, `mo` for `module`)

### Why

`--dry-run` reports the `CREATE`/`UPDATE` actions and ends with `Dry run
enabled. No files written to disk.` — a safe way to see which module file a
schematic will modify.

### Verified-output

```text
CREATE src/users/users.module.ts (82 bytes)
UPDATE src/app.module.ts (321 bytes)
Dry run enabled. No files written to disk.
```

docker node:22 (v22.23.3), @nestjs/cli 12.0.7, @nestjs/schematics 12.0.5, fresh ESM project from `nest new`

## nestjs-L1-06-cli-bootstrap-q03

```yaml
id: nestjs-L1-06-cli-bootstrap-q03
skill: nestjs
level: L1
lesson: nestjs-L1-06-cli-bootstrap
format: mcq
difficulty: 2
tags: [cli, flat, project-structure]
source: https://docs.nestjs.com/cli/usages
last-verified: 2026-09-26
status: verified
```

### Stem

In a fresh project, where does `nest g service users --flat --no-spec` write
the service file?

### Options

- A) `src/users/users.service.ts`, the usual folder, minus the spec file
- B) `src/services/users.service.ts`, a folder grouped by element type
- C) `src/users.ts`, a single file holding every element for `users`
- D) `src/users.service.ts`, directly in `src` with no `users` folder

### Answer

D

### Why

`--flat` means "do not generate a folder for the element" (real run:
`CREATE src/users.service.ts`). Without it, generators create a folder named
after the element.

### Why not

- A) That is the default without `--flat`; `--no-spec` only drops the test.
- B) Type-grouped folders are an Angular-era convention, not a CLI option.
- C) Schematics keep one element per file with the `.service.ts` suffix.

## nestjs-L1-06-cli-bootstrap-q04

```yaml
id: nestjs-L1-06-cli-bootstrap-q04
skill: nestjs
level: L1
lesson: nestjs-L1-06-cli-bootstrap
format: predict-output
difficulty: 2
tags: [global-prefix, bootstrap, routing]
source: https://docs.nestjs.com/faq/global-prefix
last-verified: 2026-09-26
status: verified
```

### Stem

The app has `CatsController` (`'cats'`) and `HealthController` (`'health'`).
What four status codes do `/cats`, `/api/cats`, `/health`, `/api/health`
return, in that order?

### Code

```ts
const app = await NestFactory.create(AppModule);
app.setGlobalPrefix('api', {
  exclude: [{ path: 'health', method: RequestMethod.GET }],
});
await app.listen(3000);
```

### Answer

`404 200 200 404`

### Why

The global prefix moves every route under `/api` except the excluded ones,
which stay at their original path only — the prefixed `/api/health` does not
exist. Health checks for load balancers are the usual reason to exclude.

### Verified-output

```text
GET /cats -> 404
GET /api/cats -> 200
GET /health -> 200
GET /api/health -> 404
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3

## nestjs-L1-06-cli-bootstrap-q05

```yaml
id: nestjs-L1-06-cli-bootstrap-q05
skill: nestjs
level: L1
lesson: nestjs-L1-06-cli-bootstrap
format: mcq
difficulty: 2
trap: true
tags: [global-prefix, bootstrap-order, listen]
source: https://github.com/nestjs/nest/blob/v12.1.0/packages/core/nest-application.ts
last-verified: 2026-09-26
status: verified
```

### Stem

`main.ts` calls `await app.listen(3000)` and only then
`app.setGlobalPrefix('late')`. What happens to `GET /cats`?

### Options

- A) It returns 404; only `/late/cats` is served from then on
- B) Both `/cats` and `/late/cats` return 200 after the call
- C) It returns 200 as before, and `/late/cats` returns 404
- D) The call throws, because the app is already listening

### Answer

C

### Why

Routes are registered when the app initializes inside `listen()`; a prefix set
afterwards is never applied (real run: `/cats` 200, `/late/cats` 404, no
error). Configure prefix, pipes and CORS before `listen()`.

### Why not

- A) Assumes the router re-reads configuration live, like a mutable Express
  router.
- B) Nest does not register aliases; there is one route table.
- D) The call silently does nothing; no guard rejects it.

## nestjs-L1-06-cli-bootstrap-q06

```yaml
id: nestjs-L1-06-cli-bootstrap-q06
skill: nestjs
level: L1
lesson: nestjs-L1-06-cli-bootstrap
format: debug-snippet
difficulty: 2
tags: [esm, typescript, imports]
min-version: "NestJS 12"
source: https://docs.nestjs.com/migration-guide
last-verified: 2026-09-26
status: verified
```

### Stem

In the ESM project that NestJS 12's `nest new` generates by default, `tsc`
rejects a new file. What fixes it?

### Code

```ts
// src/cats/cats.module.ts
import { CatsService } from './cats.service';
```

```text
src/cats/cats.module.ts(2,29): error TS2307: Cannot find module './cats.service' or its corresponding type declarations.
```

### Options

- A) Write the import as `'./cats.service.js'`, the emitted file's name
- B) Write the import as `'./cats.service.ts'`, naming the source file itself
- C) Rename the file to `cats.service.mts` so Node treats it as ESM
- D) Replace the import with `require('./cats.service')` for CommonJS

### Answer

A

### Why

`nest new` defaults to an ESM project (`"type": "module"`, `moduleResolution:
nodenext`), where the generated TypeScript 6.0.3 resolves relative imports
only by their full specifier. Node's ESM loader needs full specifiers too, so
relative imports name the compiled `.js` file — the generated `main.ts`
itself imports `'./app.module.js'`.

### Why not

- B) `tsc` rejects it with TS5097 ("An import path can only end with a '.ts'
  extension when 'allowImportingTsExtensions' is enabled"); the emitted
  JavaScript would point at a file that does not exist at runtime.
- C) The package is already ESM; the extension on the importing side is the
  problem.
- D) It compiles, then fails at runtime: `ReferenceError: require is not
  defined in ES module scope, you can use import instead`.

## nestjs-L1-06-cli-bootstrap-q07

```yaml
id: nestjs-L1-06-cli-bootstrap-q07
skill: nestjs
level: L1
lesson: nestjs-L1-06-cli-bootstrap
format: predict-output
difficulty: 2
tags: [bootstrap, abort-on-error, unknown-dependencies]
source: https://docs.nestjs.com/first-steps
last-verified: 2026-09-26
status: verified
```

### Stem

`B` depends on `A`, which no module provides. After running this with
`node dist/main.js`, what does `echo $?` print?

### Code

```ts
@Injectable() class A {}
@Injectable() class B { constructor(a: A) {} }
@Module({ providers: [B] }) class AppModule {}

await NestFactory.create(AppModule);
console.log('after create');
```

### Answer

`1` (and `after create` is never printed)

### Why

By default, "if an error occurs while the application is being created, the
process exits with code 1". Nest logs the `UnknownDependenciesException` and
exits without rethrowing, so no line after `create()` runs.

### Verified-output

```text
[Nest] 7  - 09/26/2026, 11:03:00 AM     LOG [NestFactory] Starting Nest application...
1
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3; ran `node dist/main.js 2>/dev/null; echo $?` (the ERROR log on stderr is omitted)

## nestjs-L1-06-cli-bootstrap-q08

```yaml
id: nestjs-L1-06-cli-bootstrap-q08
skill: nestjs
level: L1
lesson: nestjs-L1-06-cli-bootstrap
format: fill-blank
difficulty: 2
tags: [bootstrap, abort-on-error, testing]
source: https://docs.nestjs.com/first-steps
last-verified: 2026-09-26
status: verified
```

### Stem

A smoke-test script wants bootstrap errors thrown as normal exceptions it can
catch, not a process exit. Fill the blank.

### Code

```ts
try {
  const app = await NestFactory.create(AppModule, { ____: false });
} catch (e) {
  report(e);
}
```

### Answer

`abortOnError`

### Why

With `abortOnError: false`, `NestFactory.create()` rejects with the error
instead of exiting with code 1, so the caller can inspect the message (this
lesson's snippets captured DI errors that way).

## nestjs-L1-06-cli-bootstrap-q09

```yaml
id: nestjs-L1-06-cli-bootstrap-q09
skill: nestjs
level: L1
lesson: nestjs-L1-06-cli-bootstrap
format: mcq
difficulty: 2
tags: [testing, vitest, cli]
min-version: "NestJS 12"
source: https://docs.nestjs.com/migration-guide
last-verified: 2026-09-26
status: verified
```

### Stem

NestJS 12's `nest new` asks for a module system, and you accept the default,
ESM. Which test runner does the generated `test` script use?

### Options

- A) Jest with `ts-jest`, the default carried over from NestJS 11
- B) Vitest, wired in as the script `"test": "vitest run"`
- C) Node's built-in `node --test`, to avoid extra dependencies
- D) Mocha with `ts-node/esm`, since the packages are now ESM

### Answer

B

### Why

The v12 migration guide: "ESM projects use Vitest by default (CommonJS
projects use Jest)". A real `nest new` run listed `ESM (ES Modules)
[ with vitest ]` as the default choice and produced `"test": "vitest run"`
plus a `vitest.config.ts`.

### Why not

- A) Correct for NestJS 11, and still what v12 generates if you pick CommonJS
  at the prompt — not for the ESM default.
- C) Nest does not scaffold `node --test`.
- D) Mocha was never the default; ESM alone did not make it one.

## nestjs-L1-06-cli-bootstrap-q10

```yaml
id: nestjs-L1-06-cli-bootstrap-q10
skill: nestjs
level: L1
lesson: nestjs-L1-06-cli-bootstrap
format: mcq
difficulty: 3
trap: true
tags: [cors, enable-cors, security]
source: https://github.com/expressjs/cors#configuration-options
last-verified: 2026-09-26
status: verified
```

### Stem

`app.enableCors({ origin: 'https://a.example' })` is set. A request arrives
with `Origin: https://evil.example`. What does the server do?

### Options

- A) Rejects the request with a 403 status before any guard or handler runs
- B) Echoes `Access-Control-Allow-Origin: https://evil.example` back
- C) Runs the handler, then strips the body and the CORS headers from the reply
- D) Answers normally, with `Access-Control-Allow-Origin: https://a.example`

### Answer

D

### Why

Nest delegates to the Express `cors` package; with a fixed string origin it
always sends that value and the handler runs normally (see Verified-output).
The README's "only requests from … will be allowed" is enforced by the
*browser*, which refuses to expose the response to evil.example. CORS is not
server-side access control.

### Why not

- A) CORS headers never block requests server-side; auth guards do.
- B) Echoing the request origin is `origin: true` behavior.
- C) The response is sent intact; only the browser withholds it from script.

### Verified-output

```text
handler ran
200 https://a.example ["tom"]
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3, cors 2.8.6

## nestjs-L1-06-cli-bootstrap-q11

```yaml
id: nestjs-L1-06-cli-bootstrap-q11
skill: nestjs
level: L1
lesson: nestjs-L1-06-cli-bootstrap
format: cloze-config
difficulty: 2
tags: [esm, package-json, cli]
min-version: "NestJS 12"
source: https://docs.nestjs.com/migration-guide
last-verified: 2026-09-26
status: verified
```

### Stem

This is from the `package.json` that NestJS 12's `nest new` generates for its
default ESM layout. Fill the value that makes Node treat compiled `.js` files
as ES modules.

### Config

```json
{
  "name": "demo",
  "private": true,
  "type": "____",
  "scripts": { "start:prod": "node dist/main" }
}
```

### Answer

`module`

### Why

All core v12 packages ship as ESM, and `nest new` defaults to an ESM project
(the CommonJS choice omits the field): `"type": "module"` makes Node load `dist/*.js` as ES modules, which in turn is
why relative imports carry `.js` extensions and `main.ts` can use top-level
`await bootstrap()`.

## nestjs-L1-06-cli-bootstrap-q12

```yaml
id: nestjs-L1-06-cli-bootstrap-q12
skill: nestjs
level: L1
lesson: nestjs-L1-06-cli-bootstrap
format: mcq
difficulty: 1
tags: [cli, generate, module-registration]
source: https://docs.nestjs.com/cli/usages
last-verified: 2026-09-26
status: verified
```

### Stem

`src/users/users.module.ts` already exists. Which file does
`nest g controller users` modify besides creating the controller?

### Options

- A) `src/users/users.module.ts`, adding it to that module's `controllers`
- B) `src/app.module.ts`, since controllers are always registered at the root
- C) `src/main.ts`, which mounts each controller onto the HTTP adapter
- D) None: generated controllers must be registered by hand in a module

### Answer

A

### Why

Generators register the new element in the closest module (real run:
`UPDATE src/users/users.module.ts`, which gained
`controllers: [UsersController]`). `--skip-import` turns this off.

### Why not

- B) Only a module that sits at the root would be the root module.
- C) `main.ts` only bootstraps the root module; it never lists controllers.
- D) Registration is automatic unless `--skip-import` is passed.
