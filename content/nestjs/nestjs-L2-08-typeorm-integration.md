---
lesson: nestjs-L2-08-typeorm-integration
title: TypeORM integration
skill: nestjs
track: data-persistence
level: L2
status: verified
version-pin: "NestJS 12.x (Node 22)"
question-count: 12
updated: 2026-09-26
---

## nestjs-L2-08-typeorm-integration-q01

```yaml
id: nestjs-L2-08-typeorm-integration-q01
skill: nestjs
level: L2
lesson: nestjs-L2-08-typeorm-integration
format: fill-blank
difficulty: 2
tags: [typeorm, for-feature, repositories]
source: https://docs.nestjs.com/data/typeorm
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so `UsersService` in this module can use
`@InjectRepository(User)`.

### Code

```ts
@Module({
  imports: [TypeOrmModule.____([User])],
  providers: [UsersService],
})
export class UsersModule {}
```

### Answer

`forFeature`

### Why

`forRoot()` configures the connection once; `forFeature([...])` registers
repositories for the listed entities in the current module's scope, which is
what `@InjectRepository()` resolves against.

## nestjs-L2-08-typeorm-integration-q02

```yaml
id: nestjs-L2-08-typeorm-integration-q02
skill: nestjs
level: L2
lesson: nestjs-L2-08-typeorm-integration
format: debug-snippet
difficulty: 2
tags: [typeorm, for-feature, unknown-dependencies]
source: https://docs.nestjs.com/data/typeorm
last-verified: 2026-09-26
status: verified
```

### Stem

`UsersService` injects `@InjectRepository(User) repo` and `DataSource`.
Startup fails as shown. What is missing?

### Code

```ts
@Module({
  imports: [TypeOrmModule.forRoot({ type: 'better-sqlite3', database: ':memory:', entities: [User] })],
  providers: [UsersService],
})
export class AppModule {}
```

```text
Nest can't resolve dependencies of the UsersService (?, DataSource). Please
make sure that the argument "UserRepository" at index [0] is available in the
AppModule module.
```

### Options

- A) `User` must be decorated with `@Injectable()` so Nest can construct it
- B) `DataSource` must be imported before the repository in the constructor
- C) `TypeOrmModule.forFeature([User])` in this module's `imports` array
- D) `synchronize: true` in `forRoot()`, so that the `user` table exists

### Answer

C

### Why

`@InjectRepository(User)` asks for the token `"UserRepository"`, which only
`forFeature([User])` registers. `DataSource` resolved fine (it comes from
`forRoot()`), which is why only index `[0]` shows `?`.

### Why not

- A) Entities are not providers; Nest never constructs them.
- B) Constructor order is irrelevant to resolution.
- D) Schema sync affects tables at query time, not DI tokens at startup.

## nestjs-L2-08-typeorm-integration-q03

```yaml
id: nestjs-L2-08-typeorm-integration-q03
skill: nestjs
level: L2
lesson: nestjs-L2-08-typeorm-integration
format: mcq
difficulty: 2
tags: [typeorm, testing, get-repository-token]
source: https://docs.nestjs.com/data/typeorm
last-verified: 2026-09-26
status: verified
```

### Stem

A unit test for `UsersService` must stub the repository that
`@InjectRepository(User)` expects. Which provider does that?

### Options

- A) `{ provide: getRepositoryToken(User), useValue: repoStub }`
- B) `{ provide: Repository, useValue: repoStub }` for the base class
- C) `{ provide: User, useValue: repoStub }`, keyed by the entity class
- D) `{ provide: 'Repository<User>', useValue: repoStub }` as a string

### Answer

A

### Why

`getRepositoryToken(User)` returns the exact token `@InjectRepository(User)`
uses (`UserRepository` in a real run), so the stub is injected with no
database (real run: the stub's result came back).

### Why not

- B) The generic base class is a different token; a real run failed with
  `argument "UserRepository" at index [0]`.
- C) The entity class is not the repository token.
- D) Generic type arguments do not exist at runtime; no such token is ever
  registered.

## nestjs-L2-08-typeorm-integration-q04

```yaml
id: nestjs-L2-08-typeorm-integration-q04
skill: nestjs
level: L2
lesson: nestjs-L2-08-typeorm-integration
format: what-breaks
difficulty: 3
trap: true
tags: [transactions, entity-manager, data-integrity]
source: https://typeorm.io/docs/transactions/
last-verified: 2026-09-26
status: verified
```

### Stem

On PostgreSQL, a refactor makes this method "transactional" by wrapping it in
`dataSource.transaction`. The balance starts at 100. What breaks?

### Scenario

```ts
async debit(id: number, amt: number) {
  await this.ds.transaction(async (_manager) => {
    await this.repo.decrement({ id }, 'balance', amt); // injected repository
    throw new Error('boom');
  });
}
```

### Options

- A) Nothing: every repository call inside the callback joins the transaction
- B) The debit commits anyway: the balance ends at 90 despite the rollback
- C) The debit deadlocks, since the injected repository waits on the transaction
- D) TypeORM rejects the call because a repository is used outside its manager

### Answer

B

### Why

Only queries issued through the `manager` passed to the callback run on the
transaction's connection; the injected repository uses another pooled
connection and autocommits (real run on PostgreSQL 16: balance 100 → 90 after
the rollback; `manager.getRepository(Account)` left it unchanged).

### Why not

- A) The `transaction()` callback does not rebind injected repositories.
- C) The injected repository writes on a different connection; with no row
  lock held by the transaction, nothing waits.
- D) TypeORM has no such guard; the misuse is silent.

## nestjs-L2-08-typeorm-integration-q05

```yaml
id: nestjs-L2-08-typeorm-integration-q05
skill: nestjs
level: L2
lesson: nestjs-L2-08-typeorm-integration
format: predict-output
difficulty: 2
tags: [typeorm, find-one-by, not-found]
source: https://github.com/typeorm/typeorm/blob/1.1.1/src/repository/Repository.ts
last-verified: 2026-09-26
status: verified
```

### Stem

No user with id 999 exists. What does the last line print?

### Code

```ts
const none = await this.repo.findOneBy({ id: 999 });
console.log(none);
```

### Answer

`null`

### Why

`findOneBy` resolves to `null` when nothing matches; it does not throw. A
controller that returns it answers 200 with an empty body unless you throw
`NotFoundException` yourself — or use `findOneByOrFail`, which rejects with
`EntityNotFoundError`.

### Verified-output

```text
null
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3, @nestjs/typeorm 12.0.1, typeorm 1.1.1, better-sqlite3 12.11.1 (`:memory:`)

