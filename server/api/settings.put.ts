import { eq } from 'drizzle-orm'
import { userSettings } from '../db/schema'
import { requireUserId } from '../utils/session'

const STROKE_SPEEDS = ['fast', 'medium', 'slow'] as const
type StrokeSpeed = (typeof STROKE_SPEEDS)[number]

const defaults = {
  token: '',
  newPerSession: 10,
  lastSyncAt: null as string | null,
  strokeSpeed: 'medium' as StrokeSpeed,
}

function normalizeStrokeSpeed(
  value: unknown,
  fallback: StrokeSpeed,
): StrokeSpeed {
  return STROKE_SPEEDS.includes(value as StrokeSpeed)
    ? (value as StrokeSpeed)
    : fallback
}

export default defineEventHandler(async (event) => {
  const userId = await requireUserId(event)
  const body = await readBody<Partial<typeof defaults>>(event)
  const db = getDb()

  const existingRows = await db
    .select()
    .from(userSettings)
    .where(eq(userSettings.userId, userId))
    .limit(1)
  const existing = existingRows[0]
  const current = {
    ...defaults,
    ...((existing?.value as object) || {}),
  }
  const next = {
    ...current,
    ...body,
    newPerSession: Math.max(
      1,
      Math.min(50, Number(body.newPerSession ?? current.newPerSession) || 10),
    ),
    token: typeof body.token === 'string' ? body.token.trim() : current.token,
    strokeSpeed: normalizeStrokeSpeed(
      body.strokeSpeed !== undefined ? body.strokeSpeed : current.strokeSpeed,
      defaults.strokeSpeed,
    ),
  }

  const now = new Date().toISOString()
  await db
    .insert(userSettings)
    .values({ userId, value: next, updatedAt: now })
    .onConflictDoUpdate({
      target: userSettings.userId,
      set: { value: next, updatedAt: now },
    })

  return next
})
