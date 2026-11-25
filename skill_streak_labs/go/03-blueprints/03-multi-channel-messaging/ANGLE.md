# Multi-Channel Messaging Platform: Go angle

Shared notes: [README.md](README.md)

## How to test the design here

- Go prototype: `fanout` + `sender` with an in-memory queue and a fake provider (configurable 429 rate, latency, invalid tokens).
  - `TestNoDuplicateDeliveryOnRedelivery`: redeliver every job twice; the fake provider receives each (user, channel) once.
  - `TestCancelStopsUnsentJobs`: cancel after 30% fan-out; the provider sees no sends after the cancel point (allow in-flight).
  - `TestTransactionalNotStarvedByBulk`: enqueue 1 M bulk + 100 OTP; OTP p99 latency stays under target.
  - `TestProviderRateRespected`: provider limit 100/s; measured send rate ≤ 100/s with `-race`.
  - `TestInvalidTokenPruned`: provider returns unregistered; the device is marked invalid and never retried.
  - `TestFrequencyCapAtomic`: 20 concurrent marketing pushes to one user; exactly 5 are sent.
