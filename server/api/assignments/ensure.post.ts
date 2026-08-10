import { and, eq } from 'drizzle-orm'
import { assignments } from '../../db/schema'
import { mapAssignment } from '../../utils/assignment-map'
import { requireUserId } from '../../utils/session'

export default defineEventHandler(async (event) => {
  const userId = await requireUserId(event)
  const body = await readBody<{
    subjectId: number
    characters: string
    level: number
    lessonPosition?: number
  }>(event)

  if (!body?.subjectId || !body.characters) {
    throw createError({
      statusCode: 400,
      statusMessage: 'subjectId and characters required',
    })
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
  if (existingRows[0]) {
    return mapAssignment(existingRows[0])
  }

  const now = new Date().toISOString()
  const row = {
    userId,
    subjectId: body.subjectId,
    characters: body.characters,
    level: body.level,
    lessonPosition: body.lessonPosition ?? 0,
    srsStage: 0,
    startedAt: null as string | null,
    availableAt: null as string | null,
    burnedAt: null as string | null,
    correctCount: 0,
    incorrectCount: 0,
    updatedAt: now,
  }
  await db.insert(assignments).values(row)
  return mapAssignment(row)
})
