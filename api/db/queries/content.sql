-- name: BundleManifest :many
SELECT b.track, b.bank_version, b.sha256, b.bytes, b.card_count
FROM content.bundle b JOIN content.track t ON t.slug = b.track
WHERE NOT t.held
ORDER BY b.track;

-- name: TrackBundle :one
SELECT b.bank_version, b.body, b.sha256, b.bytes
FROM content.bundle b JOIN content.track t ON t.slug = b.track
WHERE b.track = $1 AND NOT t.held;

-- name: BundleVersions :many
SELECT DISTINCT bank_version FROM content.bundle ORDER BY bank_version;
