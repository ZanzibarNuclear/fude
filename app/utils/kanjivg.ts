/** KanjiVG file names use 5-digit lowercase hex of the code point. */
export function kanjiVgPath(character: string): string {
  const cp = character.codePointAt(0)
  if (cp == null) return ''
  const hex = cp.toString(16).padStart(5, '0')
  return `https://cdn.jsdelivr.net/gh/KanjiVG/kanjivg@master/kanji/${hex}.svg`
}

export const KANJIVG_URL = 'https://kanjivg.tagaini.net/'
