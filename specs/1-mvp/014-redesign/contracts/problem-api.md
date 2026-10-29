# Contract: problem reports and `last_day` (014)

Additions to the API in `specs/1-mvp/003-api-sync/contracts/api.md`. Both
are additive; no existing route or field changes meaning.

## `POST /v1/report`

A learner reports a problem with a card. No sign-in is needed, and there is
no version check (like `POST /v1/install/sync`). It sits under the `/v1/`
CORS wrapper, so the web origin may call it.

**Request**: `Content-Type: application/json`, body at most 4,096 bytes.

```json
{
  "card_id": "go-L2-03-slices-q04",
  "bundle_version": "2026-10-28T12:00:00Z-cs41",
  "note": "Option C is also right since Go 1.22",
  "install_id": "3b0b8a8e-6f9e-4d0e-9a59-6a2a1f6c1d2e"
}
```

| Field | Rule |
| --- | --- |
| `card_id` | required; matches the `content.question.id` pattern (`00002_content.sql:71`) |
| `bundle_version` | optional; at most 64 characters |
| `note` | optional; at most 1,000 characters after trimming; default `""` |
| `install_id` | required; a UUID |

`Authorization: Bearer <supabase jwt>` is optional. When it is valid, the
row records the learner. When it is missing, invalid or expired, the report
is stored as anonymous and the request still succeeds.

**Responses**

| Status | Body | When |
| --- | --- | --- |
| 202 | `{}` | stored (the email may still fail; see below) |
| 400 | `{"error":"invalid"}` | malformed JSON or a field rule broken |
| 413 | `{"error":"too_large"}` | body over 4,096 bytes |
| 415 | `{"error":"unsupported_media_type"}` | not `application/json` |
| 422 | `{"error":"unknown_card"}` | no `verified` question with that id |
| 429 | `{"error":"rate_limited"}` | the 11th report from one client key within one hour (`clientKey`, Fly-Client-IP first) |

**Side effects**, in order:

1. Insert one `problem_report` row.
2. Send one email to `REPORT_TO` from `MAIL_FROM` through the configured
   sender, with a 5 s timeout:
   - Subject: `SkillStreak report: <card_id>`.
   - Body (plain text): the card id, track, title, stem as plain text, the
     note (or "(no note)"), and the time in UTC.
   - It never contains the install id, the learner id or any email address
     of the learner.
3. On success, set `emailed_at = now()`. On failure, log
   `problem report <id>: mail: <error>` and leave `emailed_at` null.

## Table `problem_report` (migration `00007_problem_report.sql`)

| Column | Type | Note |
| --- | --- | --- |
| `id` | `bigserial` PK | |
| `card_id` | `text NOT NULL` | not a foreign key: a card may be retired later |
| `bundle_version` | `text` | |
| `note` | `text NOT NULL DEFAULT ''` | `CHECK (char_length(note) <= 1000)` |
| `install_id` | `uuid NOT NULL` | |
| `learner_id` | `uuid` | `REFERENCES learner (id) ON DELETE SET NULL` |
| `created_at` | `timestamptz NOT NULL DEFAULT now()` | |
| `emailed_at` | `timestamptz` | null until the email was accepted |

## Config

| Variable | Meaning |
| --- | --- |
| `SMTP_HOST`, `SMTP_PORT` (default `587`) | the owner's SMTP provider; unset `SMTP_HOST` = the logging sender (no email) |
| `SMTP_USER`, `SMTP_PASSWORD` | PLAIN auth over STARTTLS |
| `MAIL_FROM` | sender address on a domain the provider has verified |
| `REPORT_TO` | the owner's inbox |

## `PUT /v1/me`: `summary.last_day`

`summary` gains `last_day`: the `YYYY-MM-DD` learner day of the learner's
latest review, or `null` when they have none. Clients that do not read it
are unaffected. Keep which shows it as "last used" (014 FR-051).
