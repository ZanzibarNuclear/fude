import { neon } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-http'
import * as schema from '../db/schema'

/**
 * Lazy Neon + Drizzle client (safe at build time when DATABASE_URL is unset).
 * Uses HTTP driver — works on Vercel serverless.
 */
export function getDb() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL
  if (!url) {
    throw new Error(
      'DATABASE_URL is not set. Create a Neon database and add the connection string to .env',
    )
  }
  const sql = neon(url)
  return drizzle(sql, { schema })
}

export { schema }
