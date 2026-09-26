---
lesson: nestjs-L3-07-microservices-transports
title: Microservices transports
skill: nestjs
track: advanced
level: L3
status: verified
version-pin: "NestJS 12.x (Node 22)"
question-count: 12
updated: 2026-09-26
---

## nestjs-L3-07-microservices-transports-q01

```yaml
id: nestjs-L3-07-microservices-transports-q01
skill: nestjs
level: L3
lesson: nestjs-L3-07-microservices-transports
format: what-breaks
difficulty: 4
trap: true
tags: [microservices, client-proxy, cold-observables]
source: https://docs.nestjs.com/microservices/basics
last-verified: 2026-09-26
status: verified
```

### Stem

A PR "fires and forgets" a request-response call to speed up the endpoint.
What happens to the `{ cmd: 'recalc' }` message?

### Scenario

```ts
@Post('orders')
async create(@Body() dto: CreateOrderDto) {
  const order = await this.orders.create(dto);
  this.client.send({ cmd: 'recalc' }, order.id);
  return order;
}
```

### Options

- A) It is sent right away, and the response is dropped when it arrives later
- B) It is sent at the end of the request, once Nest flushes pending observables
- C) It is sent, and the recalc service's reply is logged as an unhandled value
- D) It is never sent: `send()` returns a cold Observable nobody subscribes to

### Answer

D

### Why

`send()` "returns a **cold `Observable`**, which means that you have to
subscribe to it explicitly before the message is sent" (real run: the
handler's log stayed empty). For fire-and-forget semantics use `emit()`
with an `@EventPattern()` handler, whose Observable is hot.

### Why not

- A) Nothing is sent until someone subscribes.
- B) Nest does not track or flush unsubscribed observables.
- C) No request, so no reply exists to log.

## nestjs-L3-07-microservices-transports-q02

```yaml
id: nestjs-L3-07-microservices-transports-q02
skill: nestjs
level: L3
lesson: nestjs-L3-07-microservices-transports
format: predict-output
difficulty: 3
variant-of: nestjs-L3-07-microservices-transports-q01
tags: [microservices, event-pattern, hot-observables]
source: https://docs.nestjs.com/microservices/basics
last-verified: 2026-09-26
status: verified
```

### Stem

Two handlers in the service listen to the same event; each pushes its name to
`log`. The producer never subscribes to `emit()`. What is printed after the
pause?

### Code

```ts
@EventPattern('user_created') a() { log.push('handlerA'); }
@EventPattern('user_created') b() { log.push('handlerB'); }

// producer
client.emit('user_created', { id: 1 });
await sleep(200);
console.log(JSON.stringify(log.sort()));
```

### Answer

`["handlerA","handlerB"]`

### Why

`emit()` returns a hot Observable: "the proxy immediately attempts to deliver
the event, whether or not you subscribe". And "you can register multiple
event handlers for a single event pattern, and Nest triggers all of them in
parallel".

### Verified-output

```text
["handlerA","handlerB"]
```

docker node:22 (v22.23.3), @nestjs/microservices 12.1.0, TCP transport

## nestjs-L3-07-microservices-transports-q03

```yaml
id: nestjs-L3-07-microservices-transports-q03
skill: nestjs
level: L3
lesson: nestjs-L3-07-microservices-transports
format: predict-output
difficulty: 3
tags: [microservices, message-pattern, observables]
source: https://docs.nestjs.com/microservices/basics
last-verified: 2026-09-26
status: verified
```

### Stem

What does the producer print?

### Code

```ts
// service
@MessagePattern({ cmd: 'stream' })
stream() { return from([1, 2, 3]); }

// producer
const last = await lastValueFrom(client.send({ cmd: 'stream' }, {}));
const all = await lastValueFrom(client.send({ cmd: 'stream' }, {}).pipe(toArray()));
console.log(last, JSON.stringify(all));
```

### Answer

