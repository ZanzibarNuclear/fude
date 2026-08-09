<script setup lang="ts">
import type { WritingClue } from '~/utils/types'

const props = withDefaults(
  defineProps<{
    clue: WritingClue
    level?: number
    /** English meanings from the WK kanji catalog (already in Neon). */
    meanings?: string[]
    /**
     * How to show English:
     * - emergency: label always visible; value is a one-shot reveal button
     * - open: always show meanings (lesson orientation)
     * - off: never show the English row
     */
    english?: 'emergency' | 'open' | 'off'
  }>(),
  {
    meanings: () => [],
    english: 'off',
  },
)

/** One-shot reveal for emergency mode (no hide). */
const englishRevealed = ref(props.english === 'open')

watch(
  () => [props.meanings?.join('|'), props.english] as const,
  () => {
    englishRevealed.value = props.english === 'open'
  },
)

const hasMeanings = computed(() => (props.meanings?.length ?? 0) > 0)
const showEnglishRow = computed(
  () => props.english !== 'off' && hasMeanings.value,
)
const showMeaningsText = computed(
  () =>
    showEnglishRow.value &&
    (props.english === 'open' || englishRevealed.value),
)
const showRevealButton = computed(
  () =>
    showEnglishRow.value &&
    props.english === 'emergency' &&
    !englishRevealed.value,
)

function revealEnglish() {
  englishRevealed.value = true
}
</script>

<template>
  <div class="prompt">
    <p v-if="level" class="level">レベル {{ level }}</p>

    <div class="rows">
      <div v-if="clue.onyomi.length" class="row-clue">
        <span class="label">音読み</span>
        <span class="kana">{{ clue.onyomi.join('、') }}</span>
      </div>
      <div v-if="clue.kunyomi.length" class="row-clue">
        <span class="label">訓読み</span>
        <span class="kana">{{ clue.kunyomi.join('、') }}</span>
      </div>
      <div v-if="clue.vocabReadings.length" class="row-clue">
        <span class="label">言葉</span>
        <span class="kana">{{ clue.vocabReadings.join('、') }}</span>
      </div>

      <div v-if="showEnglishRow" class="row-clue english-row">
        <span class="label">Meaning</span>
        <span v-if="showMeaningsText" class="meanings-text">{{
          meanings.join(' · ')
        }}</span>
        <button
          v-else-if="showRevealButton"
          type="button"
          class="english-reveal"
          @click="revealEnglish"
        >
          Reveal
        </button>
      </div>
    </div>

    <p
      v-if="
        !clue.onyomi.length &&
        !clue.kunyomi.length &&
        !clue.vocabReadings.length &&
        !showEnglishRow
      "
      class="empty"
    >
      No kana clues for this item.
    </p>
  </div>
</template>

<style scoped>
.prompt {
  text-align: left;
  padding: 0.15rem 0;
}
.level {
  color: #888;
  font-size: 0.8rem;
  margin: 0 0 0.5rem;
  text-align: center;
}
.rows {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}
.row-clue {
  display: grid;
  grid-template-columns: 5.5rem 1fr;
  gap: 0.5rem 0.85rem;
  align-items: baseline;
}
.label {
  font-size: clamp(1.15rem, 3.5vw, 1.45rem);
  font-weight: 600;
  color: #4a4540;
  letter-spacing: 0.04em;
  line-height: 1.45;
}
.kana,
.meanings-text {
  font-size: clamp(1.15rem, 3.5vw, 1.45rem);
  line-height: 1.45;
  margin: 0;
  font-weight: 500;
  letter-spacing: 0.02em;
}
.english-row .label {
  font-size: clamp(0.95rem, 2.8vw, 1.15rem);
  color: var(--muted, #6b6560);
}
.meanings-text {
  font-size: clamp(1rem, 3vw, 1.25rem);
  color: var(--muted, #6b6560);
  font-weight: 500;
}
.english-reveal {
  appearance: none;
  justify-self: start;
  border: 1px dashed var(--border, #e6e2dc);
  background: transparent;
  color: var(--muted, #6b6560);
  font: inherit;
  font-size: 0.8rem;
  padding: 0.2rem 0.65rem;
  border-radius: 999px;
  cursor: pointer;
  line-height: 1.3;
}
.english-reveal:hover {
  border-color: #ccc;
  color: var(--ink, #1c1b19);
  background: #faf9f7;
}
.empty {
  color: #a33;
  text-align: center;
  margin: 0;
}
</style>
