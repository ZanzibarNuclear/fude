<script setup lang="ts">
import { kanjiVgPath } from '~/utils/kanjivg'
import { STROKE_SPEED_MS, type StrokeSpeed } from '~/utils/types'

const props = defineProps<{
  character: string
}>()

const { settings } = useSettings()

const svgHost = ref<HTMLElement | null>(null)
const status = ref<'idle' | 'loading' | 'ready' | 'error'>('idle')
const errorMsg = ref('')
const strokeCount = ref(0)
const visibleThrough = ref(0)
/** False until Play / Step / All — full kanji as ghosts only; no solid strokes yet. */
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

function applyVisibility() {
  paths.forEach((p, i) => {
    if (!started.value) {
      // Whole character as ghost until Play / Step / All
      p.style.opacity = '0.12'
      p.setAttribute('stroke', '#1a1a1a')
      return
    }
    const on = i < visibleThrough.value
    // Full stroke vs ghost of remaining strokes
    p.style.opacity = on ? '1' : '0.12'
    p.setAttribute('stroke', i === visibleThrough.value - 1 ? '#c0392b' : '#1a1a1a')
  })
}

function showAll() {
  stopAnim()
  started.value = true
  visibleThrough.value = strokeCount.value
  applyVisibility()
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

function stopAnim() {
  if (animTimer != null) {
    clearTimeout(animTimer)
    animTimer = null
  }
}

function animate() {
  stopAnim()
  started.value = true
  visibleThrough.value = 0
  applyVisibility()
  let i = 0
  const delay = msPerStroke.value
  const tick = () => {
    if (i >= strokeCount.value) {
      animTimer = null
      return
    }
    i++
    visibleThrough.value = i
    applyVisibility()
    if (i < strokeCount.value) {
      animTimer = setTimeout(tick, delay)
    } else {
      animTimer = null
    }
  }
  // First stroke after a short beat so the ghost is visible, then pace per setting
  animTimer = setTimeout(tick, Math.min(200, delay))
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
  <div class="stroke">
    <div ref="svgHost" class="stroke-host" />
    <p v-if="status === 'loading'" class="muted">Loading stroke order…</p>
    <p v-else-if="status === 'error'" class="error">
      Stroke data unavailable ({{ errorMsg }}). Character: {{ character }}
    </p>
    <div v-if="status === 'ready'" class="controls">
      <button type="button" class="btn btn-ghost" @click="animate">Play</button>
      <button type="button" class="btn btn-ghost" @click="step">Step</button>
      <button type="button" class="btn btn-ghost" @click="showAll">All</button>
      <span v-if="started" class="muted">{{ visibleThrough }}/{{ strokeCount }} strokes</span>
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
  width: min(220px, 100%);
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
.controls {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  align-items: center;
  justify-content: center;
  margin-top: 0.4rem;
}
.muted {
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
