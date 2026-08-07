const API = 'https://api.wanikani.com/v2'
const REVISION = '20170710'

interface WkSubject {
  id: number
  object: string
  data: {
    level: number
    characters: string | null
    meanings?: { meaning: string; primary: boolean; accepted_answer: boolean }[]
    readings?: {
      reading: string
      primary: boolean
      accepted_answer: boolean
      type?: string
    }[]
    lesson_position?: number
    amalgamation_subject_ids?: number[]
    hidden_at?: string | null
  }
}

export async function fetchWkCollection(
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
      throw createError({
        statusCode: res.status,
        statusMessage: `WaniKani API ${res.status}: ${body}`,
      })
    }
    const body = await res.json()
    items.push(...(body.data as WkSubject[]))
    url = body.pages?.next_url ?? null
  }
  return items
}

export function slimKanji(s: WkSubject) {
  const chars = s.data.characters
  if (!chars || s.data.hidden_at) return null
  return {
    id: s.id,
    level: s.data.level,
    lessonPosition: s.data.lesson_position ?? 0,
    characters: chars,
    meanings: (s.data.meanings ?? []).map((m) => ({
      meaning: m.meaning,
      primary: m.primary,
      accepted_answer: m.accepted_answer,
    })),
    readings: (s.data.readings ?? []).map((r) => ({
      reading: r.reading,
      primary: r.primary,
      accepted_answer: r.accepted_answer,
      type: r.type,
    })),
    amalgamationSubjectIds: s.data.amalgamation_subject_ids ?? [],
  }
}

export function slimVocab(s: WkSubject) {
  if (s.data.hidden_at) return null
  const readings = s.data.readings ?? []
  if (!readings.length) return null
  return {
    id: s.id,
    level: s.data.level,
    readings: readings.map((r) => ({
      reading: r.reading,
      primary: r.primary,
      accepted_answer: r.accepted_answer,
    })),
  }
}
