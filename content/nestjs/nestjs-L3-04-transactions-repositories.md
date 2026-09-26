---
lesson: nestjs-L3-04-transactions-repositories
title: Transactions & repositories
skill: nestjs
track: data-persistence
level: L3
status: verified
version-pin: "NestJS 12.x (Node 22)"
question-count: 12
updated: 2026-09-26
---

## nestjs-L3-04-transactions-repositories-q01

```yaml
id: nestjs-L3-04-transactions-repositories-q01
skill: nestjs
level: L3
lesson: nestjs-L3-04-transactions-repositories
format: order-steps
difficulty: 3
tags: [typeorm, query-runner, transactions]
source: https://docs.nestjs.com/data/typeorm
last-verified: 2026-09-26
status: verified
```

### Stem

Put the happy path of a `QueryRunner` transaction in order.

### Steps

- A) `await queryRunner.startTransaction()`
- B) `await queryRunner.release()` in `finally`
- C) `const queryRunner = this.dataSource.createQueryRunner()`
- D) `await queryRunner.manager.save(...)` for each write
- E) `await queryRunner.connect()`
- F) `await queryRunner.commitTransaction()`

### Answer

C, E, A, D, F, B

### Why

The runner must hold a pooled connection before it can open a transaction on
it, all writes go through `queryRunner.manager` so they use that connection,
and `release()` sits in `finally` so the connection returns to the pool
whether the transaction committed or rolled back.

## nestjs-L3-04-transactions-repositories-q02

```yaml
id: nestjs-L3-04-transactions-repositories-q02
skill: nestjs
level: L3
lesson: nestjs-L3-04-transactions-repositories
format: what-breaks
difficulty: 3
trap: true
tags: [typeorm, query-runner, error-handling]
source: https://docs.nestjs.com/data/typeorm
last-verified: 2026-09-26
status: verified
```

### Stem

A service copies the docs' `QueryRunner` example verbatim, and its controller
answers `201` whenever `createMany()` resolves. What happens when the second
`save()` violates a constraint?

### Scenario

```ts
try {
  await queryRunner.manager.save(users[0]);
  await queryRunner.manager.save(users[1]);
  await queryRunner.commitTransaction();
} catch (err) {
  await queryRunner.rollbackTransaction();
} finally {
  await queryRunner.release();
}
```

### Options

- A) The client gets a 500, since the constraint error escapes `createMany()`
- B) The client gets a 201 and neither user row exists in the database
- C) The client gets a 201 and only the first user row remains committed
- D) The client gets a 400, since Nest maps constraint errors to bad requests

### Answer

B

### Why

The `catch` rolls back but never rethrows, so `createMany()` resolves
normally and the caller reports success for work that was undone (real run:
the method returned, table count `0`). Rethrow after `rollbackTransaction()`
so the failure reaches the exception layer.

### Why not

- A) The error is swallowed inside the `catch` block.
- C) The rollback undid the first write as well.
- D) Nest maps no database errors on its own; an unmapped one would be a 500.

## nestjs-L3-04-transactions-repositories-q03

```yaml
id: nestjs-L3-04-transactions-repositories-q03
skill: nestjs
level: L3
lesson: nestjs-L3-04-transactions-repositories
format: what-breaks
difficulty: 4
tags: [typeorm, query-runner, connection-pool]
source: https://docs.nestjs.com/data/typeorm
last-verified: 2026-09-26
status: verified
```

### Stem

A PR drops the `finally { await queryRunner.release(); }` block because
"commit already ends the transaction". The Postgres pool has 10 connections.
What happens under traffic?

### Scenario

```ts
const qr = this.dataSource.createQueryRunner();
await qr.connect();
await qr.startTransaction();
await qr.manager.save(order);
await qr.commitTransaction();
// no release()
```

### Options

- A) Nothing, since `commitTransaction()` hands the connection back to the pool
- B) Each request opens a brand-new connection, so Postgres hits `max_connections`
- C) After 10 requests, every query waits on the pool, including plain reads
- D) The connection is released when the query runner is garbage-collected