## nestjs-L2-08-typeorm-integration-q06

```yaml
id: nestjs-L2-08-typeorm-integration-q06
skill: nestjs
level: L2
lesson: nestjs-L2-08-typeorm-integration
format: mcq
difficulty: 3
trap: true
tags: [typeorm, update, affected-rows]
source: https://github.com/typeorm/typeorm/blob/1.1.1/src/repository/Repository.ts
last-verified: 2026-09-26
status: verified
```

### Stem

A `PATCH /users/:id` handler calls `await repo.update({ id: 999 }, { name:
'nope' })` for an id that does not exist. What happens?

### Options

- A) It rejects with `EntityNotFoundError`, which surfaces as a 500
- B) It inserts a new row with id 999, the way `save()` upserts rows
- C) It resolves to `null`, which marks that no matching row was found
- D) It resolves normally, with `affected` equal to `0` on the result

### Answer

D

### Why

`update()` issues an `UPDATE ... WHERE` and reports how many rows changed
(real run: `affected: 0`). To return 404, check `result.affected` and throw
`NotFoundException`.

### Why not

- A) Only the `...OrFail` finders reject on a miss.
- B) `update()` never inserts; `save()` is the method that inserts or
  updates.
- C) `update()` always resolves to a result object, never `null`.

## nestjs-L2-08-typeorm-integration-q07

```yaml
id: nestjs-L2-08-typeorm-integration-q07
skill: nestjs
level: L2
lesson: nestjs-L2-08-typeorm-integration
format: predict-output
difficulty: 2
tags: [typeorm, save, upsert]
source: https://typeorm.io/docs/working-with-entity-manager/repository-api/
last-verified: 2026-09-26
status: verified
```

### Stem

`User` has a generated `id`, a `name`, and `balance` with database default
`0`; the table starts empty. What does the last line print?

### Code

```ts
const u = await repo.save({ name: 'x' });
await repo.save({ id: u.id, name: 'y' });
console.log(await repo.count(), JSON.stringify(await repo.findOneBy({ id: u.id })));
```

### Answer

`1 {"id":1,"name":"y","balance":0}`

### Why

`save()` updates when the entity (by primary key) already exists and inserts
otherwise, so the second call changes the row instead of adding one. The
`balance` column comes back at its database default of 0.

### Verified-output

```text
1 {"id":1,"name":"y","balance":0}
```

docker node:22 (v22.23.3), @nestjs/core 12.1.0, TypeScript 6.0.3, @nestjs/typeorm 12.0.1, typeorm 1.1.1, better-sqlite3 12.11.1 (`:memory:`)

## nestjs-L2-08-typeorm-integration-q08

```yaml
id: nestjs-L2-08-typeorm-integration-q08
skill: nestjs
level: L2
lesson: nestjs-L2-08-typeorm-integration
format: mcq
difficulty: 3
trap: true
tags: [typeorm, entities, entity-metadata]
source: https://docs.nestjs.com/data/typeorm
last-verified: 2026-09-26
status: verified
```

### Stem

`Ghost` is in a module's `forFeature([Ghost])` but not in `forRoot()`'s
`entities`, and `autoLoadEntities` is off. When does it fail?

