<script setup lang="ts">
import {
  curriculumFor,
  parseStudyTrack,
  type StudyTrack,
} from "~/utils/kana-curriculum";
import type { ForecastResponse } from "~/utils/types";

useHead({ title: "書き方練習" });

const route = useRoute();
const router = useRouter();
const { settings, ready: settingsReady } = useSettings();
const {
  summary,
  kanjiSorted,
  syncing,
  syncError,
  sync,
  ready: catalogReady,
} = useWkCatalog();
const db = useWritingDb();
/** Advances at the top of each local hour while this page is visible. */
const { hourKey } = useHourBoundary();

const loadError = ref<string | null>(null);
const autoSyncTried = ref(false);

const track = computed<StudyTrack>({
  get: () => parseStudyTrack(route.query.track),
  set: (t) => {
    const query = { ...route.query };
    if (t === "kanji") delete query.track;
    else query.track = t;
    router.replace({ query });
  },
});

const isKanaTrack = computed(
  () => track.value === "hiragana" || track.value === "katakana",
);

const hasCatalog = computed(() => (summary.value.kanjiCount ?? 0) > 0);

const booting = computed(() => {
  if (!settingsReady.value || !db.ready.value) return true;
  // Kanji needs catalog; kana does not.
  if (track.value === "kanji" && !catalogReady.value) return true;
  return false;
});

const loading = computed(
  () =>
    booting.value ||
    (track.value === "kanji" && syncing.value && !hasCatalog.value),
);

// hourKey keeps due counts reactive when items unlock at the hour boundary.
const reviewsDue = computed(() => {
  void hourKey.value;
  return db.reviewsDue(track.value);
});
const started = computed(() => db.startedIds(track.value));

const remainingNew = computed(() => {
  if (isKanaTrack.value) {
    const script = track.value as "hiragana" | "katakana";
    return curriculumFor(script).filter((k) => !started.value.has(k.id)).length;
  }
  return kanjiSorted.value.filter((k) => !started.value.has(k.id)).length;
});

const forecast = ref<ForecastResponse | null>(null);
const forecastLoading = ref(false);

async function loadForecast(opts?: { silent?: boolean }) {
  if (track.value === "kanji" && !settings.value.token) {
    forecast.value = null;
    return;
  }
  // Hourly refresh: keep current numbers on screen (no loading flash).
  const silent = opts?.silent === true;
  if (!silent) forecastLoading.value = true;
  try {
    forecast.value = await $fetch<ForecastResponse>(
      "/api/assignments/forecast",
      { query: { track: track.value } },
    );
  } catch (e) {
    console.warn("Failed to load review forecast", e);
    if (!silent) forecast.value = null;
  } finally {
    if (!silent) forecastLoading.value = false;
  }
}

watch(
  [
    () => db.ready.value,
    () => settings.value.token,
    () => hasCatalog.value,
    () => track.value,
    () =>
      db
        .listTrack(track.value)
        .filter((a) => a.srsStage >= 1 && a.srsStage < 9)
        .map((a) => a.availableAt ?? "")
        .join("|"),
  ],
  ([ready]) => {
    if (!ready) return;
    if (track.value === "kanji" && (!settings.value.token || !hasCatalog.value)) {
      return;
    }
    void loadForecast();
  },
  { immediate: true },
);

// At the top of each hour, refresh due counts (via hourKey) and re-fetch forecast.
watch(hourKey, (key, prev) => {
  if (!prev || key === prev) return;
  if (!db.ready.value) return;
  if (track.value === "kanji" && (!settings.value.token || !hasCatalog.value)) {
    return;
  }
  void loadForecast({ silent: true });
});

/** First graded practice today on this track. */
const completedToday = computed(() => {
  void hourKey.value; // recompute after midnight / hour ticks
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return db.listTrack(track.value).filter((a) => {
    if (!a.startedAt) return false;
    if ((a.correctCount ?? 0) + (a.incorrectCount ?? 0) <= 0) return false;
    const t = new Date(a.startedAt).getTime();
    return t >= start.getTime() && t < end.getTime();
  }).length;
});

