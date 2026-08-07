import { readingClue } from './kana'
import type { WkSubject, WritingClue } from './types'

const MAX_VOCAB_CLUES = 4

/**
 * Build writing clues: on/kun + vocab readings, all hiragana.
 * Never includes English or kanji glyphs.
 */
export function buildClue(
  kanji: WkSubject,
  vocabById: Map<number, WkSubject>,
): WritingClue {
  const readings = kanji.data.readings ?? []
  const onyomi = unique(
    readings
      .filter((r) => r.type === 'onyomi')
      .map((r) => readingClue(r.reading))
      .filter(Boolean),
  )
  const kunyomi = unique(
    readings
      .filter((r) => r.type === 'kunyomi')
      .map((r) => readingClue(r.reading))
      .filter(Boolean),
  )

  const amalgamation = kanji.data.amalgamation_subject_ids ?? []
  const level = kanji.data.level

  // Prefer vocab at same level, then nearby, then anything
  const candidates = amalgamation
    .map((id) => vocabById.get(id))
    .filter((v): v is WkSubject => Boolean(v && v.data.readings?.length))
    .map((v) => {
      const primary =
        v.data.readings!.find((r) => r.primary) ?? v.data.readings![0]
      const reading = readingClue(primary.reading)
      const levelDist = Math.abs((v.data.level ?? 99) - level)
      return { reading, levelDist, level: v.data.level }
    })
    .filter((c) => c.reading.length > 0)

  candidates.sort((a, b) => a.levelDist - b.levelDist || a.level - b.level)

  const vocabReadings = unique(candidates.map((c) => c.reading)).slice(
    0,
    MAX_VOCAB_CLUES,
  )

  return { onyomi, kunyomi, vocabReadings }
}

function unique(items: string[]): string[] {
  return [...new Set(items)]
}

export function primaryMeanings(kanji: WkSubject): string[] {
  return (kanji.data.meanings ?? [])
    .filter((m) => m.primary || m.accepted_answer)
    .map((m) => m.meaning)
}
