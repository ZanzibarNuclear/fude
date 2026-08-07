import {
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  primaryKey,
} from 'drizzle-orm/pg-core'

/** Slim kanji catalog (read from WK API, stored for clues + curriculum). */
export const kanji = pgTable('kanji', {
  id: integer('id').primaryKey(),
  level: integer('level').notNull(),
  lessonPosition: integer('lesson_position').notNull().default(0),
  characters: text('characters').notNull(),
  meanings: jsonb('meanings').notNull().$type<
    { meaning: string; primary: boolean; accepted_answer: boolean }[]
  >(),
  readings: jsonb('readings').notNull().$type<
    {
      reading: string
      primary: boolean
      accepted_answer: boolean
      type?: string
    }[]
  >(),
  amalgamationSubjectIds: jsonb('amalgamation_subject_ids')
    .notNull()
    .$type<number[]>()
    .default([]),
})

/** Slim vocab for kana-only clues. */
export const vocab = pgTable('vocab', {
  id: integer('id').primaryKey(),
  level: integer('level').notNull(),
  readings: jsonb('readings').notNull().$type<
    { reading: string; primary: boolean; accepted_answer: boolean }[]
  >(),
})

/** Local writing SRS progress (never written back to WaniKani). */
export const assignments = pgTable('assignments', {
  subjectId: integer('subject_id').primaryKey(),
  characters: text('characters').notNull(),
  level: integer('level').notNull(),
  lessonPosition: integer('lesson_position').notNull().default(0),
  srsStage: integer('srs_stage').notNull().default(0),
  startedAt: timestamp('started_at', { withTimezone: true, mode: 'string' }),
  availableAt: timestamp('available_at', { withTimezone: true, mode: 'string' }),
  burnedAt: timestamp('burned_at', { withTimezone: true, mode: 'string' }),
  correctCount: integer('correct_count').notNull().default(0),
  incorrectCount: integer('incorrect_count').notNull().default(0),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' }).notNull(),
})

/** Key/value app meta (settings, catalog sync time, etc.). */
export const meta = pgTable('meta', {
  key: text('key').primaryKey(),
  value: jsonb('value').notNull(),
})
