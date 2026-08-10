import { eq } from 'drizzle-orm'
import { kanji, meta, vocab } from '../db/schema'
import { requireUserId } from '../utils/session'

export default defineEventHandler(async (event) => {
  await requireUserId(event)
  const db = getDb()
  const [kanjiRows, vocabRows, syncedRows] = await Promise.all([
    db.select().from(kanji),
    db.select().from(vocab),
    db.select().from(meta).where(eq(meta.key, 'catalogSyncedAt')).limit(1),
  ])

  const synced = syncedRows[0]
  return {
    kanji: kanjiRows,
    vocab: vocabRows,
    syncedAt: typeof synced?.value === 'string' ? synced.value : null,
    kanjiCount: kanjiRows.length,
    vocabCount: vocabRows.length,
  }
})
