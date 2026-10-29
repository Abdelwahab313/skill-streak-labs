-- +goose Up
-- 014 FR-057 (contracts/problem-api.md): a learner's report of a problem with a card.
-- card_id is not a foreign key, so a report outlives a retired card; account deletion
-- keeps the report and clears the learner.
CREATE TABLE problem_report (
    id             bigserial PRIMARY KEY,
    card_id        text NOT NULL,
    bundle_version text,
    note           text NOT NULL DEFAULT '' CHECK (char_length(note) <= 1000),
    install_id     uuid NOT NULL,
    learner_id     uuid REFERENCES learner (id) ON DELETE SET NULL,
    created_at     timestamptz NOT NULL DEFAULT now(),
    emailed_at     timestamptz
);

ALTER TABLE problem_report ENABLE ROW LEVEL SECURITY;

-- +goose Down
DROP TABLE problem_report;
