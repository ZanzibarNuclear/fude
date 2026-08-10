import { sql } from 'drizzle-orm'
import { requireUserId } from '../../utils/session'

/** Hours covered by the upcoming-review forecast window. */
const FORECAST_HOURS = 48

/** Must stay in sync with app/utils/kana-curriculum.ts KANA_ID_OFFSET. */
const KANA_ID_OFFSET = 2_000_000

export type ForecastHourBucket = {
  hour: string
  count: number
}

export type ForecastResponse = {
  from: string
  until: string
  hours: ForecastHourBucket[]
  total: number
}

/**
 * Upcoming reviews for the signed-in user, grouped by hour (next 48h).
 * Optional ?track=kanji|hiragana|katakana scopes subject_id ranges.
 */
export default defineEventHandler(async (event): Promise<ForecastResponse> => {
  const userId = await requireUserId(event)
  const db = getDb()
  const now = new Date()
  const until = new Date(now.getTime() + FORECAST_HOURS * 60 * 60 * 1000)
  const track = String(getQuery(event).track || 'kanji')

  let idFilter = sql`subject_id < ${KANA_ID_OFFSET}`
  if (track === 'hiragana') {
    idFilter = sql`subject_id >= ${KANA_ID_OFFSET + 0x3040} AND subject_id <= ${KANA_ID_OFFSET + 0x309f}`
  } else if (track === 'katakana') {
    idFilter = sql`subject_id >= ${KANA_ID_OFFSET + 0x30a0} AND subject_id <= ${KANA_ID_OFFSET + 0x30ff}`
  }

  const rows = await db.execute<{ hour: string; count: number }>(sql`
    SELECT
      (date_trunc('hour', available_at) AT TIME ZONE 'UTC')::text AS hour,
      count(*)::int AS count
    FROM assignments
    WHERE user_id = ${userId}
      AND srs_stage >= 1
      AND srs_stage < 9
      AND available_at IS NOT NULL
      AND available_at > ${now.toISOString()}::timestamptz
      AND available_at < ${until.toISOString()}::timestamptz
      AND ${idFilter}
    GROUP BY 1
    ORDER BY 1
  `)

  const list = Array.isArray(rows)
    ? rows
    : ((rows as { rows?: { hour: string; count: number }[] }).rows ?? [])

  const hours: ForecastHourBucket[] = list.map((r) => {
    const raw = String(r.hour).trim()
    const iso = raw.includes('T') ? raw : raw.replace(' ', 'T')
    const withZ =
      iso.endsWith('Z') || /[+-]\d{2}(:\d{2})?$/.test(iso) ? iso : `${iso}Z`
    return {
      hour: new Date(withZ).toISOString(),
      count: Number(r.count) || 0,
    }
  })

  const total = hours.reduce((sum, h) => sum + h.count, 0)

  return {
    from: now.toISOString(),
    until: until.toISOString(),
    hours,
    total,
  }
})