const inProgress = computed(
  () =>
    db
      .listTrack(track.value)
      .filter(
        (a) =>
          (a.correctCount ?? 0) + (a.incorrectCount ?? 0) > 0 &&
          a.srsStage > 0 &&
          a.srsStage < 9,
      ).length,
);
const burned = computed(
  () => db.listTrack(track.value).filter((a) => a.srsStage >= 9).length,
);

const canReview = computed(() => {
  if (reviewsDue.value.length <= 0) return false;
  if (isKanaTrack.value) return true;
  return Boolean(settings.value.token) && hasCatalog.value;
});

const canNew = computed(() => {
  if (remainingNew.value <= 0) return false;
  if (isKanaTrack.value) return true;
  return Boolean(settings.value.token) && hasCatalog.value;
});

const needsToken = computed(
  () =>
    track.value === "kanji" &&
    settingsReady.value &&
    !settings.value.token &&
    !loading.value,
);

const showError = computed(() => {
  if (track.value !== "kanji") return false;
  if (loading.value || needsToken.value) return false;
  if (syncError.value && !hasCatalog.value) return true;
  if (loadError.value) return true;
  return false;
});

const errorMessage = computed(
  () =>
    loadError.value ||
    syncError.value ||
    "Something went wrong loading your data.",
);

const newButtonLabel = computed(() => {
  if (track.value === "kanji") return "New Kanji";
  if (track.value === "hiragana") return "New Hiragana";
  return "New Katakana";
});

function sessionHref(mode: "review" | "new") {
  return `/session?track=${track.value}&mode=${mode}`;
}

function setTrack(t: StudyTrack) {
  track.value = t;
}

watch(
  [
    settingsReady,
    catalogReady,
    () => settings.value.token,
    () => hasCatalog.value,
  ],
  async ([sReady, cReady, token, catalog]) => {
    if (!sReady || !cReady || !db.ready.value) return;
    if (!token || catalog || syncing.value || autoSyncTried.value) return;
    autoSyncTried.value = true;
    loadError.value = null;
    try {
      await sync(token as string);
    } catch (e) {
      loadError.value =
        e instanceof Error ? e.message : "Failed to sync catalog";
    }
  },
  { immediate: true },
);
</script>

