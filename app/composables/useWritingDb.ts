import type { WritingAssignment } from '~/utils/types'
import { applyGrade, type Grade } from '~/utils/srs'
import { getDb, migrateFromLocalStorage } from '~/utils/db'

export function useWritingDb() {
  const assignments = useState<Record<string, WritingAssignment>>(
    'writing-assignments',
    () => ({}),
  )
  const ready = useState('writing-db-ready', () => false)

  async function hydrate() {
    if (!import.meta.client) return
    await migrateFromLocalStorage()
    const rows = await getDb().assignments.toArray()
    const map: Record<string, WritingAssignment> = {}
    for (const row of rows) {
      map[String(row.subjectId)] = row
    }
    assignments.value = map
    ready.value = true
  }

  if (import.meta.client && !ready.value) {
    const booting = useState('writing-db-booting', () => false)
    if (!booting.value) {
      booting.value = true
      hydrate().finally(() => {
        booting.value = false
      })
    }
  }

  function get(subjectId: number): WritingAssignment | undefined {
    return assignments.value[String(subjectId)]
  }

  function list(): WritingAssignment[] {
    return Object.values(assignments.value)
  }

  async function upsert(a: WritingAssignment) {
    assignments.value = {
      ...assignments.value,
      [String(a.subjectId)]: a,
    }
    if (import.meta.client) {
      await getDb().assignments.put(a)
    }
  }

  async function ensure(
    subjectId: number,
    meta: { characters: string; level: number; lessonPosition: number },
  ): Promise<WritingAssignment> {
    const existing = get(subjectId)
    if (existing) return existing
    const now = new Date().toISOString()
    const created: WritingAssignment = {
      subjectId,
      characters: meta.characters,
      level: meta.level,
      lessonPosition: meta.lessonPosition,
      srsStage: 0,
      startedAt: null,
      availableAt: null,
      burnedAt: null,
      correctCount: 0,
      incorrectCount: 0,
      updatedAt: now,
    }
    await upsert(created)
    return created
  }

  async function startLesson(subjectId: number) {
    const a = get(subjectId)
    if (!a) return
    if (a.startedAt) return
    const now = new Date().toISOString()
    await upsert({
      ...a,
      srsStage: 1,
      startedAt: now,
      availableAt: now,
      updatedAt: now,
    })
  }

  async function grade(subjectId: number, g: Grade) {
    const a = get(subjectId)
    if (!a) return
    const current = a.srsStage < 1 ? 1 : a.srsStage
    const { stage, availableAt } = applyGrade(current, g)
    const now = new Date().toISOString()
    await upsert({
      ...a,
      srsStage: stage,
      startedAt: a.startedAt ?? now,
      availableAt: stage >= 9 ? null : availableAt.toISOString(),
      burnedAt: stage >= 9 ? now : null,
      correctCount: a.correctCount + (g === 'again' ? 0 : 1),
      incorrectCount: a.incorrectCount + (g === 'again' ? 1 : 0),
      updatedAt: now,
    })
  }

  function reviewsDue(now = new Date()): WritingAssignment[] {
    return list().filter((a) => {
      if (!a.startedAt || a.srsStage >= 9 || a.srsStage < 1) return false
      if (!a.availableAt) return false
      return new Date(a.availableAt).getTime() <= now.getTime()
    })
  }

  function startedIds(): Set<number> {
    return new Set(
      list()
        .filter((a) => a.startedAt)
        .map((a) => a.subjectId),
    )
  }

  function exportJson(): string {
    return JSON.stringify(
      {
        version: 2,
        exportedAt: new Date().toISOString(),
        assignments: assignments.value,
      },
      null,
      2,
    )
  }

  async function importJson(raw: string) {
    const data = JSON.parse(raw)
    if (!data.assignments || typeof data.assignments !== 'object') {
      throw new Error('Invalid backup file')
    }
    const rows = Object.values(data.assignments as Record<string, WritingAssignment>)
    assignments.value = data.assignments
    if (import.meta.client) {
      const db = getDb()
      await db.assignments.clear()
      if (rows.length) await db.assignments.bulkPut(rows)
    }
  }

  async function resetAll() {
    assignments.value = {}
    if (import.meta.client) {
      await getDb().assignments.clear()
    }
  }

  return {
    assignments,
    ready,
    hydrate,
    get,
    list,
    ensure,
    startLesson,
    grade,
    reviewsDue,
    startedIds,
    exportJson,
    importJson,
    resetAll,
  }
}
