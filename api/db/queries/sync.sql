-- name: LockLearner :exec
SELECT pg_advisory_xact_lock(hashtextextended(@learner_id::text, 0));

-- name: UpsertReview :batchexec
-- A re-send is a no-op except fail -> overruled pass on the same learner's row.
INSERT INTO review (
    id, learner_id, install_id, card_id, track, local_day, answered_at,
    verdict, overruled, overruled_at, self_graded, ms_taken, bundle_version
) VALUES (
    @id, @learner_id, @install_id, @card_id, @track, @local_day, @answered_at,
    @verdict, @overruled, @overruled_at, @self_graded, @ms_taken, @bundle_version
)
ON CONFLICT (id) DO UPDATE
SET verdict = 'pass', overruled = true, overruled_at = excluded.overruled_at
WHERE review.learner_id = excluded.learner_id
  AND review.verdict = 'fail'
  AND excluded.verdict = 'pass'
  AND excluded.overruled;

-- name: RecomputeDuplicates :exec
UPDATE review r SET duplicate = ranked.rn > 1
FROM (
    SELECT rv.id, row_number() OVER (PARTITION BY rv.card_id, rv.local_day ORDER BY rv.answered_at, rv.id) AS rn
    FROM review rv WHERE rv.learner_id = @learner_id
) ranked
WHERE r.id = ranked.id AND r.duplicate IS DISTINCT FROM (ranked.rn > 1);

-- name: UpsertSession :batchexec
INSERT INTO daily_session (id, learner_id, install_id, local_day, card_ids, created_at, done_at, time_zone)
VALUES (@id, @learner_id, @install_id, @local_day, @card_ids, @created_at, @done_at, @time_zone)
ON CONFLICT (id) DO UPDATE
SET done_at = COALESCE(daily_session.done_at, excluded.done_at)
WHERE daily_session.learner_id = excluded.learner_id;

-- name: InsertTrackEvent :batchexec
INSERT INTO track_event (id, learner_id, install_id, kind, track, old_goal, new_goal, at, local_day)
VALUES (@id, @learner_id, @install_id, @kind, @track, @old_goal, @new_goal, @at, @local_day)
ON CONFLICT (id) DO NOTHING;

-- name: InsertActiveTrack :batchexec
INSERT INTO active_track (learner_id, track, goal, position)
VALUES (@learner_id, @track, @goal, @position);

-- name: InsertTimezoneChange :exec
INSERT INTO timezone_change (learner_id, time_zone, effective_from)
VALUES (@learner_id, @time_zone, @effective_from)
ON CONFLICT DO NOTHING;

-- name: SetLearnerTimeZone :exec
UPDATE learner SET time_zone = (
    SELECT tc.time_zone FROM timezone_change tc
    WHERE tc.learner_id = @learner_id
    ORDER BY tc.effective_from DESC LIMIT 1
)
WHERE id = @learner_id;
