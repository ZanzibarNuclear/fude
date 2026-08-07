import { eq } from 'drizzle-orm'
import { assignments } from '../../db/schema'

export default defineEventHandler(async (event) => {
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
    .where(eq(assignments.subjectId, body.subjectId))
    .limit(1)
  if (existingRows[0]) {
    return mapAssignment(existingRows[0])
  }

  const now = new Date().toISOString()
  const row = {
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

function mapAssignment(r: {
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
}) {
  return {
    subjectId: r.subjectId,
    characters: r.characters,
    level: r.level,
    lessonPosition: r.lessonPosition,
    srsStage: r.srsStage,
    startedAt: r.startedAt,
    availableAt: r.availableAt,
    burnedAt: r.burnedAt,
    correctCount: r.correctCount,
    incorrectCount: r.incorrectCount,
    updatedAt: r.updatedAt,
  }
}
