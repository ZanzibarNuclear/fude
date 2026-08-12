export interface WkReading {
  reading: string
  primary: boolean
  accepted_answer: boolean
  type?: string
}

export interface WkMeaning {
  meaning: string
  primary: boolean
  accepted_answer: boolean
}

export interface WkSubjectData {
  level: number
  characters: string | null
  slug: string
  meanings: WkMeaning[]
  readings?: WkReading[]
  lesson_position?: number
  amalgamation_subject_ids?: number[]
  component_subject_ids?: number[]
  hidden_at?: string | null
}

export interface WkSubject {
  id: number
  object: 'kanji' | 'vocabulary' | 'radical' | 'kana_vocabulary'
  data: WkSubjectData
}

export interface WritingClue {
  onyomi: string[]
  kunyomi: string[]
  vocabReadings: string[]
}

export interface WritingAssignment {
  subjectId: number
  characters: string
  level: number
  lessonPosition: number
  srsStage: number
  startedAt: string | null
  availableAt: string | null
  burnedAt: string | null
  correctCount: number
  incorrectCount: number
  updatedAt: string
}


/** Stroke-order draw pace (each stroke draws start → end over this duration). */
export type StrokeSpeed = 'fast' | 'medium' | 'slow'

/** Milliseconds to draw each stroke for each speed preset. */
export const STROKE_SPEED_MS: Record<StrokeSpeed, number> = {
  fast: 500,
  medium: 1000,
  slow: 1800,
}

export interface AppSettings {
  token: string
  newPerSession: number
  lastSyncAt: string | null
  /** Stroke-order Play draw duration (default medium = 1s per stroke). */
  strokeSpeed: StrokeSpeed
}

/** One queue entry per kanji: new (lesson→practice) or review. */
export type CardKind = 'new' | 'review'

export interface SessionCard {
  kind: CardKind
  subjectId: number
}

/** Hourly upcoming-review forecast (next 48h; excludes already-due). */
export interface ForecastHourBucket {
  /** ISO start of the hour (UTC). */
  hour: string
  count: number
}

export interface ForecastResponse {
  from: string
  until: string
  hours: ForecastHourBucket[]
  total: number
}
