---
lesson: nestjs-L4-05-websocket-gateways
title: WebSocket gateways
skill: nestjs
track: advanced
level: L4
status: verified
version-pin: "NestJS 12.x (Node 22)"
question-count: 12
updated: 2026-09-26
---

## nestjs-L4-05-websocket-gateways-q01

```yaml
id: nestjs-L4-05-websocket-gateways-q01
skill: nestjs
level: L4
lesson: nestjs-L4-05-websocket-gateways
format: predict-output
difficulty: 3
tags: [websockets, acknowledgements, socket-io]
source: https://docs.nestjs.com/websockets/gateways
last-verified: 2026-09-26
status: verified
```

### Stem

With the socket.io adapter, what does the client print?

### Code

```ts
// gateway
@SubscribeMessage('echo')
echo(@MessageBody() data: unknown) { return data; }

// client
const reply = await socket.timeout(500).emitWithAck('echo', { name: 'Nest' });
console.log(JSON.stringify(reply));
```

### Answer

`{"name":"Nest"}`

### Why

"Returning a value from a message handler implicitly sends an
acknowledgment": the return value travels back through the client's ack
callback, which `emitWithAck()` turns into a promise.

### Verified-output

```text
{"name":"Nest"}
```

docker node:22 (v22.23.3), @nestjs/platform-socket.io 12.1.0, socket.io-client 4.8.4

## nestjs-L4-05-websocket-gateways-q02

```yaml
id: nestjs-L4-05-websocket-gateways-q02
skill: nestjs
level: L4
lesson: nestjs-L4-05-websocket-gateways
format: what-breaks
difficulty: 4
trap: true
variant-of: nestjs-L4-05-websocket-gateways-q01
tags: [websockets, acknowledgements, events]
source: https://docs.nestjs.com/websockets/gateways
last-verified: 2026-09-26
status: verified
```

### Stem

The same handler returns `data`. A new client listens for the reply as an
event instead. What does it receive?

### Scenario

```ts
socket.on('echo', (d) => render(d));
socket.emit('echo', { name: 'Nest' });
```

### Options

- A) The payload, since Nest emits every returned value as a same-named event
- B) Nothing: a plain return value is sent only as an ack, and there is none
- C) The payload twice, once on the `echo` listener and once as an ack reply
- D) An `exception` event, because the client did not supply an ack callback

### Answer

B

### Why

A plain return value becomes the acknowledgment and needs the client's ack
callback. To push an event instead, return `{ event, data }` (`WsResponse`),
which "the client must add another event listener" to receive (real run:
`multi` delivered as an event only when the handler returned `{ event, data }`).

### Why not

- A) Only a `{ event, data }` return is emitted as an event.
- C) Without an ack callback there is no second channel either.
- D) A missing ack callback is not an error.

## nestjs-L4-05-websocket-gateways-q03

```yaml
id: nestjs-L4-05-websocket-gateways-q03
skill: nestjs
level: L4
lesson: nestjs-L4-05-websocket-gateways
format: mcq
difficulty: 4
trap: true
tags: [websockets, acknowledgements, return-values]
source: https://docs.nestjs.com/websockets/gateways
last-verified: 2026-09-26
status: verified
```

### Stem

A client calls `emitWithAck()` with a 500 ms timeout on two handlers: one
returns `false`, the other returns `undefined`. What does the client get?

### Options

- A) An ack of `false` for the first and an ack of `null` for the second
- B) A timeout for both, since falsy return values are never acknowledged
- C) An ack of `undefined` for both, since falsy values are all normalised
- D) An ack of `false` for the first; the second times out with no reply

### Answer

D

### Why

"If you don't want to respond to the client, omit the `return` statement (or
return `null` or `undefined`). Other falsy values, such as `false` or `0`,
are still sent as a response" (real run: `ack false`, then `operation has
timed out`).

### Why not

- A) `undefined` suppresses the response instead of becoming `null`.
- B) `false` and `0` are sent.
- C) Nest does not normalise falsy values.

## nestjs-L4-05-websocket-gateways-q04

```yaml
id: nestjs-L4-05-websocket-gateways-q04
skill: nestjs
level: L4
lesson: nestjs-L4-05-websocket-gateways
format: predict-output
difficulty: 4
tags: [websockets, ws-exception, error-shape]
source: https://docs.nestjs.com/websockets/exception-filters
last-verified: 2026-09-26
status: verified
```

### Stem

The client listens on `exception`. What does it receive?

### Code

```ts
// gateway
@SubscribeMessage('login')
login() { throw new WsException('Invalid credentials.'); }

