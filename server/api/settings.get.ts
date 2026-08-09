import { eq } from 'drizzle-orm'
import { meta } from '../db/schema'

const defaults = {
  token: '',
  newPerSession: 10,
  lastSyncAt: null as string | null,
  strokeSpeed: 'medium' as 'fast' | 'medium' | 'slow',
}

export default defineEventHandler(async () => {
  const db = getDb()
  const rows = await db.select().from(meta).where(eq(meta.key, 'settings')).limit(1)
  const row = rows[0]
  if (!row?.value || typeof row.value !== 'object') {
    return { ...defaults }
  }
  return { ...defaults, ...(row.value as Record<string, unknown>) }
})
