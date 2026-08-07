import type { AppSettings } from '~/utils/types'
import { getDb, loadSettings, migrateFromLocalStorage, saveSettings } from '~/utils/db'

const defaults: AppSettings = {
  token: '',
  newPerSession: 10,
  lastSyncAt: null,
}

export function useSettings() {
  const settings = useState<AppSettings>('settings', () => ({ ...defaults }))
  const ready = useState('settings-ready', () => false)

  async function init() {
    if (!import.meta.client) return
    await migrateFromLocalStorage()
    settings.value = await loadSettings()
    ready.value = true
  }

  async function update(partial: Partial<AppSettings>) {
    settings.value = { ...settings.value, ...partial }
    if (import.meta.client) {
      await saveSettings(settings.value)
    }
  }

  async function reload() {
    if (!import.meta.client) return
    settings.value = await loadSettings()
  }

  if (import.meta.client && !ready.value) {
    // Fire once per app load
    const booting = useState('settings-booting', () => false)
    if (!booting.value) {
      booting.value = true
      init().finally(() => {
        booting.value = false
      })
    }
  }

  return { settings, ready, update, reload, init }
}