### Options

- A) At startup, when `forFeature` finds no table for `Ghost` in the DB
- B) At startup, when Nest resolves the `GhostRepository` DI token
- C) At the first query, with `No metadata for "Ghost" was found.`
- D) Never: `forFeature` registers the entity with the data source too

### Answer

C

### Why

The app boots and the repository token resolves, but the data source has no
metadata for `Ghost`, so the first query throws `EntityMetadataNotFoundError`
(real run on 12.1.0 with TypeORM 1.1.1). Either list the entity in
`entities` or set `autoLoadEntities: true`.

### Why not

- A) Tables are not checked at startup unless schema sync runs.
- B) The DI token is registered by `forFeature`, so DI succeeds.
- D) Registering the entity with the data source is exactly what
  `autoLoadEntities` adds; it is off here.

## nestjs-L2-08-typeorm-integration-q09

```yaml
id: nestjs-L2-08-typeorm-integration-q09
skill: nestjs
level: L2
lesson: nestjs-L2-08-typeorm-integration
format: fill-blank
difficulty: 2
tags: [typeorm, auto-load-entities, for-root]
source: https://docs.nestjs.com/data/typeorm
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so every entity registered through `forFeature()` is added to
the data source without listing it in `entities`.

### Code

```ts
TypeOrmModule.forRoot({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  ____: true,
});
```

### Answer

`autoLoadEntities`

### Why

With `autoLoadEntities: true`, entities passed to `forFeature()` are added to
the data source's entity list automatically (real run: an empty `entities`
array plus `forFeature([User])` queried fine).

## nestjs-L2-08-typeorm-integration-q10

```yaml
id: nestjs-L2-08-typeorm-integration-q10
skill: nestjs
level: L2
lesson: nestjs-L2-08-typeorm-integration
format: mcq
difficulty: 2
tags: [typeorm, synchronize, production]
source: https://docs.nestjs.com/data/typeorm
last-verified: 2026-09-26
status: verified
```

### Stem

Why do the docs warn against `synchronize: true` in production?

### Options

- A) The schema is altered to match entities on start, which can lose data
- B) It opens a second connection pool that doubles the database load
- C) It turns off transactions so that migrations can run without locks
- D) It makes every query wait until the schema comparison has finished

### Answer

A

### Why

The docs: "Don't use `synchronize: true` in production; otherwise, you can
lose production data." Sync alters tables to match entity metadata, and a
renamed column can be dropped and recreated. Production uses migrations.

### Why not

- B) Sync uses the same data source; the pool size is unchanged.
- C) Transactions are unaffected by the setting.
- D) Sync runs once at initialization, not per query.

## nestjs-L2-08-typeorm-integration-q11

```yaml
id: nestjs-L2-08-typeorm-integration-q11
skill: nestjs
level: L2
lesson: nestjs-L2-08-typeorm-integration
format: fill-blank
difficulty: 2
tags: [typeorm, exports, repositories]
source: https://docs.nestjs.com/data/typeorm
last-verified: 2026-09-26
status: verified
```

### Stem

`BillingModule` imports `UsersModule` and injects `@InjectRepository(User)`.
Fill the blank in `UsersModule`.

### Code

```ts
@Module({
  imports: [TypeOrmModule.forFeature([User])],
  exports: [____],
})
export class UsersModule {}
```

### Answer

`TypeOrmModule`

### Why

Re-exporting `TypeOrmModule` hands the repositories registered by
`forFeature` on to importers (real run: without it, `argument
"UserRepository" at index [0] is available in the BillingModule module`
failed; with it, the app booted).

## nestjs-L2-08-typeorm-integration-q12

```yaml
id: nestjs-L2-08-typeorm-integration-q12
skill: nestjs
level: L2
lesson: nestjs-L2-08-typeorm-integration
format: mcq
difficulty: 2
tags: [typeorm, for-root-async, configuration]
source: https://docs.nestjs.com/data/typeorm
last-verified: 2026-09-26
status: verified
```

### Stem

The database URL comes from a config provider that must be injected. Why
use `TypeOrmModule.forRootAsync({ useFactory, inject })` over `forRoot()`?

### Options

- A) It opens the connection lazily, on the first query instead of at startup
- B) Its factory can receive injected providers, such as the config service
- C) It is required for PostgreSQL, while `forRoot()` supports only SQLite
- D) It runs the connection on a worker thread, off the main event loop

### Answer

B

### Why

`forRoot()` takes a plain object evaluated at import time; `forRootAsync()`
builds the options in a factory whose dependencies are listed in `inject`
(real run: a factory injecting a `'DBNAME'` provider booted fine).

### Why not

- A) Both variants initialize the data source during bootstrap.
- C) Both work for every driver TypeORM supports.
- D) Nest runs the factory on the main thread like any provider.
