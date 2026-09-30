-- name: LearnerDayRecords :many
-- 004 data-model.md "The streak function": the learner's done days (the 005 ServerDoneRows
-- sources, through every linked install) and nothing-due days, one row per local day;
-- done wins over empty.
SELECT local_day, bool_or(done)::boolean AS done FROM (
    SELECT d.local_day, true AS done
    FROM install_day_done d JOIN install i ON i.id = d.install_id
    WHERE i.learner_id = @learner_id
    UNION ALL
    SELECT s.local_day, s.done_at IS NOT NULL
    FROM daily_session s
    WHERE s.learner_id = @learner_id AND (s.done_at IS NOT NULL OR cardinality(s.card_ids) = 0)
    UNION ALL
    SELECT e.local_day, false
    FROM install_day_empty e JOIN install i ON i.id = e.install_id
    WHERE i.learner_id = @learner_id
) r
GROUP BY local_day
ORDER BY local_day;

-- name: SetReminder :exec
UPDATE learner SET reminder_on = @reminder_on, reminder_minute = @reminder_minute WHERE id = @id;

-- name: GetReminder :one
SELECT reminder_on, reminder_minute, time_zone FROM learner WHERE id = $1;
