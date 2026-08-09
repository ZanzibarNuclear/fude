<script setup lang="ts">
import type { WritingClue } from '~/utils/types'

defineProps<{
  clue: WritingClue
  level?: number
}>()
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
    </div>

    <p
      v-if="!clue.onyomi.length && !clue.kunyomi.length && !clue.vocabReadings.length"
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
.kana {
  font-size: clamp(1.15rem, 3.5vw, 1.45rem);
  line-height: 1.45;
  margin: 0;
  font-weight: 500;
  letter-spacing: 0.02em;
}
.empty {
  color: #a33;
  text-align: center;
  margin: 0;
}
</style>
