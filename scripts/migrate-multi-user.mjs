/**
 * Migrate single-tenant Fude DB → multi-user.
 *
 * - Creates user_settings
 * - Adds user_id to assignments (legacy-pending for existing rows)
 * - Moves meta.settings → user_settings for legacy-pending
 * - Recreates PKs / indexes
 *
 * Does NOT create Better Auth tables — run: npm run auth:migrate
 *
 * Usage: node scripts/migrate-multi-user.mjs
 */
import { config as loadEnv } from 'dotenv'
import pg from 'pg'

loadEnv({ path: '.env.local' })
loadEnv({ path: '.env' })

function normalizeDatabaseUrl(databaseUrl) {
  try {
    const url = new URL(databaseUrl)
    if (!url.searchParams.has('uselibpqcompat')) {
      url.searchParams.set('uselibpqcompat', 'true')
    }
    return url.toString()
  } catch {
    return databaseUrl
  }
}

const LEGACY = 'legacy-pending'
const databaseUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL
if (!databaseUrl) {
  console.error('DATABASE_URL is required')
  process.exit(1)
}

const pool = new pg.Pool({
  connectionString: normalizeDatabaseUrl(databaseUrl),
  ssl: { rejectUnauthorized: true },
})

async function main() {
  const client = await pool.connect()
  try {
    await client.query('begin')

    // user_settings table
    await client.query(`
      CREATE TABLE IF NOT EXISTS user_settings (
        user_id text PRIMARY KEY,
        value jsonb NOT NULL,
        updated_at timestamptz NOT NULL
      )
    `)

    // assignments.user_id
    const col = await client.query(`
      SELECT 1 FROM information_schema.columns
      WHERE table_name = 'assignments' AND column_name = 'user_id'
    `)
    if (col.rowCount === 0) {
      console.log('Adding assignments.user_id…')
      await client.query(`ALTER TABLE assignments ADD COLUMN user_id text`)
      await client.query(
        `UPDATE assignments SET user_id = $1 WHERE user_id IS NULL`,
        [LEGACY],
      )
      await client.query(
        `ALTER TABLE assignments ALTER COLUMN user_id SET NOT NULL`,
      )

      // Drop old PK and add composite
      await client.query(`
        ALTER TABLE assignments DROP CONSTRAINT IF EXISTS assignments_pkey
      `)
      await client.query(`
        ALTER TABLE assignments
        ADD PRIMARY KEY (user_id, subject_id)
      `)
    } else {
      console.log('assignments.user_id already present')
      await client.query(
        `UPDATE assignments SET user_id = $1 WHERE user_id IS NULL OR user_id = ''`,
        [LEGACY],
      )
    }

    await client.query(`
      CREATE INDEX IF NOT EXISTS assignments_user_available_idx
      ON assignments (user_id, available_at)
      WHERE srs_stage >= 1 AND srs_stage < 9
    `)

    // Move global meta settings → user_settings legacy
    const settings = await client.query(
      `SELECT value FROM meta WHERE key = 'settings' LIMIT 1`,
    )
    if (settings.rowCount > 0) {
      const legacySettings = await client.query(
        `SELECT 1 FROM user_settings WHERE user_id = $1`,
        [LEGACY],
      )
      if (legacySettings.rowCount === 0) {
        console.log('Copying meta.settings → user_settings (legacy-pending)…')
        await client.query(
          `INSERT INTO user_settings (user_id, value, updated_at)
           VALUES ($1, $2, now())
           ON CONFLICT (user_id) DO NOTHING`,
          [LEGACY, settings.rows[0].value],
        )
      }
    }

    await client.query('commit')
    console.log('Multi-user schema migration complete.')
    console.log(
      'Next: npm run auth:migrate  then sign in as LEGACY_OWNER_EMAIL to claim progress.',
    )
  } catch (e) {
    await client.query('rollback')
    console.error(e)
    process.exitCode = 1
  } finally {
    client.release()
    await pool.end()
  }
}

main()