### Answer

C

### Why

Committing ends the transaction but the runner keeps its pooled connection
until `release()`; "you need to release a manually instantiated query
runner". Once every pooled connection is held, new queries queue (real run
with `poolSize: 3` and three unreleased runners: a plain `count()` was still
waiting after 3000 ms).

### Why not

- A) Only `release()` returns the connection.
- B) The pool caps connections; requests wait instead of opening more.
- D) Nothing releases connections on garbage collection.

## nestjs-L3-04-transactions-repositories-q04

```yaml
id: nestjs-L3-04-transactions-repositories-q04
skill: nestjs
level: L3
lesson: nestjs-L3-04-transactions-repositories
format: predict-output
difficulty: 4
trap: true
tags: [typeorm, nested-transactions, entity-manager]
source: https://typeorm.io/docs/transactions
last-verified: 2026-09-26
status: verified
```

### Stem

On PostgreSQL, a helper opens its own transaction from inside another one.
The table starts empty. What does the last line print?

### Code

```ts
await dataSource.transaction(async (manager) => {
  await manager.save(Account, { balance: 1 });
  await dataSource.transaction(async (inner) => {
    await inner.save(Account, { balance: 2 });
  });
  throw new Error('outer fails');
}).catch(() => {});
console.log((await repo.find()).map((a) => a.balance));
```

### Answer

`[ 2 ]`

### Why

`dataSource.transaction()` always takes a fresh connection and a new
transaction, so the inner one commits independently and survives the outer
rollback. TypeORM's rule is to run everything through the provided manager:
"DO NOT USE GLOBAL ENTITY MANAGER".

### Verified-output

```text
[ 2 ]
```

docker node:22 (v22.23.3), @nestjs/typeorm 12.0.1, typeorm 1.1.1, PostgreSQL 17.11

## nestjs-L3-04-transactions-repositories-q05

```yaml
id: nestjs-L3-04-transactions-repositories-q05
skill: nestjs
level: L3
lesson: nestjs-L3-04-transactions-repositories
format: fill-blank
difficulty: 3
tags: [typeorm, custom-repositories, transactions]
source: https://typeorm.io/docs/working-with-entity-manager/custom-repository/
last-verified: 2026-09-26
status: verified
```

### Stem

`UsersService` holds an injected (possibly `extend()`ed) repository. Fill the
blank so its methods run inside the transaction.

### Code

```ts
await this.dataSource.transaction(async (manager) => {
  const users = manager.____(this.usersRepository);
  await users.save(newUser);
});
```

### Answer

`withRepository`

### Why

"In order to use custom repositories within transaction, you must use
`withRepository` method of the provided entity manager instance"; it returns
the same repository (custom methods included) bound to the transaction's
query runner (real run: a write through it was rolled back, count `0`).

## nestjs-L3-04-transactions-repositories-q06

```yaml
id: nestjs-L3-04-transactions-repositories-q06
skill: nestjs
level: L3
lesson: nestjs-L3-04-transactions-repositories
format: predict-output
difficulty: 4
trap: true
tags: [typeorm, lost-update, isolation-levels]
source: https://www.postgresql.org/docs/17/transaction-iso.html
last-verified: 2026-09-26
status: verified
```

### Stem

The balance starts at 100 and two requests debit 30 at the same time, each in
its own transaction on PostgreSQL defaults. What does the last line print?

### Code

```ts
const debit = () => dataSource.transaction(async (m) => {
  const a = await m.findOneByOrFail(Account, { id });
  await sleep(50);
  a.balance -= 30;
  await m.save(a);
});
await Promise.all([debit(), debit()]);
console.log((await repo.findOneByOrFail({ id })).balance);
```

### Answer

`70`

### Why

Read Committed is PostgreSQL's default, and a plain `SELECT` takes no row
lock: both transactions read 100 and both write 70, so one debit is lost. A
transaction alone does not serialize read-modify-write.

