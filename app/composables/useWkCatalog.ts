import type { WkSubject } from '~/utils/types'

export interface KanjiRow {
  id: number
  level: number
  lessonPosition: number
  characters: string
  meanings: WkSubject['data']['meanings']
  readings: NonNullable<WkSubject['data']['readings']>
  amalgamationSubjectIds: number[]
}

export interface VocabRow {
  id: number
  level: number
  readings: NonNullable<WkSubject['data']['readings']>
}

export interface CatalogSummary {
  kanjiCount: number
  vocabCount: number
  syncedAt: string | null
}

export function kanjiToSubject(row: KanjiRow): WkSubject {
  return {
    id: row.id,
    object: 'kanji',
    data: {
      level: row.level,
      characters: row.characters,
      slug: row.characters,
      meanings: row.meanings,
      readings: row.readings,
      lesson_position: row.lessonPosition,
      amalgamation_subject_ids: row.amalgamationSubjectIds,
    },
  }
}

export function vocabToSubject(row: VocabRow): WkSubject {
  return {
    id: row.id,
    object: 'vocabulary',
    data: {
      level: row.level,
      characters: null,
      slug: String(row.id),
      meanings: [],
      readings: row.readings,
    },
  }
}

export function useWkCatalog() {
  const kanjiRows = useState<KanjiRow[]>('wk-kanji-rows', () => [])
  const vocabById = useState<Record<string, VocabRow>>('wk-vocab-rows', () => ({}))
  const summary = useState<CatalogSummary>('wk-catalog-summary', () => ({
    kanjiCount: 0,
    vocabCount: 0,
    syncedAt: null,
  }))
  const ready = useState('wk-catalog-ready', () => false)
  const syncing = useState('wk-syncing', () => false)
  const syncError = useState<string | null>('wk-sync-error', () => null)

  const catalog = computed(() =>
    summary.value.syncedAt || summary.value.kanjiCount
      ? {
          kanji: kanjiRows.value.map(kanjiToSubject),
          vocabById: Object.fromEntries(
            Object.entries(vocabById.value).map(([id, row]) => [
              id,
              vocabToSubject(row),
            ]),
          ),
          syncedAt: summary.value.syncedAt,
        }
      : null,
  )

  const kanjiSorted = computed(() =>
    [...kanjiRows.value]
      .sort(
        (a, b) =>
          a.level - b.level || a.lessonPosition - b.lessonPosition || a.id - b.id,
      )
      .map(kanjiToSubject),
  )

  const vocabMap = computed(() => {
    const map = new Map<number, WkSubject>()
    for (const [id, row] of Object.entries(vocabById.value)) {
      map.set(Number(id), vocabToSubject(row))
    }
    return map
  })

  function getKanji(id: number): WkSubject | undefined {
    const row = kanjiRows.value.find((k) => k.id === id)
    return row ? kanjiToSubject(row) : undefined
  }

  async function hydrate() {
    try {
      const data = await $fetch<{
        kanji: KanjiRow[]
        vocab: VocabRow[]
        syncedAt: string | null
        kanjiCount: number
        vocabCount: number
      }>('/api/catalog')
      kanjiRows.value = data.kanji
      const vmap: Record<string, VocabRow> = {}
      for (const v of data.vocab) vmap[String(v.id)] = v
      vocabById.value = vmap
      summary.value = {
        kanjiCount: data.kanjiCount,
        vocabCount: data.vocabCount,
        syncedAt: data.syncedAt,
      }
    } catch (e) {
      console.warn('Failed to load catalog from Neon', e)
    } finally {
      ready.value = true
    }
  }

  /**
   * Server pulls from WaniKani (GET only) and stores slim rows in Neon.
   */
  async function sync(token: string) {
    if (!token) {
      syncError.value = 'Add your WaniKani API token in Settings.'
      return
    }
    syncing.value = true
    syncError.value = null
    try {
      const result = await $fetch<{
        kanjiCount: number
        vocabCount: number
        syncedAt: string
      }>('/api/catalog/sync', {
        method: 'POST',
        body: { token },
        // Full catalog sync can take a while
        timeout: 300_000,
      })
      summary.value = {
        kanjiCount: result.kanjiCount,
        vocabCount: result.vocabCount,
        syncedAt: result.syncedAt,
      }
      // Reload full rows into memory
      await hydrate()
    } catch (e: unknown) {
      const msg =
        e && typeof e === 'object' && 'data' in e
          ? String((e as { data?: { message?: string; statusMessage?: string } }).data?.statusMessage ||
              (e as { data?: { message?: string } }).data?.message ||
              e)
          : e instanceof Error
            ? e.message
            : String(e)
      syncError.value = msg
      throw e
    } finally {
      syncing.value = false
    }
  }

  return {
    catalog,
    summary,
    kanjiSorted,
    vocabMap,
    syncing,
    syncError,
    ready,
    getKanji,
    sync,
    hydrate,
  }
}
