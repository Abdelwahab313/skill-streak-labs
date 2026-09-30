-- name: UpsertPushToken :exec
-- One token per install; a new token re-enables a token disabled by DeviceNotRegistered.
INSERT INTO push_token (install_id, token, platform, time_zone)
VALUES (@install_id, @token, @platform, @time_zone)
ON CONFLICT (install_id) DO UPDATE SET
    token        = excluded.token,
    platform     = excluded.platform,
    time_zone    = excluded.time_zone,
    disabled_at  = NULL,
    last_seen_at = now(),
    updated_at   = CASE WHEN push_token.token <> excluded.token THEN now() ELSE push_token.updated_at END;

-- name: InsertEmptyDay :batchexec
INSERT INTO install_day_empty (install_id, local_day) VALUES (@install_id, @local_day)
ON CONFLICT (install_id, local_day) DO NOTHING;

-- name: InstallToken :one
SELECT time_zone FROM push_token WHERE install_id = $1;

-- name: CancelTargets :many
-- FR-009: the learner's other live installs with an enabled token that have not finished @local_day.
SELECT t.install_id, t.token, t.time_zone
FROM push_token t JOIN install i ON i.id = t.install_id
WHERE i.learner_id = @learner_id
  AND i.id <> @install_id
  AND i.erased_at IS NULL
  AND t.disabled_at IS NULL
  AND NOT EXISTS (SELECT 1 FROM install_day_done d WHERE d.install_id = i.id AND d.local_day = @local_day)
  AND NOT EXISTS (SELECT 1 FROM daily_session s WHERE s.install_id = i.id AND s.local_day = @local_day AND s.done_at IS NOT NULL)
ORDER BY t.install_id;

-- name: InsertPushSend :one
INSERT INTO push_send (id, install_id, local_day) VALUES (@id, @install_id, @local_day)
ON CONFLICT (install_id, local_day) DO NOTHING
RETURNING id;

-- name: PendingPushSends :many
SELECT ps.id, ps.install_id, ps.local_day, ps.attempts, t.token, t.time_zone
FROM push_send ps
JOIN push_token t ON t.install_id = ps.install_id
JOIN install i ON i.id = ps.install_id
WHERE i.learner_id = @learner_id AND ps.status = 'pending' AND t.disabled_at IS NULL
ORDER BY ps.created_at, ps.id;

-- name: UpdatePushSend :exec
UPDATE push_send SET attempts = @attempts, status = @status, ticket = @ticket, updated_at = now() WHERE id = @id;

-- name: ObsoletePushSends :exec
-- The target install synced itself, so its own next assert has already cancelled the reminder.
UPDATE push_send SET status = 'obsolete', updated_at = now() WHERE install_id = $1 AND status = 'pending';

-- name: DisablePushToken :exec
UPDATE push_token SET disabled_at = now() WHERE token = $1 AND disabled_at IS NULL;

-- name: DeletePushTokens :exec
DELETE FROM push_token WHERE install_id = ANY(@ids::uuid[]);

-- name: DeletePushSends :exec
DELETE FROM push_send WHERE install_id = ANY(@ids::uuid[]);

-- name: DeleteEmptyDays :exec
DELETE FROM install_day_empty WHERE install_id = ANY(@ids::uuid[]);
