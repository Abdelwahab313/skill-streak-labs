-- name: InsertBetaSignup :execrows
-- A repeat of the same email is a no-op (007 FR-011); 0 rows means duplicate.
INSERT INTO beta_signup (email, source) VALUES (@email, @source)
ON CONFLICT (email) DO NOTHING;

-- name: DeleteBetaSignup :exec
-- Founder-run removal on request (007 FR-012).
DELETE FROM beta_signup WHERE email = lower(@email);
