# Report build info on the health route

_Review Room · ops · 8 min · 0 issues_

## The PR
**ops: /healthz with build metadata on the internal listener**

> Adding `/healthz` so the ALB and our uptime checks have a stable target. It returns status, build version, commit SHA and uptime in seconds. The version and SHA are injected at build time by CI, with a fallback for local builds (the mechanism is in `ANGLE.md`). The readiness probe (with dependency checks) goes on `/readyz` in a separate PR so this one stays small. It is served only on the internal listener (:9090), which the ALB health checker and Prometheus already reach; public routes are untouched. Tagging you for the API design and header choices. Tests cover the body, headers, HEAD and method handling.

## System context
- **orders-api**, 8 instances on ECS behind an ALB. The ALB target group health check will be `GET :9090/healthz` every 10 s; the ALB judges on the status code.
- **Port 9090**: the security group allows it only from the ALB and the monitoring subnet. Port 8080 is the public API.
- **Uptime monitor**: an external synthetic check reaches the service through an internal VPN endpoint and alerts if the SHA does not match the latest deploy for over 15 minutes.
- **CI** injects the version tag and commit SHA at build time (exact mechanism in `ANGLE.md`).
- **Deploys**: blue/green, several times a day.

## Files changed
See `ANGLE.md` next to this file for the files in the PR and how to run its tests.

## Your task
Timebox: 8 minutes. Review as the senior reviewer. For each comment, give severity, a concrete failure scenario, and the test that would prove it. If you find nothing that meets that bar, say so: approve, and list exactly what you verified to reach that decision.

## Rules of the round
- Do not invent requirements that are not in the PR description or System context.
- Optional nits are fine if clearly labelled non-blocking.
- Run the author's tests (command in `ANGLE.md`). They pass; your job is to find what they don't cover.
