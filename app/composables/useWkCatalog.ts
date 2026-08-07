import type { WkSubject } from '~/utils/types'
import {
  getCatalogMeta,
  getDb,
  migrateFromLocalStorage,
  slimKanji,
  slimVocab,
  type KanjiRow,
  type VocabRow,
} from '~/utils/db'

const API = 'https://api.wanikani.com/v2'
const REVISION = '20170710'

export interface CatalogSummary {
  kanjiCount: number
  vocabCount: number
  syncedAt: string | null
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

/** Adapt slim DB rows to the WkSubject shape the rest of the app expects. */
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
    summary.value.syncedAt
      ? {
          kanji: kanjiRows.value.map(kanjiToSubject),
          vocabById: Object.fromEntries(
            Object.entries(vocabById.value).map(([id, row]) => [id, vocabToSubject(row)]),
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
    if (!import.meta.client) return
    await migrateFromLocalStorage()
    const db = getDb()
    const [kanji, vocab, meta] = await Promise.all([
      db.kanji.toArray(),
      db.vocab.toArray(),
      getCatalogMeta(),
    ])
    kanjiRows.value = kanji
    const vmap: Record<string, VocabRow> = {}
    for (const v of vocab) vmap[String(v.id)] = v
    vocabById.value = vmap
    summary.value = {
      kanjiCount: meta.kanjiCount,
      vocabCount: vocab.length,
      syncedAt: meta.syncedAt,
    }
    ready.value = true
  }

  if (import.meta.client && !ready.value) {
    const booting = useState('wk-catalog-booting', () => false)
    if (!booting.value) {
      booting.value = true
      hydrate().finally(() => {
        booting.value = false
      })
    }
  }

  /**
   * Read-only pull from WaniKani API, slim, store in IndexedDB.
   * Never writes progress or reviews back to WaniKani.
   */
  async function sync(token: string) {
    if (!token) {
      syncError.value = 'Add your WaniKani API token in Settings.'
      return
    }
    syncing.value = true
    syncError.value = null
    try {
      const [kanjiRaw, vocabularyRaw] = await Promise.all([
        fetchCollection(token, 'subjects', {
          types: 'kanji',
          hidden: 'false',
        }),
        fetchCollection(token, 'subjects', {
          types: 'vocabulary',
          hidden: 'false',
        }),
      ])

      const kanji = kanjiRaw
        .map(slimKanji)
        .filter((k): k is NonNullable<typeof k> => k != null)
      const vocab = vocabularyRaw
        .map(slimVocab)
        .filter((v): v is NonNullable<typeof v> => v != null)

      const syncedAt = new Date().toISOString()
      const db = getDb()
      await db.transaction('rw', db.kanji, db.vocab, db.meta, async () => {
        await db.kanji.clear()
        await db.vocab.clear()
        await db.kanji.bulkPut(kanji)
        await db.vocab.bulkPut(vocab)
        await db.meta.put({ key: 'catalogSyncedAt', value: syncedAt })
      })

      // Drop any leftover localStorage catalog from older builds
      localStorage.removeItem('wk-write:catalog')

      kanjiRows.value = kanji
      const vmap: Record<string, VocabRow> = {}
      for (const v of vocab) vmap[String(v.id)] = v
      vocabById.value = vmap
      summary.value = {
        kanjiCount: kanji.length,
        vocabCount: vocab.length,
        syncedAt,
      }
      ready.value = true
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      syncError.value =
        msg.includes('QuotaExceeded') || msg.includes('quota')
          ? 'Browser storage quota exceeded while saving the catalog locally (not a WaniKani write). Try re-syncing after this update uses IndexedDB.'
          : msg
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
