/**
 * Better Auth config for CLI migrations (`npm run auth:migrate`).
 * Runtime uses server/utils/auth.ts via getAuth(event).
 */
import { betterAuth } from 'better-auth'
import { magicLink } from 'better-auth/plugins'
import pg from 'pg'
import { config as loadEnv } from 'dotenv'
import { normalizeDatabaseUrl } from '../server/utils/database-url'

loadEnv({ path: '.env.local' })
loadEnv({ path: '.env' })

const databaseUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL
const authSecret = process.env.BETTER_AUTH_SECRET
const authBaseUrl =
  process.env.BETTER_AUTH_URL ||
  (process.env.NODE_ENV === 'production' ? undefined : 'http://localhost:3000')

if (!databaseUrl) {
  throw new Error('DATABASE_URL is required for Better Auth. Check .env / .env.local.')
}
if (!authSecret) {
  throw new Error('BETTER_AUTH_SECRET is required for Better Auth. Check .env / .env.local.')
}

const authPool = new pg.Pool({
  connectionString: normalizeDatabaseUrl(databaseUrl),
  ssl: { rejectUnauthorized: true },
})

export const auth = betterAuth({
  database: authPool,
  secret: authSecret,
  baseURL: authBaseUrl,
  trustedOrigins: [
    authBaseUrl,
    'http://127.0.0.1:3000',
    'http://localhost:3000',
  ].filter((o): o is string => Boolean(o)),
  // Keep in sync with server/utils/auth.ts (runtime source of truth).
  session: {
    expiresIn: 60 * 60 * 24 * 365, // 1 year
    updateAge: 60 * 60 * 24, // re-extend once per day when used
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60,
    },
  },
  plugins: [
    magicLink({
      expiresIn: 10 * 60,
      sendMagicLink: async ({ email, url }) => {
        console.info(`[auth CLI] Magic link for ${email}: ${url}`)
      },
    }),
  ],
})
