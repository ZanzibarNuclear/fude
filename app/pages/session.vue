<script setup lang="ts">
import { buildClue, primaryMeanings } from "~/utils/clues";
import {
  curriculumFor,
  getKanaItem,
  parseStudyTrack,
  trackLabel,
  type KanaItem,
  type StudyTrack,
} from "~/utils/kana-curriculum";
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

const track = computed<StudyTrack>(() => parseStudyTrack(route.query.track));
const isKanaTrack = computed(
  () => track.value === "hiragana" || track.value === "katakana",
);

/** Session mode from /session?mode=review|new&track=… */
const mode = computed<CardKind>(() => {
  const m = String(route.query.mode || "");
  return m === "new" ? "new" : "review";
});

const queue = ref<SessionCard[]>([]);
const index = ref(0);
/**
 * new: lesson → practice → Done (enroll + next)
 * review: prompt → reveal → grade; hard/again → practice → Done (next or home)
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
const practiceWorkbook = ref<{ clearAll: () => void } | null>(null);

const current = computed(() => queue.value[index.value] ?? null);

const kanaItem = computed((): KanaItem | undefined => {
  if (!current.value || !isKanaTrack.value) return undefined;
  return getKanaItem(current.value.subjectId);
});

const kanji = computed(() =>
  current.value && track.value === "kanji"
    ? getKanji(current.value.subjectId)
    : undefined,
);

const characters = computed(() => {
  if (kanaItem.value) return kanaItem.value.character;
  return kanji.value?.data.characters ?? "";
});

const clue = computed<WritingClue | null>(() => {
  if (!kanji.value) return null;
  return buildClue(kanji.value, vocabMap.value);
});

const meanings = computed(() =>
  kanji.value ? primaryMeanings(kanji.value) : [],
);

const romaji = computed(() => kanaItem.value?.romaji ?? "");

/** Per card — phase must not be included so review ink survives prompt → reveal. */
const cardKey = computed(
  () => `${current.value?.subjectId ?? ""}-${index.value}`,
);
/** Fresh workbook when entering practice (new or after hard/wrong). */
const practiceKey = computed(() => `${cardKey.value}-practice`);

const isReviewWrite = computed(
  () =>
    mode.value === "review" &&
    (phase.value === "prompt" || phase.value === "reveal"),
);

/** Wider layout for workbook practice and new-mode lessons. */
const widePage = computed(
  () =>
    phase.value === "practice" ||
    (mode.value === "new" && phase.value === "lesson"),
);

