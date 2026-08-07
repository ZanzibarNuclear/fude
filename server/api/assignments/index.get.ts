import { assignments } from '../../db/schema'

export default defineEventHandler(async () => {
  const db = getDb()
  const rows = await db.select().from(assignments)
  return rows.map((r) => ({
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
  }))
})