### Verified-output

```text
70
```

docker node:22 (v22.23.3), @nestjs/typeorm 12.0.1, typeorm 1.1.1, PostgreSQL 17.11

## nestjs-L3-04-transactions-repositories-q07

```yaml
id: nestjs-L3-04-transactions-repositories-q07
skill: nestjs
level: L3
lesson: nestjs-L3-04-transactions-repositories
format: mcq
difficulty: 4
trap: true
variant-of: nestjs-L3-04-transactions-repositories-q06
tags: [typeorm, version-column, optimistic-locking]
source: https://typeorm.io/docs/entity/entities
last-verified: 2026-09-26
status: verified
```

### Stem

To fix q06, a teammate adds `@VersionColumn() version: number` to `Account`
and changes nothing else. What does the same concurrent run produce now?

### Options

- A) One debit fails with `OptimisticLockVersionMismatchError`; balance 70
- B) The second `save()` blocks until the first commits, ending at balance 40
- C) One `save()` silently retries with fresh data, and the balance ends at 40
- D) Both debits succeed and the balance is still 70; the version just goes up

### Answer

D

### Why

`@VersionColumn` is "automatically set to the version of the entity … each
time you call save"; `save()` does not check the old version (real run: both
fulfilled, balance 70). Enforce it yourself, for example
`findOne({ lock: { mode: 'optimistic', version } })`, or take a pessimistic
row lock.

### Why not

- A) Only an explicit optimistic `lock` find raises that error.
- B) Nothing takes a row lock at the read.
- C) TypeORM never retries writes.

## nestjs-L3-04-transactions-repositories-q08

