-- name: ServerDoneRows :many
-- The first source (data-model.md "Report model"): install-only records keyed by the
-- install's link (or the install itself), plus done daily sessions keyed by learner.
-- Erased installs are included; the report drops them.
SELECT d.install_id, COALESCE(i.learner_id, i.id) AS key, d.local_day, d.done_at, d.time_zone, d.received_at
FROM install_day_done d JOIN install i ON i.id = d.install_id
UNION ALL
SELECT s.install_id, s.learner_id AS key, s.local_day, s.done_at, s.time_zone, s.received_at
FROM daily_session s
WHERE s.done_at IS NOT NULL
ORDER BY 3, 1;

-- name: InstallLinks :many
SELECT id, learner_id, erased_at, platform FROM install ORDER BY id;

-- name: PayerSignalRows :many
SELECT p.id, COALESCE(i.learner_id, i.id) AS key, p.kind, p.door, p.email, p.domain, p.at
FROM payer_signal p JOIN install i ON i.id = p.install_id
WHERE i.erased_at IS NULL
ORDER BY p.at, p.id;

-- name: AddExclusion :exec
INSERT INTO cohort_exclusion (kind, value, note) VALUES (@kind, @value, @note)
ON CONFLICT (kind, value) DO UPDATE SET note = excluded.note;

-- name: RemoveExclusion :execrows
DELETE FROM cohort_exclusion WHERE kind = @kind AND value = @value;

-- name: ListExclusions :many
SELECT kind, value, added_at, note FROM cohort_exclusion ORDER BY added_at, kind, value;
