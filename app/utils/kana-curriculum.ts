/**
 * Hiragana / katakana writing curriculum (static — no WK API).
 *
 * Order: basic gojūon monographs (46), then dakuten / handakuten variations
 * in row order: g, z, d, b, p.
 *
 * Not included (by design for v1): yōon (きゃ…), small kana (ゃゅょっぁ…), obsolete ゐゑ.
 * ゔ/ヴ are rare; omitted unless we expand later.
 */

export type KanaScript = 'hiragana' | 'katakana'

export type StudyTrack = 'kanji' | KanaScript

export interface KanaItem {
  /** Writing-SRS subject id (namespaced; never collides with WK ids). */
  id: number
  character: string
  romaji: string
  script: KanaScript
  /** 0 = basic, 1 = dakuten/handakuten */
  group: 0 | 1
  /** Order within this script’s curriculum (0-based). */
  lessonPosition: number
}

/**
 * Offset so kana subject ids never overlap WaniKani subject ids.
 * id = KANA_ID_OFFSET + Unicode code point
 */
export const KANA_ID_OFFSET = 2_000_000

export function kanaSubjectId(character: string): number {
  const cp = character.codePointAt(0)
  if (cp == null) throw new Error(`No code point for ${character}`)
  return KANA_ID_OFFSET + cp
}

export function isKanaSubjectId(id: number): boolean {
  return id >= KANA_ID_OFFSET
}

export function codePointFromKanaId(id: number): number {
  return id - KANA_ID_OFFSET
}

export function isKanjiSubjectId(id: number): boolean {
  return id > 0 && id < KANA_ID_OFFSET
}

export function trackFromSubjectId(id: number): StudyTrack {
  if (!isKanaSubjectId(id)) return 'kanji'
  const cp = codePointFromKanaId(id)
  // Hiragana block + halfwidth forms we don't use; katakana block
  if (cp >= 0x3040 && cp <= 0x309f) return 'hiragana'
  if (cp >= 0x30a0 && cp <= 0x30ff) return 'katakana'
  return 'hiragana'
}

export function parseStudyTrack(raw: unknown): StudyTrack {
  const s = String(raw || 'kanji')
  if (s === 'hiragana' || s === 'katakana' || s === 'kanji') return s
  return 'kanji'
}

type Pair = { h: string; k: string; r: string }

/** Basic monographs (46), modern set without ゐ/ゑ. */
const BASIC: Pair[] = [
  { h: 'あ', k: 'ア', r: 'a' },
  { h: 'い', k: 'イ', r: 'i' },
  { h: 'う', k: 'ウ', r: 'u' },
  { h: 'え', k: 'エ', r: 'e' },
  { h: 'お', k: 'オ', r: 'o' },
  { h: 'か', k: 'カ', r: 'ka' },
  { h: 'き', k: 'キ', r: 'ki' },
  { h: 'く', k: 'ク', r: 'ku' },
  { h: 'け', k: 'ケ', r: 'ke' },
  { h: 'こ', k: 'コ', r: 'ko' },
  { h: 'さ', k: 'サ', r: 'sa' },
  { h: 'し', k: 'シ', r: 'shi' },
  { h: 'す', k: 'ス', r: 'su' },
  { h: 'せ', k: 'セ', r: 'se' },
  { h: 'そ', k: 'ソ', r: 'so' },
  { h: 'た', k: 'タ', r: 'ta' },
  { h: 'ち', k: 'チ', r: 'chi' },
  { h: 'つ', k: 'ツ', r: 'tsu' },
  { h: 'て', k: 'テ', r: 'te' },
  { h: 'と', k: 'ト', r: 'to' },
  { h: 'な', k: 'ナ', r: 'na' },
  { h: 'に', k: 'ニ', r: 'ni' },
  { h: 'ぬ', k: 'ヌ', r: 'nu' },
  { h: 'ね', k: 'ネ', r: 'ne' },
  { h: 'の', k: 'ノ', r: 'no' },
  { h: 'は', k: 'ハ', r: 'ha' },
  { h: 'ひ', k: 'ヒ', r: 'hi' },
  { h: 'ふ', k: 'フ', r: 'fu' },
  { h: 'へ', k: 'ヘ', r: 'he' },
  { h: 'ほ', k: 'ホ', r: 'ho' },
  { h: 'ま', k: 'マ', r: 'ma' },
  { h: 'み', k: 'ミ', r: 'mi' },
  { h: 'む', k: 'ム', r: 'mu' },
  { h: 'め', k: 'メ', r: 'me' },
  { h: 'も', k: 'モ', r: 'mo' },
  { h: 'や', k: 'ヤ', r: 'ya' },
  { h: 'ゆ', k: 'ユ', r: 'yu' },
  { h: 'よ', k: 'ヨ', r: 'yo' },
  { h: 'ら', k: 'ラ', r: 'ra' },
  { h: 'り', k: 'リ', r: 'ri' },
  { h: 'る', k: 'ル', r: 'ru' },
  { h: 'れ', k: 'レ', r: 're' },
  { h: 'ろ', k: 'ロ', r: 'ro' },
  { h: 'わ', k: 'ワ', r: 'wa' },
  { h: 'を', k: 'ヲ', r: 'wo' },
  { h: 'ん', k: 'ン', r: 'n' },
]

