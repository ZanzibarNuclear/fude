<script setup lang="ts">
import { buildClue, primaryMeanings } from "~/utils/clues";
import { type Grade } from "~/utils/srs";
import type { CardKind, SessionCard, WritingClue } from "~/utils/types";

useHead({ title: "書き方練習" });

const route = useRoute();
const router = useRouter();
const { settings, ready: settingsReady } = useSettings();
const {
  summary,
  kanjiSorted,
  vocabMap,
  getKanji,
  sync,
  syncing,
  ready: catalogReady,
} = useWkCatalog();
const db = useWritingDb();

/** Session mode from /session?mode=review|new */
const mode = computed<CardKind>(() => {
  const m = String(route.query.mode || "");
  return m === "new" ? "new" : "review";
});

const queue = ref<SessionCard[]>([]);
const index = ref(0);
/**
 * new: lesson → practice (workbook, no grade)
 * review: prompt → reveal (clue + grade)
 */
const phase = ref<"lesson" | "practice" | "prompt" | "reveal" | "done">(
  "prompt",
);
const ready = ref(false);
const error = ref("");
const sessionStats = ref({ good: 0, hard: 0, again: 0, lessons: 0 });
const padStrokeCount = ref(0);
const advancing = ref(false);
/** True while review grade is saving to the DB and the next card loads. */
const grading = ref(false);
const workbookRef = ref<{ clearAll: () => void } | null>(null);

function clearWorkbook() {
  workbookRef.value?.clearAll();
}

const current = computed(() => queue.value[index.value] ?? null);
const kanji = computed(() =>
  current.value ? getKanji(current.value.subjectId) : undefined,
);
const characters = computed(() => kanji.value?.data.characters ?? "");
const clue = computed<WritingClue | null>(() => {
  if (!kanji.value) return null;
  return buildClue(kanji.value, vocabMap.value);
});
const meanings = computed(() =>
  kanji.value ? primaryMeanings(kanji.value) : [],
);

/** Stable across a card so drawing is not wiped mid-card. */
const padKey = computed(
  () => `${current.value?.subjectId ?? ""}-${index.value}`,
);

const isReviewWrite = computed(
  () =>
    mode.value === "review" &&
    (phase.value === "prompt" || phase.value === "reveal"),
);

/** Wider layout for workbook practice (and new-mode lessons). */
const widePage = computed(
  () =>
    mode.value === "new" &&
    (phase.value === "practice" || phase.value === "lesson"),
);

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

async function buildQueue(): Promise<SessionCard[]> {
  if (mode.value === "review") {
    return shuffle(db.reviewsDue()).map((a) => ({
      kind: "review" as const,
      subjectId: a.subjectId,
    }));
  }

  // New kanji only — full remaining queue; quit whenever you want.
  const started = db.startedIds();
  return kanjiSorted.value
    .filter((k) => !started.has(k.id) && k.data.characters)
    .map((k) => ({ kind: "new" as const, subjectId: k.id }));
}

async function showCard() {
  padStrokeCount.value = 0;
  const c = current.value;
  if (!c) {
    phase.value = "done";
    return;
  }
  // Do not enroll in SRS until practice is completed (Next / Finish).
  // Quit mid-lesson or mid-practice leaves the item as "new".
  if (c.kind === "new") {
    const k = getKanji(c.subjectId);
    if (k?.data.characters) {
      await db.ensure(c.subjectId, {
        characters: k.data.characters,
        level: k.data.level,
        lessonPosition: k.data.lesson_position ?? 0,
      });
    }
    phase.value = "lesson";
  } else {
    phase.value = "prompt";
  }
}

/** Lesson → workbook practice (still not enrolled). */
function goToPractice() {
  padStrokeCount.value = 0;
  phase.value = "practice";
}

/**
 * Mark this new kanji learned: enroll at Apprentice 1, due now for Reviews.
 * Does not advance SRS further — first review is the first real grade.
 * Quit before this leaves the item as new.
 */
async function completeLessonPractice() {
  if (!current.value) return;
  await db.grade(current.value.subjectId, "good");
  sessionStats.value.lessons++;
}

/** Next kanji in the learn queue (completes current). */
async function practiceNext() {
  if (advancing.value || !current.value) return;
  advancing.value = true;
  try {
    await completeLessonPractice();
    index.value++;
    await showCard();
  } finally {
    advancing.value = false;
  }
}

/** Complete current kanji and end the learn session → home. */
async function practiceFinish() {
  if (advancing.value || !current.value) return;
  advancing.value = true;
  try {
    await completeLessonPractice();
    await router.push("/");
  } finally {
    advancing.value = false;
  }
}

function reveal() {
  phase.value = "reveal";
}

/**
 * Self-grade (reviews only). Writes SRS progress to the database, then loads
 * the next due card (or done). Later grades use normal SRS intervals.
 */
