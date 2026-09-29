-- +goose Up
-- Beta sign-ups from the static site (007 contracts/api.md). Keyed by the
-- lower-cased email; no learner_id, install_id, address or user agent.
CREATE TABLE beta_signup (
    email      text PRIMARY KEY CHECK (email <> '' AND email = lower(email)),
    source     text CHECK (source ~ '^[a-z0-9-]{1,32}$'),
    created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE beta_signup ENABLE ROW LEVEL SECURITY;

-- +goose Down
DROP TABLE beta_signup;
