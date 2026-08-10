import { eq, sql } from 'drizzle-orm'
import { assignments, userSettings } from '../db/schema'
import { getDb } from './db'

/** Placeholder user_id written by multi-user migration for pre-auth rows. */
export const LEGACY_USER_ID = 'legacy-pending'

/**
 * Move legacy-pending assignments + settings to this user when:
 * - LEGACY_OWNER_EMAIL matches the signed-in email (preferred), or
 * - LEGACY_OWNER_EMAIL is unset and this is the first claim (legacy rows still exist).
 *
 * Safe to call on every authenticated request (cheap no-op after claim).
 */
export async function claimLegacyProgress(
  userId: string,
  email: string | null | undefined,
): Promise<void> {
  const ownerEmail = (process.env.LEGACY_OWNER_EMAIL || '').trim().toLowerCase()
  const userEmail = (email || '').trim().toLowerCase()

  if (ownerEmail && userEmail !== ownerEmail) {
    return
  }

  const db = getDb()

  // Fast path: any legacy assignments left?
  const legacyCount = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(assignments)
    .where(eq(assignments.userId, LEGACY_USER_ID))

  const n = Number(legacyCount[0]?.n ?? 0)
  if (n <= 0) {
    // Still try legacy settings once
    await claimLegacySettings(db, userId)
    return
  }

  await db
    .update(assignments)
    .set({ userId })
    .where(eq(assignments.userId, LEGACY_USER_ID))

  await claimLegacySettings(db, userId)

  console.info(
    `[auth] Claimed ${n} legacy assignment(s) for user ${userId} (${userEmail || 'no email'})`,
  )
}

async function claimLegacySettings(
  db: ReturnType<typeof getDb>,
  userId: string,
) {
  const existing = await db
    .select()
    .from(userSettings)
    .where(eq(userSettings.userId, userId))
    .limit(1)
  if (existing[0]) return

  const legacy = await db
    .select()
    .from(userSettings)
    .where(eq(userSettings.userId, LEGACY_USER_ID))
    .limit(1)
  if (!legacy[0]) return

  const now = new Date().toISOString()
  await db.insert(userSettings).values({
    userId,
    value: legacy[0].value,
    updatedAt: now,
  })
  await db
    .delete(userSettings)
    .where(eq(userSettings.userId, LEGACY_USER_ID))
}
