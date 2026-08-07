/**
 * Boot IndexedDB, migrate any old localStorage blobs, hydrate app state.
 * All WaniKani traffic remains GET-only (catalog sync).
 */
export default defineNuxtPlugin(async () => {
  const { init: initSettings } = useSettings()
  const { hydrate: hydrateWriting } = useWritingDb()
  const { hydrate: hydrateCatalog } = useWkCatalog()

  await initSettings()
  await Promise.all([hydrateWriting(), hydrateCatalog()])
})
