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

    <section v-if="clue.onyomi.length" class="block">
      <h2>音読み</h2>
      <p class="kana">{{ clue.onyomi.join('　·　') }}</p>
    </section>

    <section v-if="clue.kunyomi.length" class="block">
      <h2>訓読み</h2>
      <p class="kana">{{ clue.kunyomi.join('　·　') }}</p>
    </section>

    <section v-if="clue.vocabReadings.length" class="block">
      <h2>ことば</h2>
      <ul class="vocab">
        <li v-for="(v, i) in clue.vocabReadings" :key="i" class="kana">
          {{ v }}
        </li>
      </ul>
    </section>

    <p
      v-if="!clue.onyomi.length && !clue.kunyomi.length && !clue.vocabReadings.length"
      class="empty"
    >
      No kana clues for this item.
    </p>

    <p class="hint">Practice paper に書いてください</p>
  </div>
</template>

<style scoped>
.prompt {
  text-align: center;
  padding: 1rem 0.5rem;
}
.level {
  color: #888;
  font-size: 0.85rem;
  margin: 0 0 1.25rem;
}
.block {
  margin-bottom: 1.5rem;
}
.block h2 {
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: #666;
  margin: 0 0 0.5rem;
  text-transform: none;
}
.kana {
  font-size: clamp(1.5rem, 5vw, 2rem);
  line-height: 1.6;
  margin: 0;
  font-weight: 500;
  letter-spacing: 0.04em;
}
.vocab {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}
.hint {
  margin-top: 2rem;
  color: #999;
  font-size: 0.95rem;
}
.empty {
  color: #a33;
}
</style>
