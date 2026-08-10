import { sql } from 'drizzle-orm'

/** Hours covered by the upcoming-review forecast window. */
const FORECAST_HOURS = 48

export type ForecastHourBucket = {
  /** ISO start of the hour (UTC). */
  hour: string
  count: number
}

export type ForecastResponse = {
  /** Exclusive lower bound: only reviews with available_at > now (already-due are on home stats). */
  from: string
  /** Exclusive upper bound: now + 48h. */
  until: string
  /** Hour buckets in the window; zero-count hours omitted for a small payload. */
  hours: ForecastHourBucket[]
  total: number
}

/** Must stay in sync with app/utils/kana-curriculum.ts KANA_ID_OFFSET. */
const KANA_ID_OFFSET = 2_000_000

/**
 * Upcoming reviews grouped by hour for the next 48 hours.
 *
 * Uses the partial index on assignments(available_at) WHERE srs_stage 1..8,
 * and aggregates in Postgres so the client never scans full assignment rows.
 *
 * Optional ?track=kanji|hiragana|katakana scopes subject_id ranges.
 */
export default defineEventHandler(async (event): Promise<ForecastResponse> => {
  const db = getDb()
  const now = new Date()
  const until = new Date(now.getTime() + FORECAST_HOURS * 60 * 60 * 1000)
  const track = String(getQuery(event).track || 'kanji')

  // subject_id filters for parallel tracks (WK ids vs kana unicode + offset)
  let idFilter = sql`subject_id < ${KANA_ID_OFFSET}`
  if (track === 'hiragana') {
    // U+3040–U+309F
    idFilter = sql`subject_id >= ${KANA_ID_OFFSET + 0x3040} AND subject_id <= ${KANA_ID_OFFSET + 0x309f}`
  } else if (track === 'katakana') {
    // U+30A0–U+30FF
    idFilter = sql`subject_id >= ${KANA_ID_OFFSET + 0x30a0} AND subject_id <= ${KANA_ID_OFFSET + 0x30ff}`
  }

  // date_trunc on timestamptz yields timestamptz; cast to text for a stable ISO-ish value.
  const rows = await db.execute<{ hour: string; count: number }>(sql`
    SELECT
      (date_trunc('hour', available_at) AT TIME ZONE 'UTC')::text AS hour,
      count(*)::int AS count
    FROM assignments
    WHERE srs_stage >= 1
      AND srs_stage < 9
      AND available_at IS NOT NULL
      AND available_at > ${now.toISOString()}::timestamptz
      AND available_at < ${until.toISOString()}::timestamptz
      AND ${idFilter}
    GROUP BY 1
    ORDER BY 1
  `)

  // neon-http returns { rows }; some drivers return a bare array.
  const list = Array.isArray(rows)
    ? rows
    : ((rows as { rows?: { hour: string; count: number }[] }).rows ?? [])

  const hours: ForecastHourBucket[] = list.map((r) => {
    // AT TIME ZONE 'UTC' yields timestamp-without-tz text like "2026-08-09 03:00:00".
    const raw = String(r.hour).trim()
    const iso = raw.includes('T')
      ? raw
      : raw.replace(' ', 'T')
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
