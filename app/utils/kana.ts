/** Convert katakana to hiragana; leave other chars as-is. */
export function toHiragana(input: string): string {
  return Array.from(input)
    .map((ch) => {
      const code = ch.codePointAt(0)!
      // Katakana block → hiragana
      if (code >= 0x30a1 && code <= 0x30f6) {
        return String.fromCodePoint(code - 0x60)
      }
      return ch
    })
    .join('')
}

/** Normalize a WK reading for display as a clue (hiragana, trimmed). */
export function readingClue(reading: string): string {
  return toHiragana(reading.trim())
}
