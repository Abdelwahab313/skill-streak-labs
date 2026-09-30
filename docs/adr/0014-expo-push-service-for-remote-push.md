---
status: accepted
---

# Expo Push Service sends the one remote push

The daily reminder is a local notification scheduled on the device (004
spec.md Decisions 4–5). The server sends a remote push in one case only: a day
done on another install of the same learner silently cancels that day's
reminder on this install. Decided by the owner on 2026-09-30, from the options
in [`specs/1-mvp/004-streak-push/plan.md`](../../specs/1-mvp/004-streak-push/plan.md)
"Decisions needing an ADR" 1 and its research.md.

## Rule

- The Go API sends remote pushes through Expo Push Service
  (`exp.host/--/api/v2/push/send`), one HTTP call for both platforms.
- Clients register Expo push tokens; the API stores them per install and drops a
  token on a `DeviceNotRegistered` receipt.
- The FCM V1 credentials and the APNs key are uploaded to Expo with
  `eas credentials` (009 needs them for the beta build anyway).
- The sender sits behind the `pushSender` interface, so a later switch to direct
  FCM is one file.
- If the push fails or never arrives, the install's next sync cancels the
  reminder (004 FR-009). The reminder never depends on the push.

## Why

It is free, needs one HTTP call from Go, keeps tokens stable across APNs key
rotation, and handles receipts for us. The app is already Expo and 009 creates
the EAS project it needs. At MVP scale the 600/s cap is irrelevant.

## Considered options

- Direct FCM v1 from Go, with iOS through FCM's APNs bridge. Rejected for now:
  another Google project and service account in the API, plus token
  re-registration, to avoid a dependency that costs nothing at this scale.
- Direct FCM plus direct APNs. Rejected: two senders and two credential kinds.
- No remote push. Rejected: a learner on two devices could get a reminder for
  a day already done until the next sync.

## Consequences

The silent cancel depends on Expo's service and account. Revisit if Expo's
terms, limits or reliability change, or if stage 2 needs server-sent
marketing or copy changes, which would need a scheduler process that this
design leaves out.
