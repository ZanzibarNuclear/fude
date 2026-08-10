import { eq } from 'drizzle-orm'
import { userSettings } from '../db/schema'
import { requireUserId } from '../utils/session'

const defaults = {
  token: '',
  newPerSession: 10,
  lastSyncAt: null as string | null,
  strokeSpeed: 'medium' as 'fast' | 'medium' | 'slow',
}

export default defineEventHandler(async (event) => {
  const userId = await requireUserId(event)
  const db = getDb()
  const rows = await db
    .select()
    .from(userSettings)
    .where(eq(userSettings.userId, userId))
    .limit(1)
  const row = rows[0]
  if (!row?.value || typeof row.value !== 'object') {
    return { ...defaults }
  }
  return { ...defaults, ...(row.value as Record<string, unknown>) }
})
