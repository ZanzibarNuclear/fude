import { and, eq } from 'drizzle-orm'
import { assignments } from '../../db/schema'
import { mapAssignment } from '../../utils/assignment-map'
import { requireUserId } from '../../utils/session'

export default defineEventHandler(async (event) => {
  const userId = await requireUserId(event)
  const body = await readBody<{ subjectId: number }>(event)
  if (!body?.subjectId) {
    throw createError({ statusCode: 400, statusMessage: 'subjectId required' })
  }

  const db = getDb()
  const existingRows = await db
    .select()
    .from(assignments)
    .where(
      and(
        eq(assignments.userId, userId),
        eq(assignments.subjectId, body.subjectId),
      ),
    )
    .limit(1)
  const existing = existingRows[0]
  if (!existing) {
    throw createError({ statusCode: 404, statusMessage: 'Assignment not found' })
  }
  if (existing.startedAt) {
    return mapAssignment(existing)
  }

  const now = new Date().toISOString()
  const next = {
    srsStage: 1,
    startedAt: now,
    availableAt: now,
    updatedAt: now,
  }
  await db
    .update(assignments)
    .set(next)
    .where(
      and(
        eq(assignments.userId, userId),
        eq(assignments.subjectId, body.subjectId),
      ),
    )

  return mapAssignment({ ...existing, ...next })
})
