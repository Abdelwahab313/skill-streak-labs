-- name: EnsureInstall :exec
-- Never changes a link; the FK for install-only records must hold for an unseen install.
-- The platform is set at first sight only.
INSERT INTO install (id, platform) VALUES (@id, @platform)
ON CONFLICT (id) DO UPDATE SET platform = excluded.platform
WHERE install.platform IS NULL AND excluded.platform IS NOT NULL;

-- name: InsertInstallDay :batchexec
-- The first write wins; a re-send, changed or not, is a no-op (FR-001).
INSERT INTO install_day_done (install_id, local_day, done_at, time_zone)
VALUES (@install_id, @local_day, @done_at, @time_zone)
ON CONFLICT (install_id, local_day) DO NOTHING;

-- name: InsertPayerSignal :batchexec
INSERT INTO payer_signal (id, install_id, kind, door, email, domain, at)
VALUES (@id, @install_id, @kind, @door, @email, @domain, @at)
ON CONFLICT (id) DO NOTHING;

-- name: EraseLearnerInstalls :many
-- Must run before DELETE FROM learner, whose ON DELETE SET NULL clears the link.
UPDATE install SET erased_at = now()
WHERE learner_id = $1 AND erased_at IS NULL
RETURNING id;

-- name: DeleteInstallDays :exec
DELETE FROM install_day_done WHERE install_id = ANY(@ids::uuid[]);

-- name: DeletePayerSignals :exec
DELETE FROM payer_signal WHERE install_id = ANY(@ids::uuid[]);

-- name: PendingPosthogDeletions :many
SELECT id FROM install
WHERE erased_at IS NOT NULL AND posthog_deleted_at IS NULL
ORDER BY erased_at, id
LIMIT 1000;

-- name: MarkPosthogDeleted :exec
UPDATE install SET posthog_deleted_at = now()
WHERE id = ANY(@ids::uuid[]) AND posthog_deleted_at IS NULL;