// client
socket.on('exception', (e) => console.log(JSON.stringify(e)));
socket.emit('login', { name: 'Nest' });
```

### Answer

`{"status":"error","message":"Invalid credentials.","cause":{"pattern":"login","data":{"name":"Nest"}}}`

### Why

Nest catches the `WsException` and "emits an `exception` message to the
client", with `cause` carrying the pattern and payload so the client can tell
which message failed.

### Verified-output

```text
{"status":"error","message":"Invalid credentials.","cause":{"pattern":"login","data":{"name":"Nest"}}}
```

docker node:22 (v22.23.3), @nestjs/platform-socket.io 12.1.0, socket.io-client 4.8.4

## nestjs-L4-05-websocket-gateways-q05

```yaml
id: nestjs-L4-05-websocket-gateways-q05
skill: nestjs
level: L4
lesson: nestjs-L4-05-websocket-gateways
format: debug-snippet
difficulty: 4
trap: true
tags: [websockets, validation-pipe, ws-exception]
source: https://docs.nestjs.com/websockets/pipes
last-verified: 2026-09-26
status: verified
```

### Stem

Invalid payloads reach the client as `exception` events with
`"message":"Internal server error"`. The frontend needs the validation
messages. What fixes it?

### Code

```ts
@UsePipes(new ValidationPipe())
@SubscribeMessage('events')
handle(@MessageBody() dto: CreateEventDto) { return 'ok'; }
```

### Options

- A) `new ValidationPipe({ exceptionFactory: (errors) => new WsException(errors) })`
- B) Move the pipe to `app.useGlobalPipes()`, which then formats errors for sockets
- C) Add `@UseFilters(new BaseExceptionFilter())` to forward the HTTP body
- D) Return `{ event: 'exception', data: errors }` from inside the handler

### Answer

A

### Why

"Only a `WsException` reaches the client with its own message. Any other
exception, including the `BadRequestException` that the built-in validation
pipes throw by default, is reported to the client as 'Internal server
error'" (real run: exactly that for an invalid payload).

### Why not

- B) Global pipes apply to gateways but still throw `BadRequestException`.
- C) `BaseExceptionFilter` is the HTTP filter; it has no socket to write to.
- D) The pipe throws before the handler body runs.

## nestjs-L4-05-websocket-gateways-q06

```yaml
id: nestjs-L4-05-websocket-gateways-q06
skill: nestjs
level: L4
lesson: nestjs-L4-05-websocket-gateways
format: mcq
difficulty: 3
tags: [websockets, guards, error-shape]
source: https://docs.nestjs.com/websockets/guards
last-verified: 2026-09-26
status: verified
```

### Stem

A gateway handler has `@UseGuards(AuthGuard)`, and the guard returns `false`.
What does the client observe?

### Options

- A) The socket is disconnected by the server with the code 4403
- B) An ack of `403`, since guards map denials to HTTP status codes
- C) An `exception` event with the message `'Forbidden resource'`
- D) Nothing at all, since a guard denial on a socket is silently dropped

### Answer

C

### Why

"If a guard returns `false`, Nest throws a `WsException` with the message
`'Forbidden resource'`", which reaches the client as an `exception` event
(real run: `{"status":"error","message":"Forbidden resource",…}`).

### Why not

- A) The connection stays open; only the message is rejected.
- B) HTTP status codes are not used on the socket.
- D) The denial is reported through the exception event.

## nestjs-L4-05-websocket-gateways-q07

```yaml
id: nestjs-L4-05-websocket-gateways-q07
skill: nestjs
level: L4
lesson: nestjs-L4-05-websocket-gateways
format: what-breaks
difficulty: 4
trap: true
tags: [websockets, exception-filters, global-filters]
source: https://docs.nestjs.com/websockets/exception-filters
last-verified: 2026-09-26
status: verified
```

### Stem

Error reporting is wired with `app.useGlobalFilters(new SentryFilter())`.
A gateway handler throws. What happens?

### Scenario

```ts
app.useGlobalFilters(new SentryFilter()); // @Catch() for everything
@SubscribeMessage('pay') pay() { throw new Error('ledger down'); }
```

### Options

- A) `SentryFilter` runs, since global filters cover every transport layer
- B) `SentryFilter` runs, but only for errors that are `WsException` instances
- C) The socket connection closes, since unfiltered gateway errors are fatal
- D) `SentryFilter` never runs; the client gets the built-in `exception` event

### Answer

D

### Why

"Global exception filters (registered with `app.useGlobalFilters()` or the
`APP_FILTER` token) don't apply to gateways. Bind WebSocket exception
filters at the gateway or method level with `@UseFilters()`" (real run: the
global filter never fired; the client got the default `exception` payload).
Global guards and pipes, by contrast, do apply.

### Why not

- A) Global filters are the exception to the "global applies" rule.
- B) The filter is skipped regardless of the exception type.
- C) Errors are reported per message; the socket stays open.

## nestjs-L4-05-websocket-gateways-q08

```yaml
id: nestjs-L4-05-websocket-gateways-q08
skill: nestjs
level: L4
lesson: nestjs-L4-05-websocket-gateways
format: predict-output
difficulty: 3
tags: [websockets, observables, ws-response]
source: https://docs.nestjs.com/websockets/gateways
last-verified: 2026-09-26
status: verified
```

### Stem

The client logs each `stream` event it receives. What does it print?

### Code

```ts
// gateway
@SubscribeMessage('stream')
stream() { return from([1, 2, 3]).pipe(map((data) => ({ event: 'stream', data }))); }

