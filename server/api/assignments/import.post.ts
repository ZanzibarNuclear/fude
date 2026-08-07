import { assignments } from '../../db/schema'
import type { WritingAssignment } from '../../../app/utils/types'

export default defineEventHandler(async (event) => {
  const body = await readBody<{
    assignments?: Record<string, WritingAssignment> | WritingAssignment[]
  }>(event)

  let rows: WritingAssignment[] = []
  if (Array.isArray(body?.assignments)) {
    rows = body.assignments
  } else if (body?.assignments && typeof body.assignments === 'object') {
    rows = Object.values(body.assignments)
  } else {
    throw createError({ statusCode: 400, statusMessage: 'assignments required' })
  }

  const db = getDb()
  await db.delete(assignments)

  const mapped = rows.map((a) => ({
    subjectId: a.subjectId,
    characters: a.characters,
    level: a.level,
    lessonPosition: a.lessonPosition ?? 0,
    srsStage: a.srsStage ?? 0,
    startedAt: a.startedAt,
    availableAt: a.availableAt,
    burnedAt: a.burnedAt,
    correctCount: a.correctCount ?? 0,
    incorrectCount: a.incorrectCount ?? 0,
    updatedAt: a.updatedAt || new Date().toISOString(),
  }))

  const chunk = 200
  for (let i = 0; i < mapped.length; i += chunk) {
    await db.insert(assignments).values(mapped.slice(i, i + chunk))
  }

  return { count: mapped.length }
})
