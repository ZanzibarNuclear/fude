import { and, eq, gte } from 'drizzle-orm'
import { assignments } from '../../db/schema'
import { requireUserId } from '../../utils/session'

/**
 * Clear writing progress for the signed-in user (assignments only — catalog stays).
 *
 * body.targetLevel:
 *   0 or omitted — wipe all progress for this user
 *   N (1–60)   — remove progress for items at level >= N
 */
export default defineEventHandler(async (event) => {
  const userId = await requireUserId(event)
  const body = await readBody<{ targetLevel?: number }>(event).catch(() => ({}))
  const raw = body?.targetLevel
  const targetLevel =
    raw === undefined || raw === null || Number.isNaN(Number(raw))
      ? 0
      : Math.max(0, Math.min(60, Math.floor(Number(raw))))

  const db = getDb()

  if (targetLevel <= 0) {
    await db.delete(assignments).where(eq(assignments.userId, userId))
    return { ok: true, targetLevel: 0, deleted: 'all' as const }
  }

  const result = await db
    .delete(assignments)
    .where(
      and(
        eq(assignments.userId, userId),
        gte(assignments.level, targetLevel),
      ),
    )
    .returning({ subjectId: assignments.subjectId })

  return {
    ok: true,
    targetLevel,
    deleted: result.length,
  }
})
