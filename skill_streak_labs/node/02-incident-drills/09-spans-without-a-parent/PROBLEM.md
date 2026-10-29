# Spans Without a Parent

_Incident Drill · observability · 22 min_

## Incident report

- **Ticket:** OBS-219, opened by the on-call engineer after a slow-email incident.
- **Impact:** during an email-provider outage, on-call could not tell which orders were affected. The order trace looked healthy; the failing email spans sat in separate one-span traces with no link back to the order.
- **Frequency:** every order. 100% of `email.send` and `audit.write` spans are trace roots.

## Evidence

Trace search for order `ord_58821`:

```
trace t-9a01  (12.4 ms)
└─ orders.create                 s-0001   12.4 ms
   └─ db.insert_order            s-0002    3.1 ms
```

Same minute, separate traces:

```
trace t-9a05  (1,840 ms)   email.send    s-0005   parent: <none>   status: error (provider timeout)
trace t-9a07  (6.2 ms)     audit.write   s-0007   parent: <none>   status: ok
```

Structured logs (pino with a mixin that adds the active trace id):

```
12:00:01.004 INFO orders.create  order=ord_58821 trace_id=t-9a01
12:00:01.015 INFO audit.write    order=ord_58821 trace_id=t-9a07
12:00:02.849 INFO email.send     order=ord_58821 trace_id=t-9a05 err="provider timeout"
```

Spans created inside the request (`db.insert_order`) are parented correctly. The tracer and exporter configuration is the same for every span. Before the `Dispatcher` was introduced last sprint (the code used to `await` the email inline), email spans were children of `orders.create`.

## System context

- `createOrder` saves the order, then hands the confirmation email and the audit write to a `Dispatcher`, so the HTTP response does not wait for them.
- The `Dispatcher` is created once at boot; it gives each task its own timeout so a stuck provider cannot pile up work.
- The tracer keeps the active span in `AsyncLocalStorage`; `startActiveSpan` makes a child of the active span, or a new root if there is none (the same rule as OpenTelemetry's context manager).
- Code: [`app/tracing.ts`](app/tracing.ts), [`app/orders.ts`](app/orders.ts). Existing tests: [`app/app.test.ts`](app/app.test.ts) (all green).

## Your task (22 min)

1. Find the hop where the trace context is lost, and explain why `db.insert_order` is unaffected.
2. Write a failing test first.
3. Fix it so background spans join the request's trace, without making the request wait for them.
4. Say when you would use a span link instead of a parent for this kind of work.

## How to run

From `skill_streak_labs/node/`:

```
node --test "02-incident-drills/09-*/**/*.test.ts"
npm run typecheck
```
