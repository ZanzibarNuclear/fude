<script setup lang="ts">
import type { ForecastResponse } from "~/utils/types";

useHead({ title: "書き方練習" });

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

const loadError = ref<string | null>(null);
const autoSyncTried = ref(false);

const hasCatalog = computed(() => (summary.value.kanjiCount ?? 0) > 0);

const booting = computed(
  () => !settingsReady.value || !catalogReady.value || !db.ready.value,
);

const loading = computed(
  () => booting.value || (syncing.value && !hasCatalog.value),
);

const reviewsDue = computed(() => db.reviewsDue());
const started = computed(() => db.startedIds());
const remainingNew = computed(
  () => kanjiSorted.value.filter((k) => !started.value.has(k.id)).length,
);

const forecast = ref<ForecastResponse | null>(null);
const forecastLoading = ref(false);

async function loadForecast() {
  if (!settings.value.token) {
    forecast.value = null;
    return;
  }
  forecastLoading.value = true;
  try {
    forecast.value = await $fetch<ForecastResponse>(
      "/api/assignments/forecast",
    );
  } catch (e) {
    console.warn("Failed to load review forecast", e);
    forecast.value = null;
  } finally {
    forecastLoading.value = false;
  }
}

// Reload when catalog is ready, and whenever due schedules change (after grades).
watch(
  [
    () => db.ready.value,
    () => settings.value.token,
    () => hasCatalog.value,
    () =>
      db
        .list()
        .filter((a) => a.srsStage >= 1 && a.srsStage < 9)
        .map((a) => a.availableAt ?? "")
        .join("|"),
  ],
  ([ready, token, catalog]) => {
    if (!ready || !token || !catalog) return;
    void loadForecast();
  },
  { immediate: true },
);

/** First graded practice today (startedAt set on first grade). */
const completedToday = computed(() => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return db.list().filter((a) => {
    if (!a.startedAt) return false;
    if ((a.correctCount ?? 0) + (a.incorrectCount ?? 0) <= 0) return false;
    const t = new Date(a.startedAt).getTime();
    return t >= start.getTime() && t < end.getTime();
  }).length;
});
const inProgress = computed(
  () =>
    db
      .list()
      .filter(
        (a) =>
          (a.correctCount ?? 0) + (a.incorrectCount ?? 0) > 0 &&
          a.srsStage > 0 &&
          a.srsStage < 9,
      ).length,
);
const burned = computed(() => db.list().filter((a) => a.srsStage >= 9).length);

const canReview = computed(
  () =>
    Boolean(settings.value.token) &&
    hasCatalog.value &&
    reviewsDue.value.length > 0,
);
const canNew = computed(
  () =>
    Boolean(settings.value.token) && hasCatalog.value && remainingNew.value > 0,
);

const needsToken = computed(
  () => settingsReady.value && !settings.value.token && !loading.value,
);

const showError = computed(() => {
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
    <nav class="nav">
      <NuxtLink to="/" class="brand" title="書き方練習">筆</NuxtLink>
      <NuxtLink to="/">Home</NuxtLink>
      <NuxtLink to="/settings">Settings</NuxtLink>
    </nav>

    <div class="stack">
      <header>
        <h1>書き方練習</h1>
      </header>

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
          <NuxtLink to="/settings">Settings</NuxtLink> to get started.
        </p>
      </div>

      <div v-else-if="showError" class="card">
        <p style="margin: 0; color: var(--danger)">{{ errorMessage }}</p>
        <p class="muted" style="margin: 0.5rem 0 0">
          Check your connection and token in
          <NuxtLink to="/settings">Settings</NuxtLink>, then use
          <strong>Save &amp; sync catalog</strong>.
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
            to="/session?mode=review"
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
            to="/session?mode=new"
            class="btn btn-primary btn-lg home-btn">
            New Kanji
          </NuxtLink>
          <button
            v-else
            type="button"
            class="btn btn-primary btn-lg home-btn"
            disabled>
            New Kanji
          </button>
        </div>

        <div v-if="hasCatalog && settings.token" class="forecast-slot">
          <ReviewForecast :forecast="forecast" :loading="forecastLoading" />
        </div>

        <p v-if="!hasCatalog && settings.token" class="muted catalog-hint">
          No catalog yet —
          <NuxtLink to="/settings">Settings</NuxtLink> → Save &amp; sync
          catalog.
        </p>
      </template>
    </div>

    <AppFooter />
  </div>
</template>

<style scoped>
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
