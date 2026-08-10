import type { WritingAssignment } from '~/utils/types'
import type { Grade } from '~/utils/srs'
import {
  isKanjiSubjectId,
  isKanaSubjectId,
  trackFromSubjectId,
  type StudyTrack,
} from '~/utils/kana-curriculum'

export function useWritingDb() {
  const assignments = useState<Record<string, WritingAssignment>>(
    'writing-assignments',
    () => ({}),
  )
  const ready = useState('writing-db-ready', () => false)

  async function hydrate() {
    try {
      const rows = await $fetch<WritingAssignment[]>('/api/assignments')
      const map: Record<string, WritingAssignment> = {}
      for (const row of rows) {
        map[String(row.subjectId)] = row
      }
      assignments.value = map
    } catch (e) {
      console.warn('Failed to load assignments from Neon', e)
    } finally {
      ready.value = true
    }
  }

  function get(subjectId: number): WritingAssignment | undefined {
    return assignments.value[String(subjectId)]
  }

  function list(): WritingAssignment[] {
    return Object.values(assignments.value)
  }

  function setLocal(a: WritingAssignment) {
    assignments.value = {
      ...assignments.value,
      [String(a.subjectId)]: a,
    }
  }

  async function ensure(
    subjectId: number,
    meta: { characters: string; level: number; lessonPosition: number },
  ): Promise<WritingAssignment> {
    const existing = get(subjectId)
    if (existing) return existing
    const row = await $fetch<WritingAssignment>('/api/assignments/ensure', {
      method: 'POST',
      body: {
        subjectId,
        characters: meta.characters,
        level: meta.level,
        lessonPosition: meta.lessonPosition,
      },
    })
    setLocal(row)
    return row
  }

  async function startLesson(subjectId: number) {
    const row = await $fetch<WritingAssignment>('/api/assignments/start', {
      method: 'POST',
      body: { subjectId },
    })
    setLocal(row)
  }

  async function grade(subjectId: number, g: Grade) {
    const row = await $fetch<WritingAssignment>('/api/assignments/grade', {
      method: 'POST',
      body: { subjectId, grade: g },
    })
    setLocal(row)
  }

  /**
   * Enrolled in writing SRS only after at least one graded practice.
   * Opening a lesson without finishing does not count.
   */
  function isInSrs(a: WritingAssignment): boolean {
    return (a.correctCount ?? 0) + (a.incorrectCount ?? 0) > 0
  }

  function matchesTrack(a: WritingAssignment, track: StudyTrack): boolean {
    if (track === 'kanji') return isKanjiSubjectId(a.subjectId)
    if (!isKanaSubjectId(a.subjectId)) return false
    return trackFromSubjectId(a.subjectId) === track
  }

  function listTrack(track: StudyTrack): WritingAssignment[] {
    return list().filter((a) => matchesTrack(a, track))
  }

  function reviewsDue(
    track: StudyTrack = 'kanji',
    now = new Date(),
  ): WritingAssignment[] {
    return listTrack(track).filter((a) => {
      if (!isInSrs(a)) return false
      if (a.srsStage >= 9 || a.srsStage < 1) return false
      if (!a.availableAt) return false
      return new Date(a.availableAt).getTime() <= now.getTime()
    })
  }

  /** Subject ids that have completed at least one practice (no longer "new"). */
  function startedIds(track: StudyTrack = 'kanji'): Set<number> {
    return new Set(
      listTrack(track).filter(isInSrs).map((a) => a.subjectId),
    )
  }

  /**
   * Clear writing progress only (catalog unchanged).
   * targetLevel 0 = all progress; N = drop items at level >= N.
   */
  async function resetProgress(targetLevel = 0) {
    await $fetch('/api/assignments/reset', {
      method: 'POST',
      body: { targetLevel },
    })
    if (targetLevel <= 0) {
      assignments.value = {}
    } else {
      const next: Record<string, WritingAssignment> = {}
      for (const a of list()) {
        if (a.level < targetLevel) next[String(a.subjectId)] = a
      }
      assignments.value = next
    }
  }

  return {
    assignments,
    ready,
    hydrate,
    get,
    list,
    listTrack,
    matchesTrack,
    ensure,
    startLesson,
    grade,
    reviewsDue,
    startedIds,
    resetProgress,
    isInSrs,
  }
}