`3 [1,2,3]`

### Why

A handler returning an Observable "responds three times, once for each item",
and the client Observable emits each response until the stream completes;
`lastValueFrom` keeps only the final one, while `toArray()` collects them all.

### Verified-output

```text
3 [1,2,3]
```

docker node:22 (v22.23.3), @nestjs/microservices 12.1.0, TCP transport

## nestjs-L3-07-microservices-transports-q04

```yaml
id: nestjs-L3-07-microservices-transports-q04
skill: nestjs
level: L3
lesson: nestjs-L3-07-microservices-transports
format: debug-snippet
difficulty: 3
trap: true
tags: [microservices, message-pattern, controllers]
source: https://docs.nestjs.com/microservices/basics
last-verified: 2026-09-26
status: verified
```

### Stem

Calls to `{ cmd: 'price' }` fail with `There is no matching message handler
defined in the remote service.` The service boots cleanly. What is wrong?

### Code

```ts
@Injectable()
export class PricingService {
  @MessagePattern({ cmd: 'price' })
  price(sku: string) { return this.lookup(sku); }
}
@Module({ providers: [PricingService] })
export class PricingModule {}
```

### Options

- A) The pattern must be a string; object patterns need a custom serializer first
- B) The handler lives in a provider; message handlers only work in controllers
- C) The service needs `@Payload()` on `sku`, or the handler is not registered
- D) `PricingModule` must be imported by the client app so it sees the pattern

### Answer

B

### Why

"Use this decorator only within controller classes, as they serve as the
entry points for your application. The Nest runtime ignores it in providers"
(real run: the same error for a provider-hosted pattern). Move the handler
into a `@Controller()` listed in `controllers`.

### Why not

- A) Object patterns are standard, as in `{ cmd: 'sum' }`.
- C) `@Payload()` is optional; the first argument is the data by default.
- D) Handlers are registered by the service, never by the client.

## nestjs-L3-07-microservices-transports-q05

```yaml
id: nestjs-L3-07-microservices-transports-q05
skill: nestjs
level: L3
lesson: nestjs-L3-07-microservices-transports
format: predict-output
difficulty: 3
tags: [microservices, rpc-exception, error-shape]
source: https://docs.nestjs.com/microservices/exception-filters
last-verified: 2026-09-26
status: verified
```

### Stem

The handler throws an `RpcException`. What error value does the producer's
`catch` receive?

### Code

```ts
@MessagePattern({ cmd: 'check' })
check() { throw new RpcException('bad input'); }

// producer
try { await firstValueFrom(client.send({ cmd: 'check' }, {})); }
catch (e) { console.log(JSON.stringify(e)); }
```

### Answer

`{"status":"error","message":"bad input"}`

### Why

Nest turns an `RpcException` into an error object with `status` and
`message` and sends it back on the response channel, where the client
Observable errors with it. An object passed to `RpcException` is returned
"as is" instead.

### Verified-output

```text
{"status":"error","message":"bad input"}
```

docker node:22 (v22.23.3), @nestjs/microservices 12.1.0, TCP transport

## nestjs-L3-07-microservices-transports-q06

```yaml
id: nestjs-L3-07-microservices-transports-q06
skill: nestjs
level: L3
lesson: nestjs-L3-07-microservices-transports
format: debug-snippet
difficulty: 4
trap: true
variant-of: nestjs-L3-07-microservices-transports-q05
tags: [microservices, validation-pipe, rpc-exception]
source: https://docs.nestjs.com/microservices/pipes
last-verified: 2026-09-26
status: verified
```

### Stem

Invalid payloads reach the producer as
`{"status":"error","message":"Internal server error"}`, with no validation
details. What fixes it?

### Code

```ts
@MessagePattern({ cmd: 'sum' })
@UsePipes(new ValidationPipe())
sum(@Payload() dto: SumDto) { /* ... */ }
```

### Options

