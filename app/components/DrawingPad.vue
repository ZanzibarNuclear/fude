<script setup lang="ts">
import { kanjiVgPath } from '~/utils/kanjivg'

export type Point = { x: number; y: number }
export type Stroke = Point[]

const props = withDefaults(
  defineProps<{
    /** Reset pad when this changes (e.g. subject id + card index). */
    resetKey?: string | number
    size?: number
    /** Show strokes only; no new drawing. */
    readonly?: boolean
    /**
     * Optional guide character drawn as a faint full-kanji ghost under the ink
     * (KanjiVG paths, same feel as stroke-order “before Play”).
     */
    ghostCharacter?: string
    /** Override the small tip under the toolbar. */
    tip?: string
    /** Cell mode: no toolbar/tip; fills parent width. */
    compact?: boolean
  }>(),
  { size: 280, readonly: false, compact: false },
)

const emit = defineEmits<{
  strokes: [strokes: Stroke[]]
}>()

const canvasRef = ref<HTMLCanvasElement | null>(null)
const ghostHost = ref<HTMLElement | null>(null)
const strokes = ref<Stroke[]>([])
const drawing = ref(false)
let current: Stroke = []

const strokeCount = computed(() => strokes.value.length)
const showGhost = computed(() => Boolean(props.ghostCharacter?.trim()))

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

async function loadGhost() {
  const host = ghostHost.value
  if (!host) return
  host.innerHTML = ''

  const ch = props.ghostCharacter?.trim()
  if (!ch) return

  const url = kanjiVgPath(ch)
  if (!url) {
    // Fallback: plain glyph if KanjiVG path missing
    host.textContent = ch
    host.classList.add('is-text-fallback')
    return
  }

  host.classList.remove('is-text-fallback')
  try {
    const res = await fetch(url)
    if (!res.ok) throw new Error(String(res.status))
    const text = await res.text()
    const doc = new DOMParser().parseFromString(text, 'image/svg+xml')
    const src = doc.querySelector('svg')
    if (!src) throw new Error('no svg')

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    const vb = src.getAttribute('viewBox') || '0 0 109 109'
    svg.setAttribute('viewBox', vb)
    svg.setAttribute('class', 'ghost-svg')
    svg.setAttribute('aria-hidden', 'true')

    const strokeGroup = src.querySelector('[id*="StrokePaths"]')
    const ordered = strokeGroup
      ? [...strokeGroup.querySelectorAll('path')]
      : [...src.querySelectorAll('path')].filter((p) => {
          const id = p.getAttribute('id') || ''
          return !id.includes('kvg:StrokeNumbers') && p.getAttribute('d')
        })

    for (const p of ordered) {
      const np = document.createElementNS('http://www.w3.org/2000/svg', 'path')
      np.setAttribute('d', p.getAttribute('d') || '')
      np.setAttribute('fill', 'none')
      np.setAttribute('stroke', '#1a1a1a')
      np.setAttribute('stroke-width', '3')
      np.setAttribute('stroke-linecap', 'round')
      np.setAttribute('stroke-linejoin', 'round')
      np.style.opacity = '0.14'
      svg.appendChild(np)
    }

    host.appendChild(svg)
  } catch {
    host.textContent = ch
    host.classList.add('is-text-fallback')
  }
}

function pointerPos(e: PointerEvent): Point {
  const canvas = canvasRef.value!
  const rect = canvas.getBoundingClientRect()
  const css = cssSize()
  // Map display pixels → logical canvas size (surface may shrink via max-width).
  const sx = rect.width > 0 ? css / rect.width : 1
  const sy = rect.height > 0 ? css / rect.height : 1
  return {
    x: (e.clientX - rect.left) * sx,
    y: (e.clientY - rect.top) * sy,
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

  // Transparent fill so the ghost underlay shows through.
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
  // Scale ink thickness with pad size (workbook cells are smaller).
  ctx.lineWidth = Math.max(1.5, Math.min(3, css / 80))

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

watch(
  () => props.ghostCharacter,
  () => nextTick(loadGhost),
)

watch(
  () => props.size,
  () => nextTick(setupCanvas),
)

onMounted(() => {
  setupCanvas()
  loadGhost()
  window.addEventListener('resize', setupCanvas)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', setupCanvas)
})

defineExpose({ clear, undo, strokeCount, strokes })
</script>

<template>
  <div
    class="pad"
    :class="{
      'is-readonly': readonly,
      'has-ghost': showGhost,
      'is-compact': compact,
    }"
  >
    <p v-if="readonly && !compact" class="pad-label">Your writing</p>
    <div
      class="surface"
      :style="compact ? undefined : { width: `${size}px` }"
    >
      <div
        v-show="showGhost"
        ref="ghostHost"
        class="ghost"
        aria-hidden="true"
      />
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
    </div>
    <div v-if="!readonly && !compact" class="toolbar">
      <span class="muted">{{ strokeCount }} stroke{{ strokeCount === 1 ? '' : 's' }}</span>
      <button type="button" class="btn btn-ghost" :disabled="!strokeCount" @click="undo">
        Undo
      </button>
      <button type="button" class="btn btn-ghost" :disabled="!strokeCount" @click="clear">
        Clear
      </button>
    </div>
    <p v-if="!readonly && !compact" class="tip">
      {{ tip || (showGhost ? 'Trace over the ghost.' : 'Optional — stylus or finger. Paper is fine too.') }}
    </p>
    <p v-else-if="readonly && !compact && !strokeCount" class="tip">
      No drawing this time (paper is fine).
    </p>
  </div>
</template>

<style scoped>
.pad {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.4rem;
}
.pad.is-compact {
  gap: 0;
  width: 100%;
}
.pad.is-compact .surface {
  width: 100%;
  border-radius: 6px;
}
.pad.is-compact .ghost {
  padding: 3px;
}
.pad.is-compact .canvas {
  border-radius: 6px;
}
.pad-label {
  margin: 0;
  font-size: 0.8rem;
  font-weight: 600;
  color: #666;
}
.surface {
  position: relative;
  flex-shrink: 0;
  width: 100%;
  max-width: 100%;
  aspect-ratio: 1;
  background: #fffefb;
  border-radius: 10px;
  border: 1px solid var(--border, #e6e2dc);
  box-shadow: inset 0 0 0 1px rgb(0 0 0 / 2%);
  overflow: hidden;
}
.ghost {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  z-index: 0;
  padding: 6px;
  box-sizing: border-box;
}
.ghost.is-text-fallback {
  font-size: clamp(4rem, 70%, 7rem);
  font-weight: 400;
  color: rgb(28 27 25 / 14%);
  line-height: 1;
  user-select: none;
}
.ghost :deep(.ghost-svg) {
  width: 100%;
  height: 100%;
  display: block;
}
.canvas {
  position: relative;
  z-index: 1;
  display: block;
  width: 100% !important;
  height: 100% !important;
  max-width: 100%;
  background: transparent;
  border: none;
  border-radius: 10px;
  touch-action: none;
  cursor: crosshair;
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