/** Dakuten + handakuten after basic, row order g → z → d → b → p. */
const VOICED: Pair[] = [
  { h: 'が', k: 'ガ', r: 'ga' },
  { h: 'ぎ', k: 'ギ', r: 'gi' },
  { h: 'ぐ', k: 'グ', r: 'gu' },
  { h: 'げ', k: 'ゲ', r: 'ge' },
  { h: 'ご', k: 'ゴ', r: 'go' },
  { h: 'ざ', k: 'ザ', r: 'za' },
  { h: 'じ', k: 'ジ', r: 'ji' },
  { h: 'ず', k: 'ズ', r: 'zu' },
  { h: 'ぜ', k: 'ゼ', r: 'ze' },
  { h: 'ぞ', k: 'ゾ', r: 'zo' },
  { h: 'だ', k: 'ダ', r: 'da' },
  { h: 'ぢ', k: 'ヂ', r: 'di' },
  { h: 'づ', k: 'ヅ', r: 'du' },
  { h: 'で', k: 'デ', r: 'de' },
  { h: 'ど', k: 'ド', r: 'do' },
  { h: 'ば', k: 'バ', r: 'ba' },
  { h: 'び', k: 'ビ', r: 'bi' },
  { h: 'ぶ', k: 'ブ', r: 'bu' },
  { h: 'べ', k: 'ベ', r: 'be' },
  { h: 'ぼ', k: 'ボ', r: 'bo' },
  { h: 'ぱ', k: 'パ', r: 'pa' },
  { h: 'ぴ', k: 'ピ', r: 'pi' },
  { h: 'ぷ', k: 'プ', r: 'pu' },
  { h: 'ぺ', k: 'ペ', r: 'pe' },
  { h: 'ぽ', k: 'ポ', r: 'po' },
]

function buildScript(script: KanaScript): KanaItem[] {
  const pick = (p: Pair) => (script === 'hiragana' ? p.h : p.k)
  const out: KanaItem[] = []
  let pos = 0
  for (const p of BASIC) {
    const character = pick(p)
    out.push({
      id: kanaSubjectId(character),
      character,
      romaji: p.r,
      script,
      group: 0,
      lessonPosition: pos++,
    })
  }
  for (const p of VOICED) {
    const character = pick(p)
    out.push({
      id: kanaSubjectId(character),
      character,
      romaji: p.r,
      script,
      group: 1,
      lessonPosition: pos++,
    })
  }
  return out
}

export const HIRAGANA_CURRICULUM: KanaItem[] = buildScript('hiragana')
export const KATAKANA_CURRICULUM: KanaItem[] = buildScript('katakana')

const byId = new Map<number, KanaItem>()
for (const item of [...HIRAGANA_CURRICULUM, ...KATAKANA_CURRICULUM]) {
  byId.set(item.id, item)
}

export function getKanaItem(id: number): KanaItem | undefined {
  return byId.get(id)
}

export function curriculumFor(script: KanaScript): KanaItem[] {
  return script === 'hiragana' ? HIRAGANA_CURRICULUM : KATAKANA_CURRICULUM
}

export function trackLabel(track: StudyTrack): string {
  if (track === 'kanji') return 'Kanji'
  if (track === 'hiragana') return 'Hiragana'
  return 'Katakana'
}
