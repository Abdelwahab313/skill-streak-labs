# Report build info on the health route: Node.js angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Files changed

- `pr/healthz.ts`: build info resolution and the `/healthz` handler.
- `pr/server.ts`: internal HTTP server with routing, method handling and timeouts.
- `pr/healthz.test.ts`: author tests.

## Run

Run `node --test "01-review-room/10-*/**/*.test.ts"` from `skill_streak_labs/node/`.

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

> Adding `/healthz` so the ALB and our uptime checks have a stable target. It returns status, build version, commit SHA and uptime in seconds. The version and SHA are baked into the image as `APP_VERSION`/`GIT_SHA` from Docker build args, with `dev`/`unknown` fallbacks for local runs. Uptime comes from `performance.now()`, so wall-clock jumps don't affect it. The readiness probe (with dependency checks) goes on `/readyz` in a separate PR so this one stays small. It is served only on the internal listener (:9090), which the ALB health checker and Prometheus already reach; public routes are untouched. Tagging you for the API design and header choices. Tests cover the body, headers, HEAD and method handling.
- **orders-api** (Node.js 22, TypeScript), 8 instances on ECS behind an ALB. The ALB target group health check will be `GET :9090/healthz` every 10 s; the ALB judges on the status code.
- **CI** builds with `docker build --build-arg APP_VERSION=$TAG --build-arg GIT_SHA=$CI_COMMIT_SHA`.
