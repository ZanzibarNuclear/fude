import { gte } from 'drizzle-orm'
import { assignments } from '../../db/schema'

/**
 * Clear writing progress (assignments only — catalog stays).
 *
 * body.targetLevel:
 *   0 or omitted — wipe all progress (start over from the beginning)
 *   N (1–60)   — remove progress for kanji at level >= N (keep levels 1..N-1)
 */
export default defineEventHandler(async (event) => {
  const body = await readBody<{ targetLevel?: number }>(event).catch(() => ({}))
  const raw = body?.targetLevel
  const targetLevel =
    raw === undefined || raw === null || Number.isNaN(Number(raw))
      ? 0
      : Math.max(0, Math.min(60, Math.floor(Number(raw))))

  const db = getDb()

  if (targetLevel <= 0) {
    await db.delete(assignments)
    return { ok: true, targetLevel: 0, deleted: 'all' as const }
  }

  // Keep assignments with level < targetLevel; drop level >= targetLevel
  const result = await db
    .delete(assignments)
    .where(gte(assignments.level, targetLevel))
    .returning({ subjectId: assignments.subjectId })

  return {
    ok: true,
    targetLevel,
    deleted: result.length,
  }
})
