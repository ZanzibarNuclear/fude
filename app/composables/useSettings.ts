import type { AppSettings } from '~/utils/types'

const STORAGE_KEY = 'wk-write:settings'

const defaults: AppSettings = {
  token: '',
  newPerSession: 10,
  lastSyncAt: null,
}

function load(): AppSettings {
  if (!import.meta.client) return { ...defaults }
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...defaults }
    return { ...defaults, ...JSON.parse(raw) }
  } catch {
    return { ...defaults }
  }
}

function save(settings: AppSettings) {
  if (!import.meta.client) return
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
}

export function useSettings() {
  const settings = useState<AppSettings>('settings', () => load())

  function update(partial: Partial<AppSettings>) {
    settings.value = { ...settings.value, ...partial }
    save(settings.value)
  }

  function reload() {
    settings.value = load()
  }

  return { settings, update, reload }
}