const hasActiveCard = computed(() => {
  if (!current.value || !characters.value) return false;
  if (isKanaTrack.value) return Boolean(kanaItem.value);
  if (mode.value === "new") return Boolean(kanji.value);
  return Boolean(kanji.value && clue.value);
});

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
    return shuffle(db.reviewsDue(track.value)).map((a) => ({
      kind: "review" as const,
      subjectId: a.subjectId,
    }));
  }

  if (isKanaTrack.value) {
    const script = track.value as "hiragana" | "katakana";
    const started = db.startedIds(track.value);
    return curriculumFor(script)
      .filter((k) => !started.has(k.id))
      .map((k) => ({ kind: "new" as const, subjectId: k.id }));
  }

  // New kanji only — full remaining queue; quit whenever you want.
  const started = db.startedIds("kanji");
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
  // Do not enroll in SRS until practice is completed (Done).
  // Quit mid-lesson or mid-practice leaves the item as "new".
  if (c.kind === "new") {
    if (isKanaTrack.value) {
      const item = getKanaItem(c.subjectId);
      if (item) {
        await db.ensure(c.subjectId, {
          characters: item.character,
          level: item.group + 1,
          lessonPosition: item.lessonPosition,
        });
      }
    } else {
      const k = getKanji(c.subjectId);
      if (k?.data.characters) {
        await db.ensure(c.subjectId, {
          characters: k.data.characters,
          level: k.data.level,
          lessonPosition: k.data.lesson_position ?? 0,
        });
      }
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
 * Mark this item learned: enroll at Apprentice 1, due now for Reviews.
 * First review grade is the first real SRS step.
 */
async function completeLessonPractice() {
  if (!current.value) return;
  await db.grade(current.value.subjectId, "good");
  sessionStats.value.lessons++;
}

/**
 * Practice Done (both modes):
 * - new: enroll, then next lesson (or session complete)
 * - review: grade already saved; next review, or home if last
 */
async function practiceDone() {
  if (advancing.value || !current.value || phase.value !== "practice") return;
  advancing.value = true;
  try {
    if (mode.value === "new") {
      await completeLessonPractice();
    }
    index.value++;
    if (mode.value === "review" && index.value >= queue.value.length) {
      await router.push(`/?track=${track.value}`);
      return;
    }
    await showCard();
  } finally {
    advancing.value = false;
  }
}

function reveal() {
  phase.value = "reveal";
}

/**
 * Self-grade (reviews only). Writes SRS progress immediately.
 * 正解 → next due card. 大変 / ダメ → practice workbook; Done advances.
 */
async function grade(g: Grade) {
  if (!current.value || grading.value) return;
  grading.value = true;
  try {
    await db.grade(current.value.subjectId, g);
    if (g === "good") sessionStats.value.good++;
    else if (g === "hard") sessionStats.value.hard++;
    else sessionStats.value.again++;

    if (g === "good") {
      index.value++;
      await showCard();
    } else {
      padStrokeCount.value = 0;
      phase.value = "practice";
    }
  } finally {
    grading.value = false;
  }
}

function homePath() {
  return `/?track=${track.value}`;
}

function sessionPath(m: CardKind) {
  return `/session?track=${track.value}&mode=${m}`;
}

async function init() {
  error.value = "";
  ready.value = false;

  for (
    let i = 0;
    i < 50 && (!settingsReady.value || !db.ready.value);
    i++
  ) {
    await new Promise((r) => setTimeout(r, 50));
  }

  // Kanji track needs token + catalog; kana is self-contained.
  if (track.value === "kanji") {
    for (
      let i = 0;
      i < 50 && !catalogReady.value;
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
  () => [route.query.mode, route.query.track],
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
    </nav>

    <div v-if="syncing && !ready && track === 'kanji'" class="card">
      Syncing catalog into Neon…
    </div>
    <div v-else-if="error" class="card">
      <p>{{ error }}</p>
      <NuxtLink to="/settings" class="btn">Settings</NuxtLink>
    </div>

    <template v-else-if="ready && phase === 'done'">
      <div class="card stack tight" style="text-align: center">
        <h1>
          {{
            mode === "review"
              ? `${trackLabel(track)} reviews complete`
              : `New ${trackLabel(track).toLowerCase()} complete`
          }}
        </h1>
        <p class="muted">
          <template v-if="mode === 'review'">
            正解 {{ sessionStats.good }} · 大変 {{ sessionStats.hard }} · ダメ
            {{ sessionStats.again }}
          </template>
          <template v-else>
            Practiced {{ sessionStats.lessons }}
            {{ track === "kanji" ? "kanji" : "characters" }}
          </template>
        </p>
        <p v-if="mode === 'new'" class="muted done-note">
          Just-learned items are due for review now — open
          <strong>Reviews</strong> to reinforce them (plus anything else due).
        </p>
        <div class="row" style="justify-content: center">
          <NuxtLink :to="homePath()" class="btn btn-primary">Home</NuxtLink>
          <NuxtLink
            v-if="mode === 'new'"
            :to="sessionPath('review')"
            class="btn"
            style="text-decoration: none">
            Do reviews
          </NuxtLink>
          <NuxtLink
            v-else
            :to="sessionPath('new')"
            class="btn"
            style="text-decoration: none">
            Learn new
          </NuxtLink>
        </div>
      </div>
    </template>

    <template v-else-if="ready && hasActiveCard">
      <!-- Lesson: glyph + clues + stroke order + single trace -->
      <div v-if="phase === 'lesson'" class="card stack tight">
        <div class="lesson-head">
          <div class="glyph">{{ characters }}</div>
          <NuxtLink
            :to="homePath()"
            class="btn btn-again session-quit lesson-quit"
            >Quit</NuxtLink
          >
        </div>
        <PromptCard
          v-if="track === 'kanji' && clue"
          :key="`lesson-clue-${cardKey}`"
          :clue="clue"
          :meanings="meanings"
          english="open" />
        <p v-else-if="isKanaTrack" class="kana-romaji">{{ romaji }}</p>
        <div class="lesson-trace after-clues">
          <div class="lesson-trace-col">
            <p class="lesson-trace-label">Stroke order</p>
            <StrokeOrderDiagram :character="characters" />
          </div>
          <div class="lesson-trace-col">
            <p class="lesson-trace-label">Trace</p>
            <DrawingPad
              :reset-key="`lesson-${cardKey}`"
              :size="220"
              :ghost-character="characters" />
          </div>
        </div>
        <div class="row lesson-actions">
          <button
            type="button"
            class="btn btn-primary btn-lg"
            @click="goToPractice">
            Practice
          </button>
        </div>
      </div>

      <!-- Shared practice workbook -->
      <div
        v-else-if="phase === 'practice'"
        class="card stack tight practice-card">
        <div class="practice-head">
          <div class="practice-glyph">{{ characters }}</div>
        </div>
        <PracticeWorkbook
          ref="practiceWorkbook"
          :character="characters"
          :reset-key="practiceKey" />
        <div class="row practice-actions">
          <button
            type="button"
            class="btn btn-lg"
            :disabled="advancing"
            @click="practiceWorkbook?.clearAll()">
            Clear
          </button>
          <button
            type="button"
            class="btn btn-primary btn-lg"
            :disabled="advancing"
            @click="practiceDone">
            Done
          </button>
        </div>
      </div>

      <!-- Review: write then check answer beside pad -->
      <div v-else-if="isReviewWrite" class="card stack tight">
        <div class="review-toolbar">
          <NuxtLink :to="homePath()" class="btn btn-again session-quit"
            >Quit</NuxtLink
          >
        </div>
        <PromptCard
          v-if="track === 'kanji' && clue"
          :key="`review-clue-${cardKey}`"
          :clue="clue"
          :meanings="meanings"
          english="emergency" />
        <p v-else-if="isKanaTrack" class="kana-romaji review-romaji">
          {{ romaji }}
        </p>

        <div
          class="after-clues"
          :class="phase === 'reveal' ? 'review-compare' : 'review-write'">
          <div class="review-compare-col">
            <DrawingPad
              :reset-key="cardKey"
              :size="220"
              :readonly="phase === 'reveal'"
              :show-readonly-label="false"
              @strokes="padStrokeCount = $event.length" />
          </div>
          <div v-if="phase === 'reveal'" class="review-compare-col">
            <StrokeOrderDiagram :character="characters" />
          </div>
        </div>

        <button
          v-if="phase === 'prompt'"
          type="button"
          class="btn btn-primary btn-lg"
          style="align-self: center"
          @click="reveal">
          Check Answer
        </button>

        <template v-else>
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
.after-clues {
  margin-top: 2.5rem;
}
.glyph {
  font-size: clamp(3.25rem, 14vw, 5rem);
  line-height: 1.05;
  text-align: center;
  font-weight: 500;
}
.kana-romaji {
  margin: 0;
  text-align: center;
  font-size: clamp(1.15rem, 3.5vw, 1.45rem);
  font-weight: 500;
  color: var(--muted);
  letter-spacing: 0.04em;
}
.review-romaji {
  font-size: clamp(1.35rem, 4vw, 1.75rem);
  color: var(--ink);
  font-weight: 600;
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
.review-write {
  display: flex;
  justify-content: center;
}
.review-compare {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem 1.25rem;
  justify-content: center;
  align-items: flex-start;
}
.review-compare-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
  min-width: 0;
  flex: 0 1 auto;
}
.grade-row {
  justify-content: center;
  align-items: center;
  gap: 0.65rem;
  margin-top: 0.35rem;
  flex-wrap: wrap;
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
.lesson-head {
  position: relative;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  /* Room so absolute Quit does not cover the glyph on narrow screens */
  min-height: 2.5rem;
}
.session-quit {
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.4rem 0.85rem;
  font-size: 0.9rem;
}
.lesson-quit {
  position: absolute;
  top: 0;
  right: 0;
  z-index: 1;
}
.review-toolbar {
  display: flex;
  justify-content: flex-end;
  margin: -0.15rem 0 0;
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
.done-note {
  margin: 0;
  font-size: 0.9rem;
  max-width: 22rem;
  margin-inline: auto;
}
.practice-card {
  width: 100%;
}
@media (max-width: 640px) {
  .page-wide {
    width: 100%;
    padding-inline: 0.65rem;
  }
}
</style>
