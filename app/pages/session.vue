<script setup lang="ts">
import { buildClue, primaryMeanings } from '~/utils/clues'
import { stageName, type Grade } from '~/utils/srs'
import type { SessionCard, WritingClue } from '~/utils/types'


useHead({ title: '書き方練習' })

const { settings, ready: settingsReady } = useSettings()
const {
  summary,
  kanjiSorted,
  vocabMap,
  getKanji,
  sync,
  syncing,
  ready: catalogReady,
} = useWkCatalog()
const db = useWritingDb()

const queue = ref<SessionCard[]>([])
const index = ref(0)
const phase = ref<'prompt' | 'reveal' | 'lesson' | 'done'>('prompt')
const ready = ref(false)
const error = ref('')
const sessionStats = ref({ good: 0, hard: 0, again: 0, lessons: 0 })
const padStrokeCount = ref(0)

const current = computed(() => queue.value[index.value] ?? null)
const kanji = computed(() =>
  current.value ? getKanji(current.value.subjectId) : undefined,
)
const characters = computed(() => kanji.value?.data.characters ?? '')
const clue = computed<WritingClue | null>(() => {
  if (!kanji.value) return null
  return buildClue(kanji.value, vocabMap.value)
})
const meanings = computed(() => (kanji.value ? primaryMeanings(kanji.value) : []))
const assignment = computed(() =>
  current.value ? db.get(current.value.subjectId) : undefined,
)
const progressLabel = computed(() => {
  if (!queue.value.length) return ''
  return `${index.value + 1} / ${queue.value.length}`
})
const padKey = computed(
  () => `${current.value?.subjectId ?? ''}-${index.value}-${phase.value}`,
)

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

async function buildQueue() {
  const started = db.startedIds()
  const due = shuffle(db.reviewsDue())
  const cards: SessionCard[] = due.map((a) => ({
    kind: 'review',
    subjectId: a.subjectId,
  }))

  const newLimit = settings.value.newPerSession
  let added = 0
  for (const k of kanjiSorted.value) {
    if (added >= newLimit) break
    if (started.has(k.id)) continue
    if (!k.data.characters) continue
    await db.ensure(k.id, {
      characters: k.data.characters,
      level: k.data.level,
      lessonPosition: k.data.lesson_position ?? 0,
    })
    cards.push({ kind: 'lesson', subjectId: k.id })
    cards.push({ kind: 'practice', subjectId: k.id })
    added++
  }

  return cards
}

async function showCard() {
  padStrokeCount.value = 0
  const c = current.value
  if (!c) {
    phase.value = 'done'
    return
  }
  if (c.kind === 'lesson') {
    phase.value = 'lesson'
    await db.startLesson(c.subjectId)
  } else {
    phase.value = 'prompt'
  }
}

async function finishLesson() {
  sessionStats.value.lessons++
  index.value++
  await showCard()
}

function reveal() {
  phase.value = 'reveal'
}

async function grade(g: Grade) {
  if (!current.value) return
  await db.grade(current.value.subjectId, g)
  if (g === 'good') sessionStats.value.good++
  else if (g === 'hard') sessionStats.value.hard++
  else sessionStats.value.again++

  index.value++
  await showCard()
}

async function init() {
  error.value = ''
  ready.value = false

  for (let i = 0; i < 50 && (!settingsReady.value || !catalogReady.value || !db.ready.value); i++) {
    await new Promise((r) => setTimeout(r, 50))
  }

  if (!settings.value.token) {
    error.value = 'Set your API token in Settings first.'
    ready.value = true
    return
  }
  if (!summary.value.kanjiCount) {
    try {
      await sync(settings.value.token)
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to sync catalog'
      ready.value = true
      return
    }
  }

  queue.value = await buildQueue()
  index.value = 0
  sessionStats.value = { good: 0, hard: 0, again: 0, lessons: 0 }
  if (!queue.value.length) {
    phase.value = 'done'
  } else {
    await showCard()
  }
  ready.value = true
}

onMounted(() => {
  init()
})
</script>

