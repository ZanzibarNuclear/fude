import { eq } from 'drizzle-orm'
import { assignments } from '../../db/schema'

export default defineEventHandler(async (event) => {
  const body = await readBody<{ subjectId: number }>(event)
  if (!body?.subjectId) {
    throw createError({ statusCode: 400, statusMessage: 'subjectId required' })
  }

  const db = getDb()
  const existingRows = await db
    .select()
    .from(assignments)
    .where(eq(assignments.subjectId, body.subjectId))
    .limit(1)
  const existing = existingRows[0]
  if (!existing) {
    throw createError({ statusCode: 404, statusMessage: 'Assignment not found' })
  }
  if (existing.startedAt) {
    return {
      subjectId: existing.subjectId,
      characters: existing.characters,
      level: existing.level,
      lessonPosition: existing.lessonPosition,
      srsStage: existing.srsStage,
      startedAt: existing.startedAt,
      availableAt: existing.availableAt,
      burnedAt: existing.burnedAt,
      correctCount: existing.correctCount,
      incorrectCount: existing.incorrectCount,
      updatedAt: existing.updatedAt,
    }
  }

  const now = new Date().toISOString()
  await db
    .update(assignments)
    .set({
      srsStage: 1,
      startedAt: now,
      availableAt: now,
      updatedAt: now,
    })
    .where(eq(assignments.subjectId, body.subjectId))

  return {
    subjectId: existing.subjectId,
    characters: existing.characters,
    level: existing.level,
    lessonPosition: existing.lessonPosition,
    srsStage: 1,
    startedAt: now,
    availableAt: now,
    burnedAt: existing.burnedAt,
    correctCount: existing.correctCount,
    incorrectCount: existing.incorrectCount,
    updatedAt: now,
  }
})
