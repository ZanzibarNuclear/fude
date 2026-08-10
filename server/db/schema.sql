-- Schema for wanikani-assist (Neon Postgres) — multi-user
-- Apply with: npm run db:migrate  (or paste into Neon SQL editor)

CREATE TABLE IF NOT EXISTS kanji (
  id integer PRIMARY KEY,
  level integer NOT NULL,
  lesson_position integer NOT NULL DEFAULT 0,
  characters text NOT NULL,
  meanings jsonb NOT NULL,
  readings jsonb NOT NULL,
  amalgamation_subject_ids jsonb NOT NULL DEFAULT '[]'::jsonb
);

CREATE TABLE IF NOT EXISTS vocab (
  id integer PRIMARY KEY,
  level integer NOT NULL,
  readings jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS assignments (
  user_id text NOT NULL,
  subject_id integer NOT NULL,
  characters text NOT NULL,
  level integer NOT NULL,
  lesson_position integer NOT NULL DEFAULT 0,
  srs_stage integer NOT NULL DEFAULT 0,
  started_at timestamptz,
  available_at timestamptz,
  burned_at timestamptz,
  correct_count integer NOT NULL DEFAULT 0,
  incorrect_count integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL,
  PRIMARY KEY (user_id, subject_id)
);

CREATE TABLE IF NOT EXISTS user_settings (
  user_id text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS meta (
  key text PRIMARY KEY,
  value jsonb NOT NULL
);

CREATE INDEX IF NOT EXISTS kanji_level_idx ON kanji (level, lesson_position);
CREATE INDEX IF NOT EXISTS assignments_user_available_idx
  ON assignments (user_id, available_at)
  WHERE srs_stage >= 1 AND srs_stage < 9;