<template>
  <div class="page">
    <nav class="nav">
      <NuxtLink to="/" class="brand">書き方練習</NuxtLink>
      <span class="muted">{{ progressLabel }}</span>
      <NuxtLink to="/">Exit</NuxtLink>
    </nav>

    <div v-if="syncing && !ready" class="card">Syncing catalog into Neon…</div>
    <div v-else-if="error" class="card">
      <p>{{ error }}</p>
      <NuxtLink to="/settings" class="btn">Settings</NuxtLink>
    </div>

    <template v-else-if="ready && phase === 'done'">
      <div class="card stack tight" style="text-align: center">
        <h1>Session complete</h1>
        <p class="muted">
          Good {{ sessionStats.good }} · Hard {{ sessionStats.hard }} · Again
          {{ sessionStats.again }} · Lessons {{ sessionStats.lessons }}
        </p>
        <div class="row" style="justify-content: center">
          <NuxtLink to="/" class="btn btn-primary">Home</NuxtLink>
          <button type="button" class="btn" @click="init">Another session</button>
        </div>
      </div>
    </template>

    <template v-else-if="ready && current && kanji && clue">
      <div v-if="phase === 'lesson'" class="card stack tight">
        <p class="meta">
          Lesson · L{{ kanji.data.level }}
        </p>
        <div class="glyph">{{ characters }}</div>
        <p v-if="meanings.length" class="meanings">{{ meanings.join(' · ') }}</p>
        <PromptCard :clue="clue" />
        <StrokeOrderDiagram :character="characters" />
        <button
          type="button"
          class="btn btn-primary btn-lg"
          style="align-self: center"
          @click="finishLesson"
        >
          Got it — practice next
        </button>
      </div>

      <div v-else-if="phase === 'prompt'" class="card stack tight">
        <p class="meta">
          {{ current.kind === 'review' ? 'Review' : 'Practice' }}
          <template v-if="assignment && assignment.srsStage >= 1">
            · {{ stageName(assignment.srsStage) }}
          </template>
          · L{{ kanji.data.level }}
        </p>
        <PromptCard :clue="clue" />
        <DrawingPad
          :reset-key="padKey"
          :size="260"
          @strokes="padStrokeCount = $event.length"
        />
        <button
          type="button"
          class="btn btn-primary btn-lg"
          style="align-self: center"
          @click="reveal"
        >
          Reveal
        </button>
      </div>

      <div v-else-if="phase === 'reveal'" class="card stack tight">
        <div class="glyph">{{ characters }}</div>
        <p v-if="meanings.length" class="meanings">{{ meanings.join(' · ') }}</p>
        <p v-if="padStrokeCount" class="muted pad-note">
          Your drawing: {{ padStrokeCount }} stroke{{ padStrokeCount === 1 ? '' : 's' }}
        </p>
        <StrokeOrderDiagram :character="characters" />
        <p class="grade-prompt">How did your writing look?</p>
        <div class="row grade-row">
          <button type="button" class="btn btn-again btn-lg" @click="grade('again')">
            Again
          </button>
          <button type="button" class="btn btn-hard btn-lg" @click="grade('hard')">
            Hard
          </button>
          <button type="button" class="btn btn-good btn-lg" @click="grade('good')">
            Good
          </button>
        </div>
      </div>
    </template>

    <AppFooter />
  </div>
</template>

<style scoped>
.stack.tight {
  gap: 0.65rem;
}
.meta {
  margin: 0;
  text-align: center;
  color: var(--muted);
  font-size: 0.85rem;
}
.glyph {
  font-size: clamp(3.25rem, 14vw, 5rem);
  line-height: 1.05;
  text-align: center;
  font-weight: 500;
}
.meanings {
  text-align: center;
  color: var(--muted);
  margin: 0;
  font-size: 0.95rem;
}
.pad-note {
  text-align: center;
  margin: 0;
  font-size: 0.85rem;
}
.grade-prompt {
  text-align: center;
  margin: 0.15rem 0 0;
  color: var(--muted);
  font-size: 0.9rem;
}
.grade-row {
  justify-content: center;
  margin-top: 0.15rem;
}
</style>
