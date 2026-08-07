import { eq } from 'drizzle-orm'
import { assignments } from '../../db/schema'
import { applyGrade, type Grade } from '../../../app/utils/srs'

export default defineEventHandler(async (event) => {
  const body = await readBody<{ subjectId: number; grade: Grade }>(event)
  if (!body?.subjectId || !body.grade) {
    throw createError({
      statusCode: 400,
      statusMessage: 'subjectId and grade required',
    })
  }
  if (!['again', 'hard', 'good'].includes(body.grade)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid grade' })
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

  const now = new Date().toISOString()
  const priorAnswers =
    (existing.correctCount ?? 0) + (existing.incorrectCount ?? 0)
  /** First graded practice after a lesson — enroll only; due for review immediately. */
  const isLessonPractice = priorAnswers === 0

  let next: {
    srsStage: number
    startedAt: string
    availableAt: string | null
    burnedAt: string | null
    correctCount: number
    incorrectCount: number
    updatedAt: string
  }

  if (isLessonPractice) {
    // Learning complete: Apprentice 1, available now so Reviews can reinforce right away.
    // Stage does not jump yet — the next review is the first real SRS step.
    next = {
      srsStage: 1,
      startedAt: now,
      availableAt: now,
      burnedAt: null,
      correctCount: existing.correctCount + (body.grade === 'again' ? 0 : 1),
      incorrectCount: existing.incorrectCount + (body.grade === 'again' ? 1 : 0),
      updatedAt: now,
    }
  } else {
    const current = existing.srsStage < 1 ? 1 : existing.srsStage
    const { stage, availableAt } = applyGrade(current, body.grade)
    next = {
      srsStage: stage,
      startedAt: existing.startedAt ?? now,
      availableAt: stage >= 9 ? null : availableAt.toISOString(),
      burnedAt: stage >= 9 ? now : null,
      correctCount: existing.correctCount + (body.grade === 'again' ? 0 : 1),
      incorrectCount: existing.incorrectCount + (body.grade === 'again' ? 1 : 0),
      updatedAt: now,
    }
  }

  await db
    .update(assignments)
    .set(next)
    .where(eq(assignments.subjectId, body.subjectId))

  return {
    subjectId: existing.subjectId,
    characters: existing.characters,
    level: existing.level,
    lessonPosition: existing.lessonPosition,
    ...next,
  }
})
