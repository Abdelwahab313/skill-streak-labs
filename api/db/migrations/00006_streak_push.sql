-- +goose Up
-- 004 streak and push (specs/1-mvp/004-streak-push/data-model.md "Server").
ALTER TABLE learner ADD COLUMN reminder_on boolean NOT NULL DEFAULT true;
ALTER TABLE learner ADD COLUMN reminder_minute integer NOT NULL DEFAULT 1140
    CHECK (reminder_minute BETWEEN 0 AND 1439);

-- A day the install opened with nothing due (spec Decision 2). Separate from
-- install_day_done so 005's metrics never see it.
CREATE TABLE install_day_empty (
    install_id  uuid NOT NULL REFERENCES install (id),
    local_day   date NOT NULL,
    received_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (install_id, local_day)
);

CREATE TABLE push_token (
    install_id   uuid PRIMARY KEY REFERENCES install (id),
    token        text NOT NULL,
    platform     text NOT NULL CHECK (platform IN ('ios', 'android')),
    time_zone    text NOT NULL CHECK (time_zone <> ''),
    updated_at   timestamptz NOT NULL DEFAULT now(),
    last_seen_at timestamptz NOT NULL DEFAULT now(),
    disabled_at  timestamptz -- set on DeviceNotRegistered; cleared when a token arrives
);

-- One row per silent cancel attempted (FR-009): at most one retry, then the sync fallback.
CREATE TABLE push_send (
    id         uuid PRIMARY KEY,
    install_id uuid NOT NULL REFERENCES install (id),
    local_day  date NOT NULL,
    attempts   integer NOT NULL DEFAULT 0,
    ticket     text,
    status     text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed', 'obsolete')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (install_id, local_day)
);

ALTER TABLE install_day_empty ENABLE ROW LEVEL SECURITY;
ALTER TABLE push_token ENABLE ROW LEVEL SECURITY;
ALTER TABLE push_send ENABLE ROW LEVEL SECURITY;

-- +goose Down
DROP TABLE push_send;
DROP TABLE push_token;
DROP TABLE install_day_empty;
ALTER TABLE learner DROP COLUMN reminder_minute;
ALTER TABLE learner DROP COLUMN reminder_on;