async function grade(g: Grade) {
  if (!current.value || grading.value) return;
  grading.value = true;
  try {
    await db.grade(current.value.subjectId, g);
    if (g === "good") sessionStats.value.good++;
    else if (g === "hard") sessionStats.value.hard++;
    else sessionStats.value.again++;

    index.value++;
    await showCard();
  } finally {
    grading.value = false;
  }
}

async function init() {
  error.value = "";
  ready.value = false;

  for (
    let i = 0;
    i < 50 && (!settingsReady.value || !catalogReady.value || !db.ready.value);
    i++
  ) {
    await new Promise((r) => setTimeout(r, 50));
  }

  if (!settings.value.token) {
    error.value = "Set your API token in Settings first.";
    ready.value = true;
    return;
  }
  if (!summary.value.kanjiCount) {
    try {
      await sync(settings.value.token);
    } catch (e) {
      error.value = e instanceof Error ? e.message : "Failed to sync catalog";
      ready.value = true;
      return;
    }
  }

  queue.value = await buildQueue();
  index.value = 0;
  sessionStats.value = { good: 0, hard: 0, again: 0, lessons: 0 };
  if (!queue.value.length) {
    phase.value = "done";
  } else {
    await showCard();
  }
  ready.value = true;
}

watch(
  () => route.query.mode,
  () => {
    init();
  },
);

onMounted(() => {
  init();
});
</script>

<template>
  <div class="page" :class="{ 'page-wide': widePage }">
    <nav class="nav">
      <NuxtLink to="/" class="brand" title="書き方練習">筆</NuxtLink>
      <NuxtLink to="/" class="nav-quit">Quit</NuxtLink>
    </nav>

    <div v-if="syncing && !ready" class="card">Syncing catalog into Neon…</div>
    <div v-else-if="error" class="card">
      <p>{{ error }}</p>
      <NuxtLink to="/settings" class="btn">Settings</NuxtLink>
    </div>

    <template v-else-if="ready && phase === 'done'">
      <div class="card stack tight" style="text-align: center">
        <h1>
          {{ mode === "review" ? "Reviews complete" : "New kanji complete" }}
        </h1>
        <p class="muted">
          <template v-if="mode === 'review'">
            正解 {{ sessionStats.good }} · 大変 {{ sessionStats.hard }} · ダメ
            {{ sessionStats.again }}
          </template>
          <template v-else>
            Practiced {{ sessionStats.lessons }} kanji
          </template>
        </p>
        <p v-if="mode === 'new'" class="muted done-note">
          Just-learned items are due for review now — open
          <strong>Reviews</strong> to reinforce them (plus anything else due).
        </p>
        <div class="row" style="justify-content: center">
          <NuxtLink to="/" class="btn btn-primary">Home</NuxtLink>
          <NuxtLink
            v-if="mode === 'new'"
            to="/session?mode=review"
            class="btn"
            style="text-decoration: none">
            Do reviews
          </NuxtLink>
          <NuxtLink
            v-else
            to="/session?mode=new"
            class="btn"
            style="text-decoration: none">
            Learn new
          </NuxtLink>
        </div>
      </div>
    </template>

    <template v-else-if="ready && current && kanji && (clue || mode === 'new')">
      <!-- Lesson: glyph, readings + English, stroke order + single trace -->
      <div v-if="phase === 'lesson'" class="card stack tight">
        <div class="glyph">{{ characters }}</div>
        <PromptCard
          v-if="clue"
          :key="`lesson-clue-${padKey}`"
          :clue="clue"
          :meanings="meanings"
          english="open" />
        <div class="lesson-trace after-clues">
          <div class="lesson-trace-col">
            <p class="lesson-trace-label">Stroke order</p>
            <StrokeOrderDiagram :character="characters" />
          </div>
          <div class="lesson-trace-col">
            <p class="lesson-trace-label">Trace</p>
            <DrawingPad
              :reset-key="`lesson-${padKey}`"
              :size="220"
              :ghost-character="characters"
              tip="Trace the ghost — match the stroke order." />
          </div>
        </div>
        <div class="row lesson-actions">
          <button
            type="button"
            class="btn btn-primary btn-lg"
            @click="goToPractice">
            Practice
          </button>
          <NuxtLink to="/" class="btn btn-again btn-lg lesson-quit"
            >Quit</NuxtLink
          >
        </div>
      </div>

      <!-- New-kanji practice: workbook, no readings, no grade -->
      <div
        v-else-if="phase === 'practice'"
        class="card stack tight practice-card">
        <div class="practice-head">
          <p class="meta">
            Practice · L{{ kanji.data.level }}
            <template v-if="queue.length > 1">
              · {{ index + 1 }}/{{ queue.length }}
            </template>
          </p>
          <div class="practice-glyph">{{ characters }}</div>
        </div>
        <PracticeWorkbook
          ref="workbookRef"
          :character="characters"
          :reset-key="padKey" />
        <div class="row practice-actions">
          <button
            type="button"
            class="btn btn-lg"
            :disabled="advancing"
            @click="clearWorkbook">
            Clear
          </button>
          <button
            type="button"
            class="btn btn-primary btn-lg"
            :disabled="advancing"
            @click="practiceNext">
            Next
          </button>
          <button
            type="button"
            class="btn btn-lg"
            :disabled="advancing"
            @click="practiceFinish">
            Finish
          </button>
        </div>
        <p class="tip-muted">
          Clear wipes the squares for another round. Next learns this kanji and
          continues. Finish learns it and returns home. Quit leaves it
          unlearned.
        </p>
      </div>

      <!-- Review: clue → write → reveal → grade -->
      <div v-else-if="isReviewWrite" class="card stack tight">
        <PromptCard
          v-if="phase === 'prompt' && clue"
          :key="`review-clue-${padKey}`"
          :clue="clue"
          :meanings="meanings"
          english="emergency" />

        <DrawingPad
          class="after-clues"
          :reset-key="padKey"
          :size="260"
          :readonly="phase === 'reveal'"
          @strokes="padStrokeCount = $event.length" />

        <template v-if="phase === 'prompt'">
          <button
            type="button"
            class="btn btn-primary btn-lg"
            style="align-self: center"
            @click="reveal">
            Reveal
          </button>
        </template>

        <template v-else>
          <div class="compare">
            <div class="glyph glyph-reveal">{{ characters }}</div>
            <p v-if="meanings.length" class="meanings">
              {{ meanings.join(" · ") }}
            </p>
            <StrokeOrderDiagram :character="characters" />
          </div>
          <div
            v-if="grading"
            class="grade-busy"
            aria-live="polite"
            aria-busy="true">
            <div class="spinner" aria-hidden="true" />
            <span class="muted">Saving…</span>
          </div>
          <div v-else class="row grade-row">
            <button
              type="button"
              class="btn btn-good btn-lg"
              @click="grade('good')">
              正解
            </button>
            <button
              type="button"
              class="btn btn-hard btn-lg"
              @click="grade('hard')">
              大変
            </button>
            <button
              type="button"
              class="btn btn-again btn-lg"
              @click="grade('again')">
              ダメ
            </button>
          </div>
        </template>
      </div>
    </template>

    <AppFooter />
  </div>
