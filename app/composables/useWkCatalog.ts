import type { WkSubject } from '~/utils/types'

const API = 'https://api.wanikani.com/v2'
const REVISION = '20170710'
const CACHE_KEY = 'wk-write:catalog'

export interface Catalog {
  kanji: WkSubject[]
  vocabById: Record<string, WkSubject>
  syncedAt: string
}

async function fetchCollection(
  token: string,
  path: string,
  params: Record<string, string> = {},
): Promise<WkSubject[]> {
  const items: WkSubject[] = []
  const qs = new URLSearchParams(params)
  let url: string | null = `${API}/${path}?${qs.toString()}`

  while (url) {
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Wanikani-Revision': REVISION,
      },
    })
    if (!res.ok) {
      const body = await res.text()
      throw new Error(`WaniKani API ${res.status}: ${body}`)
    }
    const body = await res.json()
    items.push(...(body.data as WkSubject[]))
    url = body.pages?.next_url ?? null
  }
  return items
}

function loadCache(): Catalog | null {
  if (!import.meta.client) return null
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function saveCache(catalog: Catalog) {
  if (!import.meta.client) return
  localStorage.setItem(CACHE_KEY, JSON.stringify(catalog))
}

export function useWkCatalog() {
  const catalog = useState<Catalog | null>('wk-catalog', () => loadCache())
  const syncing = useState('wk-syncing', () => false)
  const syncError = useState<string | null>('wk-sync-error', () => null)

  const kanjiSorted = computed(() => {
    const list = catalog.value?.kanji ?? []
    return [...list].sort(
      (a, b) =>
        a.data.level - b.data.level ||
        (a.data.lesson_position ?? 0) - (b.data.lesson_position ?? 0) ||
        a.id - b.id,
    )
  })

  const vocabMap = computed(() => {
    const map = new Map<number, WkSubject>()
    const raw = catalog.value?.vocabById ?? {}
    for (const [id, subj] of Object.entries(raw)) {
      map.set(Number(id), subj)
    }
    return map
  })

  function getKanji(id: number): WkSubject | undefined {
    return catalog.value?.kanji.find((k) => k.id === id)
  }

  async function sync(token: string) {
    if (!token) {
      syncError.value = 'Add your WaniKani API token in Settings.'
      return
    }
    syncing.value = true
    syncError.value = null
    try {
      const [kanji, vocabulary] = await Promise.all([
        fetchCollection(token, 'subjects', {
          types: 'kanji',
          hidden: 'false',
        }),
        fetchCollection(token, 'subjects', {
          types: 'vocabulary',
          hidden: 'false',
        }),
      ])

      const vocabById: Record<string, WkSubject> = {}
      for (const v of vocabulary) {
        vocabById[String(v.id)] = v
      }

      const next: Catalog = {
        kanji: kanji.filter((k) => k.data.characters && !k.data.hidden_at),
        vocabById,
        syncedAt: new Date().toISOString(),
      }
      catalog.value = next
      saveCache(next)
    } catch (e) {
      syncError.value = e instanceof Error ? e.message : String(e)
      throw e
    } finally {
      syncing.value = false
    }
  }

  function reloadFromStorage() {
    catalog.value = loadCache()
  }

  return {
    catalog,
    kanjiSorted,
    vocabMap,
    syncing,
    syncError,
    getKanji,
    sync,
    reloadFromStorage,
  }
}