// client
socket.on('stream', (d) => console.log(d));
socket.emit('stream');
```

### Answer

`1`, `2`, `3` on three lines

### Why

When a handler returns an Observable, "each emitted value is sent to the
client until the stream completes", so the handler "responds 3 times"; each
`{ event, data }` arrives as its own event.

### Verified-output

```text
1
2
3
```

docker node:22 (v22.23.3), @nestjs/platform-socket.io 12.1.0, socket.io-client 4.8.4

## nestjs-L4-05-websocket-gateways-q09

```yaml
id: nestjs-L4-05-websocket-gateways-q09
skill: nestjs
level: L4
lesson: nestjs-L4-05-websocket-gateways
format: mcq
difficulty: 4
trap: true
tags: [websockets, interceptors, connected-socket]
source: https://docs.nestjs.com/websockets/gateways
last-verified: 2026-09-26
status: verified
```

### Stem

An audit interceptor logs every outgoing gateway message. A handler calls
`client.emit('direct', 'via emit')` and returns `'returned'`. What does the
interceptor log?

### Options

- A) Only `'returned'`; messages emitted on the socket bypass interceptors
- B) Both messages, since interceptors wrap every write made on the socket
- C) Only `'via emit'`, since the return value is sent as a bare ack instead
- D) Neither, since interceptors do not apply to gateway message handlers

### Answer

A

### Why

"Messages you emit directly through the socket bypass interceptors, which
only see the handler's return value" (real run: the interceptor saw
`"returned"` only, while the client received both).

### Why not

- B) `client.emit()` goes straight to socket.io.
- C) The return value flows through the interceptor before the ack.
- D) Interceptors do run for gateway handlers.

## nestjs-L4-05-websocket-gateways-q10

```yaml
id: nestjs-L4-05-websocket-gateways-q10
skill: nestjs
level: L4
lesson: nestjs-L4-05-websocket-gateways
format: fill-blank
difficulty: 3
tags: [websockets, acknowledgements, decorators]
source: https://docs.nestjs.com/websockets/gateways
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the decorator that injects the acknowledgement callback, so the handler
decides when and what to acknowledge.

### Code

```ts
@SubscribeMessage('events')
handle(@MessageBody() data: string, @____() ack: (r: object) => void) {
  ack({ status: 'received', data });
}
```

### Answer

`Ack`

### Why

With `@Ack()`, "Nest doesn't send an acknowledgment based on the return
value, so you must call `ack()` yourself" (real run: the client got
`{"status":"received",…}` although the handler also returned a value).

## nestjs-L4-05-websocket-gateways-q11

```yaml
id: nestjs-L4-05-websocket-gateways-q11
skill: nestjs
level: L4
lesson: nestjs-L4-05-websocket-gateways
format: what-breaks
difficulty: 3
tags: [websockets, gateways, providers]
source: https://docs.nestjs.com/websockets/gateways
last-verified: 2026-09-26
status: verified
```

### Stem

`ChatGateway` is decorated and imported in `ChatModule`, but left out of
`providers`. It is the app's only gateway. What do clients see?

### Scenario

```ts
@Module({ controllers: [ChatController], providers: [ChatService] })
export class ChatModule {}
```

### Options

- A) Clients connect, and their messages are answered by a default echo
- B) Clients connect, but each message gets an `exception` event back
- C) Clients cannot connect: no gateway exists, so no socket server starts
- D) Boot fails, since Nest detects the decorated gateway class unregistered

### Answer

C

### Why

"Gateways are not instantiated until they are referenced in the providers
array of an existing module"; with no gateway, nothing attaches a socket.io
server (real run: `connect_error websocket error`).

### Why not

- A) There is no default handler.
- B) No server exists to accept the connection.
- D) An unregistered class is simply ignored.

## nestjs-L4-05-websocket-gateways-q12

```yaml
id: nestjs-L4-05-websocket-gateways-q12
skill: nestjs
level: L4
lesson: nestjs-L4-05-websocket-gateways
format: mcq
difficulty: 4
tags: [websockets, scaling, redis-adapter]
source: https://docs.nestjs.com/websockets/adapter
last-verified: 2026-09-26
status: verified
```

### Stem

Chat runs on 3 instances behind a round-robin load balancer, with a
`RedisIoAdapter` for broadcasts. Clients using socket.io's default transports
keep dropping during the handshake. What is missing?

### Options

- A) A larger Redis instance, since the adapter drops messages under heavy load
- B) Sticky sessions, or clients restricted to `transports: ['websocket']`
- C) A separate `@WebSocketGateway(port)` on each instance's own port
- D) `enableShutdownHooks()`, so sockets are rebalanced across instances

### Answer

B

### Why

"To use socket.io with multiple load-balanced instances, you must either
disable polling by setting `transports: ['websocket']` in your clients'
socket.io configuration, or enable cookie-based routing (sticky sessions) in
your load balancer. Redis alone is not enough." HTTP long-polling requests of
one session otherwise land on different instances.

### Why not

- A) The failure is routing of the handshake, not Redis capacity.
- C) Separate ports do not keep a polling session on one instance.
- D) Shutdown hooks do not route or rebalance connections.
