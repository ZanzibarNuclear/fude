// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  css: ['~/assets/css/main.css'],
  runtimeConfig: {
    // Server-only. Set DATABASE_URL in .env (Neon connection string).
    databaseUrl: '',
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


