<script setup lang="ts">
import { kanjiVgPath } from '~/utils/kanjivg'
import { STROKE_SPEED_MS, type StrokeSpeed } from '~/utils/types'

const props = withDefaults(
  defineProps<{
    character: string
    /** Display width of the square stroke host (px). Default matches learning page. */
    size?: number
  }>(),
  { size: 220 },
)

const { settings } = useSettings()

const svgHost = ref<HTMLElement | null>(null)
const status = ref<'idle' | 'loading' | 'ready' | 'error'>('idle')
const errorMsg = ref('')
const strokeCount = ref(0)
const visibleThrough = ref(0)
/** False until Play / Step — full kanji as ghosts only; no solid strokes yet. */
const started = ref(false)
let paths: SVGPathElement[] = []

const msPerStroke = computed(() => {
  const speed = (settings.value.strokeSpeed ?? 'medium') as StrokeSpeed
  return STROKE_SPEED_MS[speed] ?? STROKE_SPEED_MS.medium
})

async function load() {
  status.value = 'loading'
  errorMsg.value = ''
  paths = []
  started.value = false
  stopAnim()
  if (svgHost.value) svgHost.value.innerHTML = ''

  const url = kanjiVgPath(props.character)
  if (!url) {
    status.value = 'error'
    errorMsg.value = 'No character'
    return
  }

  try {
    const res = await fetch(url)
    if (!res.ok) throw new Error(`KanjiVG ${res.status}`)
    const text = await res.text()
    const doc = new DOMParser().parseFromString(text, 'image/svg+xml')
    const src = doc.querySelector('svg')
    if (!src) throw new Error('Invalid SVG')

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    const vb = src.getAttribute('viewBox') || '0 0 109 109'
    svg.setAttribute('viewBox', vb)
    svg.setAttribute('class', 'kvg-svg')
    svg.setAttribute('aria-label', `Stroke order for ${props.character}`)

    // Copy paths in document order (KanjiVG stroke order)
    const srcPaths = [...src.querySelectorAll('path')].filter((p) => {
      const id = p.getAttribute('id') || ''
      // Skip non-stroke decorative paths when possible
      return !id.includes('kvg:StrokeNumbers') && p.getAttribute('d')
    })

    // Prefer paths under StrokePaths group
    const strokeGroup = src.querySelector('[id*="StrokePaths"]')
    const ordered = strokeGroup
      ? [...strokeGroup.querySelectorAll('path')]
      : srcPaths

    ordered.forEach((p, i) => {
      const np = document.createElementNS('http://www.w3.org/2000/svg', 'path')
      np.setAttribute('d', p.getAttribute('d') || '')
      np.setAttribute('data-stroke', String(i))
      np.setAttribute('fill', 'none')
      np.setAttribute('stroke', '#1a1a1a')
      np.setAttribute('stroke-width', '3')
      np.setAttribute('stroke-linecap', 'round')
      np.setAttribute('stroke-linejoin', 'round')
      svg.appendChild(np)
      paths.push(np)
    })

    // Guide box
    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
    rect.setAttribute('x', '1')
    rect.setAttribute('y', '1')
    rect.setAttribute('width', '107')
    rect.setAttribute('height', '107')
    rect.setAttribute('fill', 'none')
    rect.setAttribute('stroke', '#ddd')
    rect.setAttribute('stroke-width', '2')
    svg.insertBefore(rect, svg.firstChild)

    svgHost.value?.appendChild(svg)
    strokeCount.value = paths.length
    visibleThrough.value = 0
    applyVisibility()
    status.value = 'ready'
    // Auto-play when lesson / practice / review reveal first shows the diagram
    if (paths.length > 0) {
      animate()
    }
  } catch (e) {
    status.value = 'error'
    errorMsg.value = e instanceof Error ? e.message : String(e)
  }
}

function clearDrawStyles(p: SVGPathElement) {
  p.style.strokeDasharray = ''
  p.style.strokeDashoffset = ''
  p.style.transition = 'none'
}

/** Snap strokes to a discrete visibility state (no in-path drawing). */
function applyVisibility() {
  paths.forEach((p, i) => {
    clearDrawStyles(p)
    if (!started.value) {
      // Whole character as ghost until Play / Step
      p.style.opacity = '0.12'
      p.setAttribute('stroke', '#1a1a1a')
      return
    }
    const on = i < visibleThrough.value
    // Full stroke vs ghost of remaining strokes
    p.style.opacity = on ? '1' : '0.12'
    p.setAttribute(
      'stroke',
      i === visibleThrough.value - 1 ? '#c0392b' : '#1a1a1a',
    )
  })
}

/**
 * Draw one stroke from start → end via stroke-dashoffset so direction is visible.
 * Returns false if the animation generation was cancelled mid-draw.
 */
function drawStrokeAlongPath(
  path: SVGPathElement,
  durationMs: number,
  gen: number,
): Promise<boolean> {
  const length = path.getTotalLength()
  if (!Number.isFinite(length) || length <= 0) {
    path.style.opacity = '1'
    return Promise.resolve(gen === animGen)
  }

  clearDrawStyles(path)
  path.style.opacity = '1'
  path.setAttribute('stroke', '#c0392b')
  path.style.strokeDasharray = `${length}`
  path.style.strokeDashoffset = `${length}`
  // Force layout so the browser registers the “hidden” dash state before we animate.
  void path.getBoundingClientRect()
  path.style.transition = `stroke-dashoffset ${durationMs}ms linear`
  path.style.strokeDashoffset = '0'

  return wait(durationMs, gen)
}

