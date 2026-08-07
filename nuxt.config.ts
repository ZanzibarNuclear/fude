// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  css: ['~/assets/css/main.css'],
  app: {
    head: {
      title: 'Kanji Writing Practice',
      meta: [
        {
          name: 'description',
          content:
            'Paper-and-pencil kanji writing practice with WaniKani data and KanjiVG stroke order.',
        },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      ],
    },
  },
})
