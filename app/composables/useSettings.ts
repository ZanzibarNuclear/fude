import type { AppSettings } from '~/utils/types'

const defaults: AppSettings = {
  token: '',
  newPerSession: 10,
  lastSyncAt: null,
  strokeSpeed: 'medium',
}

export function useSettings() {
  const settings = useState<AppSettings>('settings', () => ({ ...defaults }))
  const ready = useState('settings-ready', () => false)

  async function init() {
    try {
      const data = await $fetch<AppSettings>('/api/settings')
      settings.value = { ...defaults, ...data }
    } catch (e) {
      console.warn('Failed to load settings from Neon', e)
    } finally {
      ready.value = true
    }
  }

  async function update(partial: Partial<AppSettings>) {
    const next = { ...settings.value, ...partial }
    settings.value = next
    const saved = await $fetch<AppSettings>('/api/settings', {
      method: 'PUT',
      body: next,
    })
    settings.value = { ...defaults, ...saved }
  }

  async function reload() {
    await init()
  }

  return { settings, ready, update, reload, init }
}