<template>
  <div class="page">
    <AppNav />

    <div class="stack">
      <header>
        <h1>書き方練習</h1>
      </header>

      <div class="track-tabs" role="tablist" aria-label="Study track">
        <button
          type="button"
          role="tab"
          class="track-tab"
          :class="{ active: track === 'kanji' }"
          :aria-selected="track === 'kanji'"
          @click="setTrack('kanji')">
          Kanji
        </button>
        <button
          type="button"
          role="tab"
          class="track-tab"
          :class="{ active: track === 'hiragana' }"
          :aria-selected="track === 'hiragana'"
          @click="setTrack('hiragana')">
          Hiragana
        </button>
        <button
          type="button"
          role="tab"
          class="track-tab"
          :class="{ active: track === 'katakana' }"
          :aria-selected="track === 'katakana'"
          @click="setTrack('katakana')">
          Katakana
        </button>
      </div>

      <div
        v-if="loading"
        class="card loading-card"
        aria-busy="true"
        aria-live="polite">
        <div class="spinner" aria-hidden="true" />
        <p class="muted" style="margin: 0">
          {{ syncing ? "Syncing catalog from WaniKani…" : "Loading…" }}
        </p>
      </div>

      <div v-else-if="needsToken" class="card">
        <p style="margin: 0">
          Add your WaniKani API token in
          <NuxtLink to="/settings">Settings</NuxtLink> to practice kanji. Or
          switch to
          <button type="button" class="text-btn" @click="setTrack('hiragana')">
            Hiragana
          </button>
          /
          <button type="button" class="text-btn" @click="setTrack('katakana')">
            Katakana
          </button>
          — no token needed.
        </p>
      </div>

      <div v-else-if="showError" class="card">
        <p style="margin: 0; color: var(--danger)">{{ errorMessage }}</p>
        <p class="muted" style="margin: 0.5rem 0 0">
          Check your connection and token in
          <NuxtLink to="/settings">Settings</NuxtLink>, then
          <strong>Sync catalog</strong>.
        </p>
      </div>

      <template v-else>
        <div class="stat-grid">
          <div class="stat">
            <div class="n">{{ reviewsDue.length }}</div>
            <div class="l">Reviews due</div>
          </div>
          <div class="stat">
            <div class="n">{{ completedToday }}</div>
            <div class="l">Completed today</div>
          </div>
          <div class="stat">
            <div class="n">{{ inProgress }}</div>
            <div class="l">In progress</div>
          </div>
          <div class="stat">
            <div class="n">{{ remainingNew }}</div>
            <div class="l">New remaining</div>
          </div>
          <div class="stat">
            <div class="n">{{ burned }}</div>
            <div class="l">Burned</div>
          </div>
        </div>

        <div class="home-actions">
          <NuxtLink
            v-if="canReview"
            :to="sessionHref('review')"
            class="btn btn-primary btn-lg home-btn">
            Reviews
          </NuxtLink>
          <button
            v-else
            type="button"
            class="btn btn-primary btn-lg home-btn"
            disabled>
            Reviews
          </button>

          <NuxtLink
            v-if="canNew"
            :to="sessionHref('new')"
            class="btn btn-primary btn-lg home-btn">
            {{ newButtonLabel }}
          </NuxtLink>
          <button
            v-else
            type="button"
            class="btn btn-primary btn-lg home-btn"
            disabled>
            {{ newButtonLabel }}
          </button>
        </div>

        <div
          v-if="isKanaTrack || (hasCatalog && settings.token)"
          class="forecast-slot">
          <ReviewForecast :forecast="forecast" :loading="forecastLoading" />
        </div>

        <p
          v-if="track === 'kanji' && !hasCatalog && settings.token"
          class="muted catalog-hint">
          No catalog yet —
          <NuxtLink to="/settings">Settings</NuxtLink> → Sync catalog.
        </p>
      </template>
    </div>

    <AppFooter />
  </div>
</template>

<style scoped>
.track-tabs {
  display: flex;
  gap: 0.25rem;
  padding: 0.2rem;
  background: #ebe7e1;
  border-radius: 12px;
}
.track-tab {
  appearance: none;
  flex: 1;
  border: none;
  background: transparent;
  font: inherit;
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--muted);
  padding: 0.5rem 0.4rem;
  border-radius: 10px;
  cursor: pointer;
}
.track-tab.active {
  background: var(--card);
  color: var(--accent);
  box-shadow: 0 1px 2px rgb(0 0 0 / 6%);
}
.track-tab:hover:not(.active) {
  color: var(--ink);
}
.text-btn {
  appearance: none;
  border: none;
  background: none;
  padding: 0;
  font: inherit;
  color: var(--accent);
  cursor: pointer;
  text-decoration: underline;
  text-underline-offset: 2px;
}
.loading-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  min-height: 7rem;
}
.spinner {
  width: 1.75rem;
  height: 1.75rem;
  border: 2.5px solid #e6e2dc;
  border-top-color: var(--accent);
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
.home-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.75rem;
  margin-top: 0.35rem;
}
.forecast-slot {
  margin-top: 3rem;
}
.home-btn {
  text-decoration: none;
  min-width: 9rem;
  text-align: center;
}
.catalog-hint {
  margin: 0;
  text-align: center;
  font-size: 0.85rem;
}
</style>
