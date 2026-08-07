import Dexie, { type EntityTable } from 'dexie'
import type { AppSettings, WkSubject, WritingAssignment } from './types'

/** Slim kanji row — only fields needed for writing practice. */
export interface KanjiRow {
  id: number
  level: number
  lessonPosition: number
  characters: string
  meanings: WkSubject['data']['meanings']
  readings: NonNullable<WkSubject['data']['readings']>
  amalgamationSubjectIds: number[]
}

/** Slim vocab row — readings for kana-only clues. */
export interface VocabRow {
  id: number
  level: number
  readings: NonNullable<WkSubject['data']['readings']>
}

export interface MetaRow {
  key: string
  value: unknown
}

const defaults: AppSettings = {
  token: '',
  newPerSession: 10,
  lastSyncAt: null,
}

class WritingDatabase extends Dexie {
  kanji!: EntityTable<KanjiRow, 'id'>
  vocab!: EntityTable<VocabRow, 'id'>
  assignments!: EntityTable<WritingAssignment, 'subjectId'>
  meta!: EntityTable<MetaRow, 'key'>

  constructor() {
    super('wk-write')
    this.version(1).stores({
      kanji: 'id, level, lessonPosition',
      vocab: 'id, level',
      assignments: 'subjectId, level, srsStage, availableAt, startedAt',
      meta: 'key',
    })
  }
}

let dbInstance: WritingDatabase | null = null

export function getDb(): WritingDatabase {
  if (!import.meta.client) {
    throw new Error('Database is only available in the browser')
  }
  if (!dbInstance) {
    dbInstance = new WritingDatabase()
  }
  return dbInstance
}

export function slimKanji(s: WkSubject): KanjiRow | null {
  const chars = s.data.characters
  if (!chars || s.data.hidden_at) return null
  return {
    id: s.id,
    level: s.data.level,
    lessonPosition: s.data.lesson_position ?? 0,
    characters: chars,
    meanings: (s.data.meanings ?? []).map((m) => ({
      meaning: m.meaning,
      primary: m.primary,
      accepted_answer: m.accepted_answer,
    })),
    readings: (s.data.readings ?? []).map((r) => ({
      reading: r.reading,
      primary: r.primary,
      accepted_answer: r.accepted_answer,
      type: r.type,
    })),
    amalgamationSubjectIds: s.data.amalgamation_subject_ids ?? [],
  }
}

export function slimVocab(s: WkSubject): VocabRow | null {
  if (s.data.hidden_at) return null
  const readings = s.data.readings ?? []
  if (!readings.length) return null
  return {
    id: s.id,
    level: s.data.level,
    readings: readings.map((r) => ({
      reading: r.reading,
      primary: r.primary,
      accepted_answer: r.accepted_answer,
    })),
  }
}

/** One-time: pull old localStorage into IndexedDB, then drop huge keys. */
export async function migrateFromLocalStorage(): Promise<void> {
  if (!import.meta.client) return
  const db = getDb()
  const flag = await db.meta.get('migratedFromLocalStorage')
  if (flag?.value) {
    // Still clear orphaned huge catalog key if present
    localStorage.removeItem('wk-write:catalog')
    return
  }

  try {
    const settingsRaw = localStorage.getItem('wk-write:settings')
    if (settingsRaw) {
      const parsed = { ...defaults, ...JSON.parse(settingsRaw) }
      await db.meta.put({ key: 'settings', value: parsed })
    }

    const assignRaw = localStorage.getItem('wk-write:assignments')
    if (assignRaw) {
      const map = JSON.parse(assignRaw) as Record<string, WritingAssignment>
      const rows = Object.values(map)
      if (rows.length) await db.assignments.bulkPut(rows)
    }
  } catch (e) {
    console.warn('localStorage migration partial failure', e)
  }

  // Always drop the oversized catalog cache — re-sync into IndexedDB
  localStorage.removeItem('wk-write:catalog')
  localStorage.removeItem('wk-write:assignments')
  localStorage.removeItem('wk-write:settings')

  await db.meta.put({ key: 'migratedFromLocalStorage', value: true })
}

export async function loadSettings(): Promise<AppSettings> {
  const db = getDb()
  const row = await db.meta.get('settings')
  if (!row?.value || typeof row.value !== 'object') return { ...defaults }
  return { ...defaults, ...(row.value as AppSettings) }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await getDb().meta.put({ key: 'settings', value: settings })
}

export async function getCatalogMeta(): Promise<{ syncedAt: string | null; kanjiCount: number }> {
  const db = getDb()
  const synced = await db.meta.get('catalogSyncedAt')
  const count = await db.kanji.count()
  return {
    syncedAt: typeof synced?.value === 'string' ? synced.value : null,
    kanjiCount: count,
  }
}

