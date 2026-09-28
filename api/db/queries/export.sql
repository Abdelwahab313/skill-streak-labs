-- name: ExportReviews :many
SELECT id, card_id, track, local_day, answered_at, verdict, overruled, overruled_at,
       self_graded, ms_taken, bundle_version
FROM review
WHERE learner_id = $1 AND NOT duplicate
ORDER BY answered_at, id;

-- name: ExportSessions :many
SELECT id, local_day, card_ids, created_at, done_at, time_zone
FROM daily_session
WHERE learner_id = $1
ORDER BY local_day, created_at, id;

-- name: ExportTrackEvents :many
SELECT id, kind, track, old_goal, new_goal, at, local_day
FROM track_event
WHERE learner_id = $1
ORDER BY at, id;

-- name: ExportActiveTracks :many
SELECT track, goal, position
FROM active_track
WHERE learner_id = $1
ORDER BY position;

-- name: LearnerTimeZone :one
SELECT time_zone FROM learner WHERE id = $1;
