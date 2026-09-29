-- +goose Up
ALTER TABLE install ADD COLUMN erased_at timestamptz;
ALTER TABLE install ADD COLUMN posthog_deleted_at timestamptz;

CREATE TABLE install_day_done (
    install_id  uuid NOT NULL REFERENCES install (id),
    local_day   date NOT NULL,
    done_at     timestamptz NOT NULL,
    time_zone   text CHECK (time_zone <> ''),       -- NULL for sessions saved before 003
    received_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (install_id, local_day)
);

CREATE TABLE payer_signal (
    id          uuid PRIMARY KEY,
    install_id  uuid NOT NULL REFERENCES install (id),
    kind        text NOT NULL CHECK (kind IN ('fake_door_tap', 'fake_door_invite', 'work_domain')),
    door        text CHECK (door IN ('pro', 'team')),
    email       text,
    domain      text,
    at          timestamptz NOT NULL,
    received_at timestamptz NOT NULL DEFAULT now(),
    CHECK (
        (kind = 'fake_door_tap'    AND door IS NOT NULL AND email IS NULL     AND domain IS NULL) OR
        (kind = 'fake_door_invite' AND door IS NOT NULL AND email IS NOT NULL AND domain IS NULL) OR
        (kind = 'work_domain'      AND door IS NULL     AND email IS NULL     AND domain IS NOT NULL)
    )
);
CREATE INDEX payer_signal_install ON payer_signal (install_id);

CREATE TABLE cohort_exclusion (
    kind     text NOT NULL CHECK (kind IN ('email', 'install')),
    value    text NOT NULL CHECK (value <> '' AND value = lower(value)),
    added_at timestamptz NOT NULL DEFAULT now(),
    note     text,
    PRIMARY KEY (kind, value)
);

ALTER TABLE install_day_done ENABLE ROW LEVEL SECURITY;
ALTER TABLE payer_signal ENABLE ROW LEVEL SECURITY;
ALTER TABLE cohort_exclusion ENABLE ROW LEVEL SECURITY;

-- +goose Down
DROP TABLE cohort_exclusion;
DROP TABLE payer_signal;
DROP TABLE install_day_done;
ALTER TABLE install DROP COLUMN posthog_deleted_at;
ALTER TABLE install DROP COLUMN erased_at;
