-- name: ProblemCard :one
-- A verified card's track, title (the question's, else its lesson's) and stem blocks.
SELECT q.id, l.track, COALESCE(q.title, l.title)::text AS title, (q.doc -> 'stem')::jsonb AS stem
FROM content.question q JOIN content.lesson l ON l.id = q.lesson_id
WHERE q.id = @id AND q.status = 'verified';

-- name: InsertProblemReport :one
-- learner_id is kept only when that learner row exists; otherwise the report is anonymous.
INSERT INTO problem_report (card_id, bundle_version, note, install_id, learner_id)
VALUES (@card_id, @bundle_version, @note, @install_id,
        (SELECT id FROM learner WHERE id = sqlc.narg(learner_id)::uuid))
RETURNING id, created_at;

-- name: MarkProblemEmailed :exec
UPDATE problem_report SET emailed_at = now() WHERE id = @id;
