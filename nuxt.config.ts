import fs from 'node:fs'
import dotenv from 'dotenv'

for (const envFile of ['.env.local', '.env']) {
  if (fs.existsSync(envFile)) {
    dotenv.config({ path: envFile, quiet: true, override: false })
  }
}

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  css: ['~/assets/css/main.css'],
  runtimeConfig: {
    databaseUrl: process.env.DATABASE_URL || process.env.POSTGRES_URL || '',
    betterAuthSecret: process.env.BETTER_AUTH_SECRET || '',
    betterAuthUrl: process.env.BETTER_AUTH_URL || '',
    betterAuthTrustedOrigins: process.env.BETTER_AUTH_TRUSTED_ORIGINS || '',
    resendApiKey: process.env.RESEND_API_KEY || '',
    authEmailFrom: process.env.AUTH_EMAIL_FROM || '',
  },
  app: {
    head: {
      title: '書き方練習',
      meta: [
        {
          name: 'description',
          content:
            '書き方練習 — kanji writing practice with WaniKani data and KanjiVG stroke order.',
        },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'apple-touch-icon', href: '/favicon.svg' },
      ],
    },
  },
})