- A) Replace `@UsePipes()` with a global pipe registered in the client application
- B) Remove `@Payload()`, since pipes skip decorated microservice arguments
- C) Pass an `exceptionFactory` that makes `ValidationPipe` throw `RpcException`
- D) Return the validation errors from the handler instead of throwing them

### Answer

C

### Why

`ValidationPipe` throws `BadRequestException`, an `HttpException`, and
"unless a custom exception filter handles it, an `HttpException` thrown
during message handling reaches the client as a generic `Internal server
error` message" (real run: exactly that body). The docs set
`exceptionFactory: (errors) => new RpcException(errors)`.

### Why not

- A) Pipes run in the service that handles the message, not the client.
- B) Pipes run for `@Payload()` arguments; that is where validation happens.
- D) The pipe throws before the handler runs.

## nestjs-L3-07-microservices-transports-q07

```yaml
id: nestjs-L3-07-microservices-transports-q07
skill: nestjs
level: L3
lesson: nestjs-L3-07-microservices-transports
format: fill-blank
difficulty: 2
tags: [microservices, timeouts, rxjs]
source: https://docs.nestjs.com/microservices/basics
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the RxJS operator so the call errors if the service does not answer
within 5 seconds.

### Code

```ts
this.client
  .send<TResult, TInput>(pattern, data)
  .pipe(____(5000));
```

### Answer

`timeout`

### Why

Without a timeout the caller waits for as long as the service stays silent;
with it, "the `Observable` errors with a `TimeoutError`" (real run with a
100 ms limit on a 300 ms handler: `TimeoutError Timeout has occurred`).

## nestjs-L3-07-microservices-transports-q08

```yaml
id: nestjs-L3-07-microservices-transports-q08
skill: nestjs
level: L3
lesson: nestjs-L3-07-microservices-transports
format: predict-output
difficulty: 3
trap: true
tags: [microservices, serialization, payloads]
source: https://docs.nestjs.com/microservices/basics
last-verified: 2026-09-26
status: verified
```

### Stem

The producer sends a `Date`. What does the service return?

### Code

```ts
@MessagePattern({ cmd: 'date' })
date(d: { at: Date }) { return typeof d.at + ':' + (d.at instanceof Date); }

