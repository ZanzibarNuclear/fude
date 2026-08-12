<script setup lang="ts">
/**
 * Workbook practice layout:
 * - Stroke order (learning-page size) on the left
 * - Trace cells to the right (fixed size, wrap in the remaining width)
 * - Free practice cells below (same fixed size, wrap)
 */
defineProps<{
  character: string
  /** Bumps when the subject changes so all cells reset. */
  resetKey: string | number
}>()

/** Fixed size for trace/practice cells. */
const CELL_PX = 104
/** Stroke diagram slightly larger so the extra border reads closer to cell size. */
const STROKE_PX = Math.round(CELL_PX * 1.1)
/** Canvas buffer slightly above display size for sharpness. */
const CELL_BUF = 128

/** Fixed-size cells that wrap within available width. */
const TRACE_COUNT = 6
const FREE_COUNT = 8

const wipeKey = ref(0)

const traceIds = Array.from({ length: TRACE_COUNT }, (_, i) => i)
const freeIds = Array.from({ length: FREE_COUNT }, (_, i) => i)

function clearAll() {
  wipeKey.value++
}

defineExpose({ clearAll })
</script>

<template>
  <div class="workbook" :style="{ '--cell': `${CELL_PX}px` }">
    <div class="top">
      <div class="stroke-col">
        <p class="row-label">Stroke order</p>
        <StrokeOrderDiagram :character="character" :size="STROKE_PX" />
      </div>

      <div class="trace-col">
        <p class="row-label">Trace</p>
        <div class="cell-grid">
          <DrawingPad
            v-for="i in traceIds"
            :key="`${resetKey}-t-${i}-${wipeKey}`"
            class="cell"
            :reset-key="`${resetKey}-t-${i}-${wipeKey}`"
            :size="CELL_BUF"
            :ghost-character="character"
            compact
          />
        </div>
      </div>
    </div>

    <div class="free-section">
      <p class="row-label">Practice</p>
      <div class="cell-grid">
        <DrawingPad
          v-for="i in freeIds"
          :key="`${resetKey}-f-${i}-${wipeKey}`"
          class="cell"
          :reset-key="`${resetKey}-f-${i}-${wipeKey}`"
          :size="CELL_BUF"
          compact
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.workbook {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}
.row-label {
  margin: 0 0 0.3rem;
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--muted, #6b6560);
  letter-spacing: 0.02em;
}
.top {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem 1rem;
  align-items: flex-start;
  justify-content: flex-start;
}
.stroke-col {
  flex: 0 0 auto;
  /* ~10% larger than cells to offset the diagram’s extra border. */
  width: calc(var(--cell) * 1.1);
}
.stroke-col :deep(.stroke) {
  --stroke-size: calc(var(--cell) * 1.1);
}
/*
 * Take remaining width beside the stroke diagram so cells wrap *within*
 * this column instead of the whole Trace block dropping below.
 * Min width = one cell so we stay side-by-side whenever a single square fits.
 */
.trace-col {
  flex: 1 1 0;
  min-width: min(100%, var(--cell));
}
.free-section {
  width: 100%;
}
/* Fixed cell size; as many columns as fit; overflow wraps to the next line. */
.cell-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, var(--cell));
  gap: 0.3rem;
  width: 100%;
  justify-content: start;
}
.cell {
  width: var(--cell);
  height: var(--cell);
  flex-shrink: 0;
}
.cell :deep(.pad) {
  width: 100%;
  height: 100%;
}
.cell :deep(.surface) {
  width: 100%;
  height: 100%;
}

/* Slightly smaller fixed cells on narrow phones — still wrap, never squash to 1fr. */
@media (max-width: 420px) {
  .workbook {
    --cell: 96px;
  }
}
</style>
