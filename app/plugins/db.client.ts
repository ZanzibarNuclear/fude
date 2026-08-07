/**
 * Hydrate app state from Neon via Nitro API routes.
 */
export default defineNuxtPlugin(async () => {
  const { init: initSettings } = useSettings()
  const { hydrate: hydrateWriting } = useWritingDb()
  const { hydrate: hydrateCatalog } = useWkCatalog()

  await initSettings()
  await Promise.all([hydrateWriting(), hydrateCatalog()])
})
