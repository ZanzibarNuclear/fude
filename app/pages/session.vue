<script setup lang="ts">
import { buildClue, primaryMeanings } from '~/utils/clues'
import { stageName, type Grade } from '~/utils/srs'
import type { CardKind, SessionCard, WritingClue } from '~/utils/types'

useHead({ title: '書き方練習' })

const route = useRoute()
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

/** Session mode from /session?mode=review|new */
const mode = computed<CardKind>(() => {
  const m = String(route.query.mode || '')
  return m === 'new' ? 'new' : 'review'
})

const queue = ref<SessionCard[]>([])
const index = ref(0)
/** lesson only for kind=new; then prompt → reveal for write/grade */
const phase = ref<'lesson' | 'prompt' | 'reveal' | 'done'>('prompt')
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

/** "Review 3 of 11" or "New 2 of 10" */
const progressLabel = computed(() => {
  if (!queue.value.length || phase.value === 'done') return ''
  const pos = index.value + 1
  const total = queue.value.length
  const label = mode.value === 'review' ? 'Review' : 'New'
  return `${label} ${pos} of ${total}`
})

/** Stable across prompt→reveal so drawing is not wiped. */
const padKey = computed(
  () => `${current.value?.subjectId ?? ''}-${index.value}`,
)

const isWritePhase = computed(() => phase.value === 'prompt' || phase.value === 'reveal')

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

async function buildQueue(): Promise<SessionCard[]> {
  if (mode.value === 'review') {
    return shuffle(db.reviewsDue()).map((a) => ({
      kind: 'review' as const,
      subjectId: a.subjectId,
    }))
  }

  // New kanji only
  const started = db.startedIds()
  const newLimit = settings.value.newPerSession
  const cards: SessionCard[] = []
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
    cards.push({ kind: 'new', subjectId: k.id })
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
  if (c.kind === 'new') {
    phase.value = 'lesson'
    await db.startLesson(c.subjectId)
  } else {
    phase.value = 'prompt'
  }
}

async function finishLesson() {
  sessionStats.value.lessons++
  padStrokeCount.value = 0
  phase.value = 'prompt'
}

function reveal() {
  phase.value = 'reveal'
}

/**
 * Self-grade. For new items, first grade enrolls them in SRS
 * (available_at set from stage interval) so they appear in Reviews when due.
 */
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

watch(
  () => route.query.mode,
  () => {
    init()
  },
)

onMounted(() => {
  init()
})
</script>

<template>
  <div class="page">
    <nav class="nav">
      <NuxtLink to="/" class="brand" title="書き方練習">筆</NuxtLink>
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
        <h1>
          {{ mode === 'review' ? 'Reviews complete' : 'New kanji complete' }}
        </h1>
        <p class="muted">
          Good {{ sessionStats.good }} · Meh {{ sessionStats.hard }} · Repeat
          {{ sessionStats.again }}
          <template v-if="mode === 'new'"> · Lessons {{ sessionStats.lessons }}</template>
        </p>
        <p v-if="mode === 'new'" class="muted done-note">
          Graded items are in your review queue and will show under
          <strong>Reviews</strong> when their SRS timer is due.
        </p>
        <div class="row" style="justify-content: center">
          <NuxtLink to="/" class="btn btn-primary">Home</NuxtLink>
          <NuxtLink
            v-if="mode === 'new'"
            to="/session?mode=review"
            class="btn"
            style="text-decoration: none"
          >
            Do reviews
          </NuxtLink>
          <NuxtLink
            v-else
            to="/session?mode=new"
            class="btn"
            style="text-decoration: none"
          >
            Learn new
          </NuxtLink>
        </div>
      </div>
    </template>

    <template v-else-if="ready && current && kanji && clue">
      <div v-if="phase === 'lesson'" class="card stack tight">
        <p class="meta">Lesson · L{{ kanji.data.level }}</p>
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

      <div v-else-if="isWritePhase" class="card stack tight">
        <p class="meta">
          {{ current.kind === 'review' ? 'Review' : 'Practice' }}
          <template v-if="assignment && assignment.srsStage >= 1">
            · {{ stageName(assignment.srsStage) }}
          </template>
          · L{{ kanji.data.level }}
        </p>

        <PromptCard v-if="phase === 'prompt'" :clue="clue" />

        <DrawingPad
          :reset-key="padKey"
          :size="260"
          :readonly="phase === 'reveal'"
          @strokes="padStrokeCount = $event.length"
        />

        <template v-if="phase === 'prompt'">
          <button
            type="button"
            class="btn btn-primary btn-lg"
            style="align-self: center"
            @click="reveal"
          >
            Reveal
          </button>
        </template>

        <template v-else>
          <div class="compare">
            <StrokeOrderDiagram :character="characters" />
          </div>
          <p class="grade-prompt">How did your writing look?</p>
          <div class="row grade-row">
            <button type="button" class="btn btn-good btn-lg" @click="grade('good')">
              Good
            </button>
            <button type="button" class="btn btn-hard btn-lg" @click="grade('hard')">
              Meh
            </button>
            <button type="button" class="btn btn-again btn-lg" @click="grade('again')">
              Repeat
            </button>
          </div>
        </template>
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
.compare {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 0.35rem;
  border-top: 1px solid var(--border, #e6e2dc);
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
.done-note {
  margin: 0;
  font-size: 0.9rem;
  max-width: 22rem;
  margin-inline: auto;
}
</style>
