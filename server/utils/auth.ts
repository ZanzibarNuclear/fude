import { betterAuth } from 'better-auth'
import { magicLink } from 'better-auth/plugins'
import type { H3Event } from 'h3'
import pg from 'pg'
import { Resend } from 'resend'
import { normalizeDatabaseUrl } from './database-url'

type CreateAuthOptions = {
  authBaseUrl: string
  authSecret: string
  databaseUrl: string
  emailFrom: string
  resend: Resend | null
  trustedOrigins: string[]
}

let authInstance: ReturnType<typeof createAuthInstance> | null = null
let authPool: pg.Pool | null = null

function createAuthInstance({
  authBaseUrl,
  authSecret,
  databaseUrl,
  emailFrom,
  resend,
  trustedOrigins,
}: CreateAuthOptions) {
  authPool = new pg.Pool({
    connectionString: normalizeDatabaseUrl(databaseUrl),
    ssl: { rejectUnauthorized: true },
  })

  return betterAuth({
    database: authPool,
    secret: authSecret,
    baseURL: authBaseUrl,
    trustedOrigins,
    // Rolling session: default Better Auth is 7 days, which forced re-login often.
    // Cookie maxAge and DB expiresAt both use expiresIn; when the session is used
    // after updateAge, both are extended again.
    session: {
      expiresIn: 60 * 60 * 24 * 365, // 1 year
      updateAge: 60 * 60 * 24, // re-extend once per day when used
      cookieCache: {
        enabled: true,
        maxAge: 5 * 60, // short-lived signed cache of session payload (not login lifetime)
      },
    },
    plugins: [
      magicLink({
        // Magic-link email token only (not the signed-in session).
        expiresIn: 10 * 60,
        sendMagicLink: async ({ email, url }) => {
          if (!resend) {
            console.info(`[auth] Magic link for ${email}: ${url}`)
            return
          }

          await resend.emails.send({
            from: emailFrom,
            to: email,
            subject: 'Sign in to 書き方練習 (Fude)',
            text: `Sign in to 書き方練習:\n\n${url}\n\nThis link expires shortly.`,
            html: `<p>Sign in to 書き方練習:</p><p><a href="${url}">Open Fude</a></p><p>This link expires shortly.</p>`,
          })
        },
      }),
    ],
  })
}

function splitOrigins(value: unknown): string[] {
  return typeof value === 'string'
    ? value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean)
    : []
}

function localFallbackBaseUrl(): string | undefined {
  return process.env.NODE_ENV === 'production' ? undefined : 'http://localhost:3000'
}

export function getAuth(event: H3Event) {
  const config = useRuntimeConfig(event)
  const databaseUrl =
    (config.databaseUrl as string) ||
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    ''
  const authSecret = (config.betterAuthSecret as string) || process.env.BETTER_AUTH_SECRET || ''
  const authBaseUrl =
    (config.betterAuthUrl as string) ||
    process.env.BETTER_AUTH_URL ||
    localFallbackBaseUrl()

  if (!databaseUrl) {
    throw createError({
      statusCode: 503,
      statusMessage: 'DATABASE_URL is not configured.',
    })
  }
  if (!authSecret) {
    throw createError({
      statusCode: 503,
      statusMessage: 'BETTER_AUTH_SECRET is not configured.',
    })
  }
  if (!authBaseUrl) {
    throw createError({
      statusCode: 503,
      statusMessage: 'BETTER_AUTH_URL is not configured.',
    })
  }

  if (authInstance) return authInstance

  const resendKey =
    (config.resendApiKey as string) || process.env.RESEND_API_KEY || ''
  const resend = resendKey ? new Resend(resendKey) : null
  const emailFrom =
    (config.authEmailFrom as string) ||
    process.env.AUTH_EMAIL_FROM ||
    '書き方練習 <onboarding@resend.dev>'
  const trustedOrigins = [
    authBaseUrl,
    'http://127.0.0.1:3000',
    'http://localhost:3000',
    'http://127.0.0.1:3001',
    'http://localhost:3001',
    ...splitOrigins(config.betterAuthTrustedOrigins),
    ...splitOrigins(process.env.BETTER_AUTH_TRUSTED_ORIGINS),
  ].filter((origin): origin is string => Boolean(origin))

  authInstance = createAuthInstance({
    authBaseUrl,
    authSecret,
    databaseUrl,
    emailFrom,
    resend,
    trustedOrigins,
  })
  return authInstance
}
