<script setup lang="ts">
export type Point = { x: number; y: number }
export type Stroke = Point[]

const props = withDefaults(
  defineProps<{
    /** Reset pad when this changes (e.g. subject id + card index). */
    resetKey?: string | number
    size?: number
    /** Show strokes only; no new drawing. */
    readonly?: boolean
  }>(),
  { size: 280, readonly: false },
)

const emit = defineEmits<{
  strokes: [strokes: Stroke[]]
}>()

const canvasRef = ref<HTMLCanvasElement | null>(null)
const strokes = ref<Stroke[]>([])
const drawing = ref(false)
let current: Stroke = []

const strokeCount = computed(() => strokes.value.length)

function cssSize() {
  return props.size
}

function setupCanvas() {
  const canvas = canvasRef.value
  if (!canvas) return
  const dpr = window.devicePixelRatio || 1
  const css = cssSize()
  canvas.width = Math.floor(css * dpr)
  canvas.height = Math.floor(css * dpr)
  canvas.style.width = `${css}px`
  canvas.style.height = `${css}px`
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  redraw()
}

function pointerPos(e: PointerEvent): Point {
  const canvas = canvasRef.value!
  const rect = canvas.getBoundingClientRect()
  return {
    x: e.clientX - rect.left,
    y: e.clientY - rect.top,
  }
}

function onPointerDown(e: PointerEvent) {
  if (props.readonly) return
  const canvas = canvasRef.value
  if (!canvas) return
  e.preventDefault()
  canvas.setPointerCapture(e.pointerId)
  drawing.value = true
  current = [pointerPos(e)]
}

function onPointerMove(e: PointerEvent) {
  if (props.readonly || !drawing.value) return
  e.preventDefault()
  current.push(pointerPos(e))
  redraw(true)
}

function onPointerUp(e: PointerEvent) {
  if (props.readonly || !drawing.value) return
  e.preventDefault()
  drawing.value = false
  if (current.length > 1) {
    strokes.value = [...strokes.value, current]
    emit('strokes', strokes.value)
  }
  current = []
  redraw()
}

function redraw(includeCurrent = false) {
  const canvas = canvasRef.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const css = cssSize()
  ctx.clearRect(0, 0, css, css)

  ctx.strokeStyle = '#e8e4de'
  ctx.lineWidth = 1
  ctx.strokeRect(0.5, 0.5, css - 1, css - 1)
  ctx.beginPath()
  ctx.moveTo(css / 2, 0)
  ctx.lineTo(css / 2, css)
  ctx.moveTo(0, css / 2)
  ctx.lineTo(css, css / 2)
  ctx.strokeStyle = '#f0ebe4'
  ctx.setLineDash([4, 4])
  ctx.stroke()
  ctx.setLineDash([])

  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#1c1b19'
  ctx.lineWidth = 3

  const all = includeCurrent && current.length ? [...strokes.value, current] : strokes.value
  for (const stroke of all) {
    if (stroke.length < 2) continue
    ctx.beginPath()
    ctx.moveTo(stroke[0].x, stroke[0].y)
    for (let i = 1; i < stroke.length; i++) {
      ctx.lineTo(stroke[i].x, stroke[i].y)
    }
    ctx.stroke()
  }
}

function clear() {
  if (props.readonly) return
  strokes.value = []
  current = []
  emit('strokes', [])
  redraw()
}

function undo() {
  if (props.readonly || !strokes.value.length) return
  strokes.value = strokes.value.slice(0, -1)
  emit('strokes', strokes.value)
  redraw()
}

function reset() {
  strokes.value = []
  current = []
  emit('strokes', [])
  redraw()
}

watch(
  () => props.resetKey,
  () => {
    nextTick(() => {
      reset()
      setupCanvas()
    })
  },
)

watch(
  () => props.readonly,
  () => nextTick(redraw),
)

onMounted(() => {
  setupCanvas()
  window.addEventListener('resize', setupCanvas)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', setupCanvas)
})

defineExpose({ clear, undo, strokeCount, strokes })
</script>

<template>
  <div class="pad" :class="{ 'is-readonly': readonly }">
    <p v-if="readonly" class="pad-label">Your writing</p>
    <canvas
      ref="canvasRef"
      class="canvas"
      :width="size"
      :height="size"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
    />
    <div v-if="!readonly" class="toolbar">
      <span class="muted">{{ strokeCount }} stroke{{ strokeCount === 1 ? '' : 's' }}</span>
      <button type="button" class="btn btn-ghost" :disabled="!strokeCount" @click="undo">
        Undo
      </button>
      <button type="button" class="btn btn-ghost" :disabled="!strokeCount" @click="clear">
        Clear
      </button>
    </div>
    <p v-if="!readonly" class="tip">Optional — stylus or finger. Paper is fine too.</p>
    <p v-else-if="!strokeCount" class="tip">No drawing this time (paper is fine).</p>
  </div>
</template>

<style scoped>
.pad {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.4rem;
}
.pad-label {
  margin: 0;
  font-size: 0.8rem;
  font-weight: 600;
  color: #666;
}
.canvas {
  display: block;
  background: #fffefb;
  border-radius: 10px;
  border: 1px solid var(--border, #e6e2dc);
  touch-action: none;
  cursor: crosshair;
  max-width: 100%;
  box-shadow: inset 0 0 0 1px rgb(0 0 0 / 2%);
}
.is-readonly .canvas {
  cursor: default;
  touch-action: auto;
}
.toolbar {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
  justify-content: center;
}
.muted {
  color: #888;
  font-size: 0.85rem;
  min-width: 5rem;
}
.tip {
  margin: 0;
  font-size: 0.75rem;
  color: #999;
  text-align: center;
}
.btn-ghost {
  padding: 0.35rem 0.75rem;
  font-size: 0.85rem;
}
</style>
