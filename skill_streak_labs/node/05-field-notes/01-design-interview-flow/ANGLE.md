# Running the 45-Minute Design Interview: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Hands-on lab

1. Pick `03-blueprints/01-short-links-service`. Set a 45-minute timer. Record audio on your phone.
2. Use one sheet with six boxes labelled with the phases. Fill them in order.
3. Stop at each boundary: minute 5, 10, 15, 25, 40. Note how far off you were.
4. Afterwards, listen back and count:
   - how many design decisions cited a number from your estimate (target: 2 or more);
   - silences longer than 10 seconds (target: 0, narrate instead);
   - whether you named at least 3 failure modes in the deep dive.
5. Expected result on the first try: you overrun the high-level design by about 5 minutes. Re-run with `02-gateway-throttling` and compare.

## Node.js angle

- When you sketch the service, say where the event loop forces a choice: CPU-heavy steps (image resize, PDF rendering, large JSON transforms, bcrypt) go to `worker_threads` or a separate worker service, never the request path.
- Size capacity per process, not per box: one Node process uses one core for JavaScript, so a 16-core host is 16 processes (`node:cluster`, PM2, or one container per core).
- In the deep dive, name concrete limits: `pg.Pool` `max` (default 10 — verified, node-postgres docs, 2026-10-27) × processes × pods must stay below Postgres `max_connections`.
- Pick event-loop delay (`perf_hooks.monitorEventLoopDelay`) as the saturation signal in the observability part; CPU% hides a single blocked loop.
