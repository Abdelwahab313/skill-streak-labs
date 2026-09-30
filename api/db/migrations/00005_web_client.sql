-- +goose Up
-- Per-track bundles for the web client (specs/1-mvp/012-web-client/data-model.md "Server").
-- Written only by `bank.py publish` and `bank.py bundle --draft`, whole-table rewrite in one
-- transaction; read by GET /v1/content/*. content_reader SELECT and content_writer
-- INSERT/UPDATE come from 00002's default privileges; the rewrite needs DELETE too.
CREATE TABLE content.bundle (
    track        text PRIMARY KEY REFERENCES content.track (slug),
    bank_version text NOT NULL,
    body         text NOT NULL,
    sha256       text NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
    bytes        integer NOT NULL,
    card_count   integer NOT NULL,
    built_at     timestamptz NOT NULL DEFAULT now()
);
GRANT DELETE ON content.bundle TO content_writer;

ALTER TABLE install ADD COLUMN platform text CHECK (platform IN ('ios', 'android', 'web'));
ALTER TABLE learner DROP CONSTRAINT learner_platform_check;
ALTER TABLE learner ADD CONSTRAINT learner_platform_check CHECK (platform IN ('ios', 'android', 'web'));

-- +goose Down
ALTER TABLE learner DROP CONSTRAINT learner_platform_check;
ALTER TABLE learner ADD CONSTRAINT learner_platform_check CHECK (platform IN ('ios', 'android'));
ALTER TABLE install DROP COLUMN platform;
DROP TABLE content.bundle;