```yaml
id: nestjs-L3-04-transactions-repositories-q08
skill: nestjs
level: L3
lesson: nestjs-L3-04-transactions-repositories
format: fill-blank
difficulty: 3
variant-of: nestjs-L3-04-transactions-repositories-q06
tags: [typeorm, pessimistic-locking, lost-update]
source: https://typeorm.io/docs/working-with-entity-manager/find-options/
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the lock mode so the q06 debits serialize on the row and the balance
ends at 40.

### Code

```ts
const a = await m.findOneOrFail(Account, {
  where: { id },
  lock: { mode: '____' },
});
```

### Answer

`pessimistic_write`

### Why

`pessimistic_write` issues `SELECT … FOR UPDATE` on PostgreSQL, so the second
transaction's read waits until the first commits and then sees 70 (real run:
final balance `40`).

## nestjs-L3-04-transactions-repositories-q09

```yaml
id: nestjs-L3-04-transactions-repositories-q09
skill: nestjs
level: L3
lesson: nestjs-L3-04-transactions-repositories
format: predict-output
difficulty: 3
tags: [typeorm, pessimistic-locking, transactions]
source: https://typeorm.io/docs/working-with-entity-manager/find-options/
last-verified: 2026-09-26
status: verified
```

### Stem

A read-for-update helper uses the injected repository directly. What is
printed?

### Code

```ts
try {
  await repo.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
  console.log('ok');
} catch (e) { console.log(e.name + ': ' + e.message); }
```

### Options

- A) `ok`, because the query runs in autocommit mode and takes the lock anyway
- B) `PessimisticLockTransactionRequiredError: An open transaction is required for pessimistic lock.`
- C) `ok`, because the repository opens an implicit transaction for this read
- D) `QueryFailedError: SELECT ... FOR UPDATE cannot be used outside of an explicit transaction block`

### Answer

B

### Why

A row lock only lasts as long as its transaction, so TypeORM refuses a
pessimistic lock on a connection with no open transaction instead of taking
a lock that would vanish at once.

### Why not

- A) TypeORM rejects the lock before sending the query.
- C) A plain repository read opens no transaction.
- D) The check happens in TypeORM, not as a database error.

### Verified-output

```text
PessimisticLockTransactionRequiredError: An open transaction is required for pessimistic lock.
```

docker node:22 (v22.23.3), @nestjs/typeorm 12.0.1, typeorm 1.1.1, PostgreSQL 17.11

## nestjs-L3-04-transactions-repositories-q10

```yaml
id: nestjs-L3-04-transactions-repositories-q10
skill: nestjs
level: L3
lesson: nestjs-L3-04-transactions-repositories
format: mcq
difficulty: 4
tags: [typeorm, serializable, retries]
source: https://www.postgresql.org/docs/17/transaction-iso.html
last-verified: 2026-09-26
status: verified
```

### Stem

The q06 debit now runs as `dataSource.transaction('SERIALIZABLE', …)`. One of
the two calls rejects with `could not serialize access due to concurrent
update` (code `40001`). What should the service do?

### Options

- A) Retry the whole transaction callback, including the read of the balance
- B) Retry just the failing `save()` on the same transaction's entity manager
- C) Treat it as a bug and return 500; `SERIALIZABLE` should never fail
- D) Downgrade that call to `READ COMMITTED` so it cannot fail the second time

### Answer

A

### Why

PostgreSQL's guidance for this error is to "abort the current transaction and
retry the whole transaction"; the retry re-reads 70 and writes 40. The failed
transaction is already aborted, so no statement can be retried inside it.

### Why not

- B) An aborted transaction accepts no further statements.
- C) Serialization failures are the expected way `SERIALIZABLE` reports conflicts.
- D) That reintroduces the lost update from q06.

## nestjs-L3-04-transactions-repositories-q11

```yaml
id: nestjs-L3-04-transactions-repositories-q11
skill: nestjs
level: L3
lesson: nestjs-L3-04-transactions-repositories
format: predict-output
difficulty: 2
tags: [typeorm, transactions, rollback]
source: https://typeorm.io/docs/transactions
last-verified: 2026-09-26
status: verified
```

### Stem

`balance` is `NOT NULL` and the table starts empty. What two lines are
printed?

### Code

```ts
await dataSource.transaction(async (m) => {
  await m.save(Account, { balance: 1 });
  await m.save(Account, { balance: null });
}).catch((e) => console.log(e.name));
console.log(await repo.count());
```

### Answer

`QueryFailedError` then `0`

### Why

When the callback throws, `transaction()` rolls back everything done through
the provided manager, including the first successful insert, and rethrows
the error to the caller.

### Verified-output

```text
QueryFailedError
0
```

docker node:22 (v22.23.3), @nestjs/typeorm 12.0.1, typeorm 1.1.1, PostgreSQL 17.11

## nestjs-L3-04-transactions-repositories-q12

```yaml
id: nestjs-L3-04-transactions-repositories-q12
skill: nestjs
level: L3
lesson: nestjs-L3-04-transactions-repositories
format: mcq
difficulty: 3
tags: [typeorm, custom-repositories, extend]
source: https://typeorm.io/docs/working-with-entity-manager/custom-repository/
last-verified: 2026-09-26
status: verified
```

### Stem

A NestJS 12 app on TypeORM 1.x needs a `findByName()` method on the users
repository. Which approach does the TypeORM documentation show?

### Options

- A) Decorate a `Repository<User>` subclass with `@EntityRepository(User)`
- B) Register the method as a `@EventSubscriber()` that listens to `User`
- C) Call `.extend({ findByName() {…} })` on the entity's `Repository`
- D) Pass the method in `TypeOrmModule.forFeature([User], { methods })`

### Answer

C

### Why

"In order to extend `UserRepository` functionality you can use `.extend`
method of `Repository` class"; `@EntityRepository` is gone (it is not
exported by `typeorm` 1.1.1). Inside transactions, pass the extended
repository through `manager.withRepository()`.

### Why not

- A) That is the removed pre-0.3 pattern.
- B) Subscribers react to entity events; they do not add query methods.
- D) `forFeature()` takes entities and a data source name, no methods.