function step() {
  stopAnim()
  started.value = true
  if (visibleThrough.value < strokeCount.value) {
    visibleThrough.value++
  } else {
    // Loop: empty again but still in "started" so ghosts show, then first stroke
    visibleThrough.value = 1
  }
  applyVisibility()
}

let animTimer: ReturnType<typeof setTimeout> | null = null
/** Bumped on cancel so in-flight async animation steps bail out. */
let animGen = 0

function stopAnim() {
  animGen++
  if (animTimer != null) {
    clearTimeout(animTimer)
    animTimer = null
  }
  for (const p of paths) clearDrawStyles(p)
}

function wait(ms: number, gen: number): Promise<boolean> {
  return new Promise((resolve) => {
    animTimer = setTimeout(() => {
      animTimer = null
      resolve(gen === animGen)
    }, ms)
  })
}

async function animate() {
  stopAnim()
  const gen = animGen
  started.value = true
  visibleThrough.value = 0
  applyVisibility()

  const duration = msPerStroke.value
  // Brief beat so the full ghost is readable before the first stroke draws.
  if (!(await wait(Math.min(250, duration), gen))) return

  for (let i = 0; i < paths.length; i++) {
    if (gen !== animGen) return

    // Completed strokes: solid black (previous highlight clears).
    for (let j = 0; j < i; j++) {
      const prev = paths[j]
      if (!prev) continue
      clearDrawStyles(prev)
      prev.style.opacity = '1'
      prev.setAttribute('stroke', '#1a1a1a')
    }
    // Upcoming strokes stay ghosted.
    for (let j = i + 1; j < paths.length; j++) {
      const next = paths[j]
      if (!next) continue
      clearDrawStyles(next)
      next.style.opacity = '0.12'
      next.setAttribute('stroke', '#1a1a1a')
    }

    visibleThrough.value = i + 1
    const path = paths[i]
    if (!path) continue
    if (!(await drawStrokeAlongPath(path, duration, gen))) return

    // Leave the just-finished stroke solid (still highlighted as current).
    clearDrawStyles(path)
    path.style.opacity = '1'
    path.setAttribute('stroke', '#c0392b')
  }
}

onBeforeUnmount(() => stopAnim())

watch(
  () => props.character,
  () => {
    nextTick(load)
  },
  { immediate: true },
)
</script>

<template>
  <div class="stroke" :style="{ '--stroke-size': `${size}px` }">
    <div ref="svgHost" class="stroke-host" />
    <p v-if="status === 'loading'" class="status-msg">Loading stroke order…</p>
    <p v-else-if="status === 'error'" class="error">
      Stroke data unavailable ({{ errorMsg }}). Character: {{ character }}
    </p>
    <div v-if="status === 'ready'" class="footer">
      <span class="stroke-count">
        {{ visibleThrough }}/{{ strokeCount }} stroke{{
          strokeCount === 1 ? "" : "s"
        }}
      </span>
      <div class="controls">
        <button
          type="button"
          class="icon-btn"
          aria-label="Play stroke animation"
          title="Play"
          @click="animate"
        >
          <!-- play -->
          <svg
            viewBox="0 0 24 24"
            width="14"
            height="14"
            aria-hidden="true"
            focusable="false"
          >
            <path fill="currentColor" d="M8 5v14l11-7z" />
          </svg>
        </button>
        <button
          type="button"
          class="icon-btn"
          aria-label="Step one stroke"
          title="Step"
          @click="step"
        >
          <!-- step forward one -->
          <svg
            viewBox="0 0 24 24"
            width="14"
            height="14"
            aria-hidden="true"
            focusable="false"
          >
            <path fill="currentColor" d="M6 5v14l8.5-7L6 5zm10 0h2v14h-2V5z" />
          </svg>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.stroke {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.stroke-host {
  width: min(var(--stroke-size, 220px), 100%);
  aspect-ratio: 1;
  margin: 0 auto;
  background: #fafafa;
  border-radius: 10px;
  border: 1px solid #e8e8e8;
  padding: 6px;
  box-sizing: border-box;
}
.stroke-host :deep(.kvg-svg) {
  width: 100%;
  height: auto;
  display: block;
}
.footer {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.3rem;
  margin-top: 0.4rem;
  width: 100%;
}
/* Match DrawingPad toolbar stroke count */
.stroke-count {
  color: #888;
  font-size: 0.85rem;
  min-width: 5rem;
  text-align: center;
}
.controls {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  align-items: center;
  justify-content: center;
}
.icon-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.85rem;
  height: 1.85rem;
  padding: 0;
  border: 1px solid var(--border, #e6e2dc);
  border-radius: 999px;
  background: var(--card, #fff);
  color: var(--muted, #6b6560);
  cursor: pointer;
  line-height: 0;
}
.icon-btn:hover {
  border-color: #ccc;
  color: var(--ink, #1c1b19);
  background: #fafafa;
}
.status-msg {
  color: #666;
  font-size: 0.9rem;
  text-align: center;
}
.error {
  color: #a33;
  text-align: center;
  font-size: 0.9rem;
}
</style>
