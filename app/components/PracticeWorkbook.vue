<script setup lang="ts">
/**
 * Workbook practice layout:
 * - Stroke order (learning-page size) upper left
 * - 2 rows of ghost trace cells to the right
 * - 2 rows × 5 empty practice cells below
 */
defineProps<{
  character: string
  /** Bumps when the subject changes so all cells reset. */
  resetKey: string | number
}>()

/** Match StrokeOrderDiagram host (~220px); half → ~110, use ~100–104. */
const CELL_PX = 104
/** Canvas buffer slightly above display size for sharpness. */
const CELL_BUF = 128

/** 2 rows × 5 cols beside the stroke diagram. */
const TRACE_COLS = 5
const TRACE_ROWS = 2
const TRACE_COUNT = TRACE_COLS * TRACE_ROWS

/** Empty practice: fixed 2×5 so layout stays balanced. */
const FREE_COLS = 5
const FREE_ROWS = 2
const FREE_COUNT = FREE_COLS * FREE_ROWS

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
        <StrokeOrderDiagram :character="character" />
      </div>

      <div class="trace-col">
        <p class="row-label">Trace</p>
        <div
          class="trace-grid"
          :style="{
            gridTemplateColumns: `repeat(${TRACE_COLS}, var(--cell))`,
            gridTemplateRows: `repeat(${TRACE_ROWS}, var(--cell))`,
          }"
        >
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
      <div
        class="free-grid"
        :style="{
          gridTemplateColumns: `repeat(${FREE_COLS}, var(--cell))`,
          gridTemplateRows: `repeat(${FREE_ROWS}, var(--cell))`,
        }"
      >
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
  /* StrokeOrderDiagram host is min(220px, 100%) */
  width: min(220px, 100%);
}
.trace-col {
  flex: 1 1 auto;
  min-width: 0;
}
.trace-grid {
  display: grid;
  gap: 0.3rem;
  width: max-content;
  max-width: 100%;
}
.free-section {
  width: 100%;
}
.free-grid {
  display: grid;
  gap: 0.3rem;
  width: max-content;
  max-width: 100%;
}
.cell {
  width: var(--cell);
  height: var(--cell);
  min-width: 0;
}
.cell :deep(.pad) {
  width: 100%;
  height: 100%;
}
.cell :deep(.surface) {
  width: 100%;
  height: 100%;
}

@media (max-width: 720px) {
  .workbook {
    --cell: 92px;
  }
  .trace-grid {
    /* Let grid shrink to available width on narrow screens */
    width: 100%;
    grid-template-columns: repeat(5, minmax(0, 1fr)) !important;
    grid-template-rows: repeat(2, auto) !important;
  }
  .trace-grid .cell {
    width: 100%;
    height: auto;
    aspect-ratio: 1;
  }
  .free-grid {
    width: 100%;
    grid-template-columns: repeat(5, minmax(0, 1fr)) !important;
    grid-template-rows: repeat(2, auto) !important;
  }
  .free-grid .cell {
    width: 100%;
    height: auto;
    aspect-ratio: 1;
  }
}
</style>