</template>

<style scoped>
.page-wide {
  max-width: none;
  width: 80%;
  margin-inline: auto;
  padding-inline: 1rem;
}
.stack.tight {
  gap: 0.65rem;
}
/* Extra space between clue/meaning block and writing / stroke tools */
.after-clues {
  margin-top: 2.5rem;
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
.practice-head {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.15rem;
}
.practice-glyph {
  font-size: clamp(1.5rem, 4vw, 2rem);
  line-height: 1.1;
  text-align: center;
  font-weight: 500;
  margin: 0;
}
.meanings {
  text-align: center;
  color: var(--muted);
  margin: 0;
  font-size: 0.95rem;
}
.glyph-reveal {
  font-size: clamp(2.5rem, 12vw, 3.75rem);
  margin-bottom: 0.15rem;
}
.compare {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
  padding-top: 0.35rem;
  border-top: 1px solid var(--border, #e6e2dc);
}
.grade-row {
  justify-content: center;
  margin-top: 0.35rem;
}
.grade-busy {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.65rem;
  min-height: 3rem;
  margin-top: 0.35rem;
}
.spinner {
  width: 1.5rem;
  height: 1.5rem;
  border: 2.5px solid #e6e2dc;
  border-top-color: var(--accent);
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
  flex-shrink: 0;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
.lesson-actions,
.practice-actions {
  justify-content: center;
  margin-top: 0.25rem;
}
.practice-actions {
  position: sticky;
  bottom: 0;
  z-index: 5;
  margin: 0.35rem -0.25rem 0;
  padding: 0.55rem 0.5rem 0.35rem;
  background: linear-gradient(
    to top,
    var(--card, #fff) 70%,
    rgb(255 255 255 / 92%)
  );
  border-top: 1px solid var(--border, #e6e2dc);
}
.lesson-trace {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem 1.25rem;
  justify-content: center;
  align-items: flex-start;
}
.lesson-trace-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
  min-width: 0;
  flex: 1 1 12rem;
  max-width: 16rem;
}
.lesson-trace-label {
  margin: 0;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--muted);
  letter-spacing: 0.02em;
}
.lesson-quit {
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.nav-quit {
  margin-left: auto;
}
.done-note {
  margin: 0;
  font-size: 0.9rem;
  max-width: 22rem;
  margin-inline: auto;
}
.practice-card {
  width: 100%;
}
.tip-muted {
  margin: 0;
  text-align: center;
  font-size: 0.72rem;
  color: #999;
  max-width: 28rem;
  margin-inline: auto;
}
@media (max-width: 640px) {
  .page-wide {
    width: 100%;
    padding-inline: 0.65rem;
  }
}
</style>
