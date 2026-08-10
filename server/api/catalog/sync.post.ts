import { eq } from 'drizzle-orm'
import { kanji, meta, userSettings, vocab } from '../../db/schema'
import { fetchWkCollection, slimKanji, slimVocab } from '../../utils/wk'
import { requireUserId } from '../../utils/session'

export default defineEventHandler(async (event) => {
  const userId = await requireUserId(event)
  const body = await readBody<{ token?: string }>(event)
  const db = getDb()

  let token = body?.token?.trim()
  if (!token) {
    const settingsRows = await db
      .select()
      .from(userSettings)
      .where(eq(userSettings.userId, userId))
      .limit(1)
    const val = settingsRows[0]?.value as { token?: string } | undefined
    token = val?.token?.trim()
  }
  if (!token) {
    throw createError({
      statusCode: 400,
      statusMessage: 'WaniKani API token required (Settings or request body).',
    })
  }

  const [kanjiRaw, vocabularyRaw] = await Promise.all([
    fetchWkCollection(token, 'subjects', { types: 'kanji', hidden: 'false' }),
    fetchWkCollection(token, 'subjects', {
      types: 'vocabulary',
      hidden: 'false',
    }),
  ])

  const kanjiRows = kanjiRaw
    .map(slimKanji)
    .filter((k): k is NonNullable<typeof k> => k != null)
  const vocabRows = vocabularyRaw
    .map(slimVocab)
    .filter((v): v is NonNullable<typeof v> => v != null)

  const syncedAt = new Date().toISOString()

  await db.delete(kanji)
  await db.delete(vocab)

  const chunk = 200
  for (let i = 0; i < kanjiRows.length; i += chunk) {
    await db.insert(kanji).values(kanjiRows.slice(i, i + chunk))
  }
  for (let i = 0; i < vocabRows.length; i += chunk) {
    await db.insert(vocab).values(vocabRows.slice(i, i + chunk))
  }

  await db
    .insert(meta)
    .values({ key: 'catalogSyncedAt', value: syncedAt })
    .onConflictDoUpdate({
      target: meta.key,
      set: { value: syncedAt },
    })

  // Update this user's lastSyncAt + token
  const settingsRows = await db
    .select()
    .from(userSettings)
    .where(eq(userSettings.userId, userId))
    .limit(1)
  const prev =
    settingsRows[0]?.value && typeof settingsRows[0].value === 'object'
      ? (settingsRows[0].value as Record<string, unknown>)
      : {}
  const next = { ...prev, lastSyncAt: syncedAt, token }
  await db
    .insert(userSettings)
    .values({ userId, value: next, updatedAt: syncedAt })
    .onConflictDoUpdate({
      target: userSettings.userId,
      set: { value: next, updatedAt: syncedAt },
    })

  return {
    kanjiCount: kanjiRows.length,
    vocabCount: vocabRows.length,
    syncedAt,
  }
})
