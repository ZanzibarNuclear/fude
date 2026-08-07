-- Initial schema for wanikani-assist (Neon Postgres)
-- Apply with: npm run db:push  (or paste into Neon SQL editor)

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
  subject_id integer PRIMARY KEY,
  characters text NOT NULL,
  level integer NOT NULL,
  lesson_position integer NOT NULL DEFAULT 0,
  srs_stage integer NOT NULL DEFAULT 0,
  started_at timestamptz,
  available_at timestamptz,
  burned_at timestamptz,
  correct_count integer NOT NULL DEFAULT 0,
  incorrect_count integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS meta (
  key text PRIMARY KEY,
  value jsonb NOT NULL
);

CREATE INDEX IF NOT EXISTS kanji_level_idx ON kanji (level, lesson_position);
CREATE INDEX IF NOT EXISTS assignments_available_idx ON assignments (available_at)
  WHERE srs_stage >= 1 AND srs_stage < 9;
