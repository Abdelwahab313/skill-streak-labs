-- +goose Up
CREATE TABLE learner (
    id           uuid PRIMARY KEY,
    created_at   timestamptz NOT NULL DEFAULT now(),
    time_zone    text,
    app_version  text,
    platform     text CHECK (platform IN ('ios', 'android')),
    last_sync_at timestamptz
);

CREATE TABLE install (
    id            uuid PRIMARY KEY,
    learner_id    uuid REFERENCES learner (id) ON DELETE SET NULL,
    first_seen_at timestamptz NOT NULL DEFAULT now(),
    linked_at     timestamptz
);

CREATE TABLE review (
    id             uuid PRIMARY KEY,
    learner_id     uuid NOT NULL REFERENCES learner (id) ON DELETE CASCADE,
    install_id     uuid NOT NULL,
    card_id        text NOT NULL,
    track          text NOT NULL,
    local_day      date NOT NULL,
    answered_at    timestamptz NOT NULL,
    verdict        text NOT NULL CHECK (verdict IN ('pass', 'fail')),
    overruled      boolean NOT NULL,
    overruled_at   timestamptz,
    self_graded    boolean NOT NULL,
    ms_taken       integer NOT NULL CHECK (ms_taken >= 0),
    bundle_version text,
    duplicate      boolean NOT NULL DEFAULT false,
    received_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX review_learner_card_day ON review (learner_id, card_id, local_day);

CREATE TABLE daily_session (
    id          uuid PRIMARY KEY,
    learner_id  uuid NOT NULL REFERENCES learner (id) ON DELETE CASCADE,
    install_id  uuid NOT NULL,
    local_day   date NOT NULL,
    card_ids    text[] NOT NULL,
    created_at  timestamptz NOT NULL,
    done_at     timestamptz,
    time_zone   text,
    received_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX daily_session_learner_day ON daily_session (learner_id, local_day);

CREATE TABLE track_event (
    id          uuid PRIMARY KEY,
    learner_id  uuid NOT NULL REFERENCES learner (id) ON DELETE CASCADE,
    install_id  uuid NOT NULL,
    kind        text NOT NULL CHECK (kind IN ('onboarding_complete', 'goal_change', 'track_add', 'track_remove')),
    track       text NOT NULL,
    old_goal    text CHECK (old_goal IN ('learn', 'refresh', 'polish')),
    new_goal    text CHECK (new_goal IN ('learn', 'refresh', 'polish')),
    at          timestamptz NOT NULL,
    local_day   date NOT NULL,
    received_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE active_track (
    learner_id uuid NOT NULL REFERENCES learner (id) ON DELETE CASCADE,
    track      text NOT NULL,
    goal       text NOT NULL CHECK (goal IN ('learn', 'refresh', 'polish')),
    position   integer NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (learner_id, track)
);

CREATE TABLE timezone_change (
    learner_id     uuid NOT NULL REFERENCES learner (id) ON DELETE CASCADE,
    time_zone      text NOT NULL,
    effective_from timestamptz NOT NULL,
    received_at    timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (learner_id, effective_from)
);

ALTER TABLE learner ENABLE ROW LEVEL SECURITY;
ALTER TABLE install ENABLE ROW LEVEL SECURITY;
ALTER TABLE review ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_session ENABLE ROW LEVEL SECURITY;
ALTER TABLE track_event ENABLE ROW LEVEL SECURITY;
ALTER TABLE active_track ENABLE ROW LEVEL SECURITY;
ALTER TABLE timezone_change ENABLE ROW LEVEL SECURITY;

-- +goose Down
DROP TABLE timezone_change;
DROP TABLE active_track;
DROP TABLE track_event;
DROP TABLE daily_session;
DROP TABLE review;
DROP TABLE install;
DROP TABLE learner;
