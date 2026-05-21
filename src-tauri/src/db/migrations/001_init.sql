-- Discover AI Kids: initial schema. Everything stays on this computer.

CREATE TABLE profile (
  id          INTEGER PRIMARY KEY,
  nickname    TEXT    NOT NULL,
  age_band    TEXT    NOT NULL,                     -- '7-8' | '9-10' | '11-12' | '13-14' (never a birth date)
  tier        INTEGER NOT NULL CHECK (tier IN (1, 2)),
  avatar      TEXT    NOT NULL,                     -- JSON: Bit's colour (and later, parts)
  theme       TEXT    NOT NULL DEFAULT 'system',    -- system | light | dark
  settings    TEXT    NOT NULL DEFAULT '{}',        -- JSON: narration, sound, text size, motion, easy-read
  created_at  TEXT    NOT NULL,
  archived    INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE lesson_progress (
  profile_id   INTEGER NOT NULL REFERENCES profile(id) ON DELETE CASCADE,
  lesson_id    TEXT    NOT NULL,
  status       TEXT    NOT NULL CHECK (status IN ('started', 'completed')),
  step_index   INTEGER NOT NULL DEFAULT 0,          -- where to resume
  started_at   TEXT    NOT NULL,
  completed_at TEXT,
  PRIMARY KEY (profile_id, lesson_id)
);

CREATE TABLE quiz_attempt (
  id                INTEGER PRIMARY KEY,
  profile_id        INTEGER NOT NULL REFERENCES profile(id) ON DELETE CASCADE,
  quiz_id           TEXT    NOT NULL,
  first_try_correct INTEGER NOT NULL,
  total             INTEGER NOT NULL,
  stars             INTEGER NOT NULL CHECK (stars BETWEEN 0 AND 3),
  passed            INTEGER NOT NULL,
  answers           TEXT    NOT NULL,               -- JSON
  finished_at       TEXT    NOT NULL
);
CREATE INDEX quiz_attempt_profile ON quiz_attempt (profile_id, quiz_id);

CREATE TABLE review_item (                          -- Memory Boost (Leitner boxes), used from Phase 2
  profile_id  INTEGER NOT NULL REFERENCES profile(id) ON DELETE CASCADE,
  question_id TEXT    NOT NULL,
  box         INTEGER NOT NULL DEFAULT 1,
  due_at      TEXT    NOT NULL,
  seen        INTEGER NOT NULL DEFAULT 0,
  correct     INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (profile_id, question_id)
);

CREATE TABLE xp_event (                             -- append-only reward ledger
  id          INTEGER PRIMARY KEY,
  profile_id  INTEGER NOT NULL REFERENCES profile(id) ON DELETE CASCADE,
  amount      INTEGER NOT NULL,
  reason      TEXT    NOT NULL,                     -- lesson | activity | quiz_star | curiosity | checkpoint
  source_id   TEXT    NOT NULL,
  created_at  TEXT    NOT NULL,
  UNIQUE (profile_id, reason, source_id)            -- a reward can never be given twice
);

CREATE TABLE badge_earned (
  profile_id INTEGER NOT NULL REFERENCES profile(id) ON DELETE CASCADE,
  badge_id   TEXT    NOT NULL,
  earned_at  TEXT    NOT NULL,
  seen       INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (profile_id, badge_id)
);

CREATE TABLE activity_result (
  id          INTEGER PRIMARY KEY,
  profile_id  INTEGER NOT NULL REFERENCES profile(id) ON DELETE CASCADE,
  activity_id TEXT    NOT NULL,
  lesson_id   TEXT    NOT NULL,
  metrics     TEXT    NOT NULL,                     -- JSON object of numbers
  created_at  TEXT    NOT NULL
);
CREATE INDEX activity_result_profile ON activity_result (profile_id, activity_id);

CREATE TABLE cosmetic_unlock (
  profile_id  INTEGER NOT NULL REFERENCES profile(id) ON DELETE CASCADE,
  item_id     TEXT    NOT NULL,
  unlocked_at TEXT    NOT NULL,
  PRIMARY KEY (profile_id, item_id)
);

CREATE TABLE creation (                             -- reflections, trained models, projects
  id         INTEGER PRIMARY KEY,
  profile_id INTEGER NOT NULL REFERENCES profile(id) ON DELETE CASCADE,
  kind       TEXT    NOT NULL,
  title      TEXT    NOT NULL,
  data       TEXT    NOT NULL,
  created_at TEXT    NOT NULL,
  updated_at TEXT    NOT NULL
);

CREATE TABLE play_session (                         -- one row per profile per day
  profile_id     INTEGER NOT NULL REFERENCES profile(id) ON DELETE CASCADE,
  day            TEXT    NOT NULL,                  -- local date, YYYY-MM-DD
  active_seconds INTEGER NOT NULL DEFAULT 0,
  last_seen_at   TEXT    NOT NULL,
  PRIMARY KEY (profile_id, day)
);

CREATE TABLE app_setting (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