// producer
console.log(await firstValueFrom(client.send({ cmd: 'date' }, { at: new Date() })));
```

### Answer

`string:false`

### Why

The TCP transporter's default `JsonSocket` serializes payloads as JSON, so a
`Date` arrives as its ISO string; the TypeScript type is only a claim. Convert
it on arrival, for example with a `ValidationPipe({ transform: true })`
configured to throw `RpcException`.

### Verified-output

```text
string:false
```

docker node:22 (v22.23.3), @nestjs/microservices 12.1.0, TCP transport

## nestjs-L3-07-microservices-transports-q09

```yaml
id: nestjs-L3-07-microservices-transports-q09
skill: nestjs
level: L3
lesson: nestjs-L3-07-microservices-transports
format: mcq
difficulty: 4
tags: [microservices, patterns, routing]
source: https://github.com/nestjs/nest/blob/v12.1.0/packages/microservices/utils/transform-pattern.utils.ts
last-verified: 2026-09-26
status: verified
```

### Stem

The service declares `@MessagePattern({ a: 1, b: 2 })`. A client sends
`client.send({ b: 2, a: 1 }, {})`. What happens?

### Options

- A) It fails with "no matching message handler", since key order differs
- B) It matches only on the TCP transport, which keeps raw object patterns
- C) It matches, but only after the client is configured to sort its keys
- D) It matches, because Nest sorts pattern keys before building the route

### Answer

D

### Why

Object patterns are turned into route strings by `transformPatternToRoute()`,
which sorts the keys first, so key order never affects matching (real run:
`"matched"`).

### Why not

- A) Key order is normalized away.
- B) Every transporter uses the same pattern-to-route transform.
- C) No client option is needed; sorting is built in.

## nestjs-L3-07-microservices-transports-q10

```yaml
id: nestjs-L3-07-microservices-transports-q10
skill: nestjs
level: L3
lesson: nestjs-L3-07-microservices-transports
format: mcq
difficulty: 3
tags: [microservices, redis-transport, delivery-guarantees]
source: https://docs.nestjs.com/microservices/redis
last-verified: 2026-09-26
status: verified
```

### Stem

Orders emit `order_paid` over the Redis transporter. The invoicing service is
redeploying for 30 seconds. What happens to events emitted in that window?

### Options

- A) Redis keeps them in the channel and delivers them once it resubscribes
- B) They are lost; pub/sub discards a message nobody is subscribed to then
- C) The producer's `emit()` Observable errors so the caller can retry later
- D) Nest buffers them in the producer until a subscriber acknowledges them

### Answer

B

### Why

The Redis transporter uses pub/sub, where messages are "fire-and-forget: if a
message is published and no subscriber is interested in it, the message is
removed and can't be recovered". Events that must survive downtime need a
durable transport or an outbox.

### Why not

- A) Pub/sub channels do not persist messages.
- C) Publishing succeeds even with zero subscribers.
- D) Nest adds no buffering or acknowledgement on top of Redis pub/sub.

## nestjs-L3-07-microservices-transports-q11

```yaml
id: nestjs-L3-07-microservices-transports-q11
skill: nestjs
level: L3
lesson: nestjs-L3-07-microservices-transports
format: mcq
difficulty: 3
tags: [microservices, client-proxy, lazy-connection]
source: https://docs.nestjs.com/microservices/basics
last-verified: 2026-09-26
status: verified
```

### Stem

The gateway boots "healthy" even when the math service is down, and the first
user request then fails with `ECONNREFUSED`. How do you make boot fail
instead?

### Options

- A) Set `retryAttempts: 0` on the client so it fails on its own during startup
- B) Mark the `ClientsModule` registration `global` so it connects on import
- C) `await this.client.connect()` inside the `onApplicationBootstrap()` hook
- D) Subscribe to `this.client.status` in the constructor of the client host

### Answer

C

### Why

"The `ClientProxy` is lazy. It doesn't initiate a connection immediately";
calling `connect()` in `onApplicationBootstrap()` delays bootstrapping until
the connection exists, and "if the connection can't be created, the
`connect()` method rejects".

### Why not

- A) Retry settings do not make the client connect at boot.
- B) Visibility of the provider has nothing to do with when it connects.
- D) Watching status reports changes; it does not start a connection.

## nestjs-L3-07-microservices-transports-q12

```yaml
id: nestjs-L3-07-microservices-transports-q12
skill: nestjs
level: L3
lesson: nestjs-L3-07-microservices-transports
format: what-breaks
difficulty: 4
trap: true
tags: [microservices, event-pattern, error-handling]
source: https://docs.nestjs.com/microservices/exception-filters
last-verified: 2026-09-26
status: verified
```

### Stem

The billing team relies on `await lastValueFrom(client.emit(...))` rejecting
when the consumer fails. What does the producer see when this handler throws?

### Scenario

```ts
@EventPattern('invoice_requested')
handle() { throw new RpcException('event failed'); }
```

### Options

- A) The `await` resolves normally; event errors never reach the producer
- B) The `await` rejects with a generic `Internal server error` message
- C) The `await` rejects with `{"status":"error","message":"event failed"}`
- D) The `await` hangs, since the event's response stream is never closed

### Answer

A

### Why

"An event handler has no response stream", so a failure stays in the
consuming service (real run: the producer's `await` resolved). Handle event
errors in the consumer, for example with a filter that logs or dead-letters.

### Why not

- B) Nothing at all is sent back for events.
- C) That shape is sent only for request-response messages.
- D) The emit Observable completes after delivery.
