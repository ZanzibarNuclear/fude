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

export interface AppSettings {
  token: string
  newPerSession: number
  lastSyncAt: string | null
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
