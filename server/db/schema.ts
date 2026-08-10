import {
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  primaryKey,
  index,
} from 'drizzle-orm/pg-core'

/** Slim kanji catalog (read from WK API, stored for clues + curriculum). Shared across users. */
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

/** Slim vocab for kana-only clues. Shared across users. */
export const vocab = pgTable('vocab', {
  id: integer('id').primaryKey(),
  level: integer('level').notNull(),
  readings: jsonb('readings').notNull().$type<
    { reading: string; primary: boolean; accepted_answer: boolean }[]
  >(),
})

/**
 * Writing SRS progress per user (never written back to WaniKani).
 * subject_id is WK id for kanji, or namespaced kana id (see kana-curriculum).
 */
export const assignments = pgTable(
  'assignments',
  {
    userId: text('user_id').notNull(),
    subjectId: integer('subject_id').notNull(),
    characters: text('characters').notNull(),
    level: integer('level').notNull(),
    lessonPosition: integer('lesson_position').notNull().default(0),
    srsStage: integer('srs_stage').notNull().default(0),
    startedAt: timestamp('started_at', { withTimezone: true, mode: 'string' }),
    availableAt: timestamp('available_at', {
      withTimezone: true,
      mode: 'string',
    }),
    burnedAt: timestamp('burned_at', { withTimezone: true, mode: 'string' }),
    correctCount: integer('correct_count').notNull().default(0),
    incorrectCount: integer('incorrect_count').notNull().default(0),
    updatedAt: timestamp('updated_at', {
      withTimezone: true,
      mode: 'string',
    }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.subjectId] }),
    index('assignments_user_available_idx').on(t.userId, t.availableAt),
  ],
)

/** Per-user app settings (WK token, stroke speed, etc.). */
export const userSettings = pgTable('user_settings', {
  userId: text('user_id').primaryKey(),
  value: jsonb('value').notNull(),
  updatedAt: timestamp('updated_at', {
    withTimezone: true,
    mode: 'string',
  }).notNull(),
})

/** Global key/value meta (catalog sync time, etc. — not user progress). */
export const meta = pgTable('meta', {
  key: text('key').primaryKey(),
  value: jsonb('value').notNull(),
})
