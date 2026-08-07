import type { WritingAssignment } from '~/utils/types'
import { applyGrade, type Grade } from '~/utils/srs'

const STORAGE_KEY = 'wk-write:assignments'

function loadAll(): Record<string, WritingAssignment> {
  if (!import.meta.client) return {}
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

function persist(map: Record<string, WritingAssignment>) {
  if (!import.meta.client) return
  localStorage.setItem(STORAGE_KEY, JSON.stringify(map))
}

export function useWritingDb() {
  const assignments = useState<Record<string, WritingAssignment>>(
    'writing-assignments',
    () => loadAll(),
  )

  function reload() {
    assignments.value = loadAll()
  }

  function get(subjectId: number): WritingAssignment | undefined {
    return assignments.value[String(subjectId)]
  }

  function list(): WritingAssignment[] {
    return Object.values(assignments.value)
  }

  function upsert(a: WritingAssignment) {
    assignments.value = {
      ...assignments.value,
      [String(a.subjectId)]: a,
    }
    persist(assignments.value)
  }

  function ensure(
    subjectId: number,
    meta: { characters: string; level: number; lessonPosition: number },
  ): WritingAssignment {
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
    upsert(created)
    return created
  }

  function startLesson(subjectId: number) {
    const a = get(subjectId)
    if (!a) return
    if (a.startedAt) return
    const now = new Date().toISOString()
    upsert({
      ...a,
      // Enter Apprentice 1 after lesson; immediate practice card grades from here.
      srsStage: 1,
      startedAt: now,
      availableAt: now,
      updatedAt: now,
    })
  }

  function grade(subjectId: number, g: Grade) {
    const a = get(subjectId)
    if (!a) return
    const current = a.srsStage < 1 ? 1 : a.srsStage
    const { stage, availableAt } = applyGrade(current, g)
    const now = new Date().toISOString()
    upsert({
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
      { version: 1, exportedAt: new Date().toISOString(), assignments: assignments.value },
      null,
      2,
    )
  }

  function importJson(raw: string) {
    const data = JSON.parse(raw)
    if (!data.assignments || typeof data.assignments !== 'object') {
      throw new Error('Invalid backup file')
    }
    assignments.value = data.assignments
    persist(assignments.value)
  }

  function resetAll() {
    assignments.value = {}
    persist(assignments.value)
  }

  return {
    assignments,
    reload,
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
