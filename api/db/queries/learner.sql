-- name: CreateLearner :exec
INSERT INTO learner (id) VALUES ($1)
ON CONFLICT (id) DO NOTHING;

-- name: LearnerExists :one
SELECT EXISTS (SELECT 1 FROM learner WHERE id = $1);

-- name: LinkInstall :exec
-- The link always moves to the learner who signed in last on this install; the platform is
-- set at first sight only (012 data-model.md "platform columns").
INSERT INTO install (id, learner_id, linked_at, platform) VALUES (@install_id, @learner_id, now(), @platform)
ON CONFLICT (id) DO UPDATE
SET learner_id = excluded.learner_id,
    linked_at = CASE WHEN install.learner_id IS DISTINCT FROM excluded.learner_id THEN now() ELSE install.linked_at END,
    platform = COALESCE(install.platform, excluded.platform)
WHERE install.learner_id IS DISTINCT FROM excluded.learner_id
   OR (install.platform IS NULL AND excluded.platform IS NOT NULL);

-- name: LinkInstallIfUnlinked :exec
INSERT INTO install (id, learner_id, linked_at, platform) VALUES (@install_id, @learner_id, now(), @platform)
ON CONFLICT (id) DO UPDATE
SET learner_id = COALESCE(install.learner_id, excluded.learner_id),
    linked_at = CASE WHEN install.learner_id IS NULL THEN now() ELSE install.linked_at END,
    platform = COALESCE(install.platform, excluded.platform)
WHERE install.learner_id IS NULL
   OR (install.platform IS NULL AND excluded.platform IS NOT NULL);

-- name: DaysDone :one
SELECT count(DISTINCT local_day)::int FROM daily_session
WHERE learner_id = $1 AND done_at IS NOT NULL;

-- name: LearnerLastDay :one
-- The learner day of the latest review; NULL when there is none (014 FR-051).
SELECT max(local_day)::date FROM review WHERE learner_id = $1;

-- name: ActiveTrackNames :many
SELECT track FROM active_track WHERE learner_id = $1 ORDER BY position;

-- name: UpdateLearnerSync :exec
UPDATE learner SET app_version = @app_version, platform = @platform, last_sync_at = now()
WHERE id = @id;

-- name: DeleteLearner :exec
DELETE FROM learner WHERE id = $1;

-- name: DeleteReviews :exec
DELETE FROM review WHERE learner_id = $1;

-- name: DeleteSessions :exec
DELETE FROM daily_session WHERE learner_id = $1;

-- name: DeleteTrackEvents :exec
DELETE FROM track_event WHERE learner_id = $1;

-- name: DeleteActiveTracks :exec
DELETE FROM active_track WHERE learner_id = $1;

-- name: DeleteTimezoneChanges :exec
DELETE FROM timezone_change WHERE learner_id = $1;
