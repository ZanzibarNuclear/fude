<script setup lang="ts">
useHead({ title: '書き方練習' })

const { settings, ready: settingsReady } = useSettings()
const { catalog, summary, kanjiSorted, syncing, syncError, sync, ready: catalogReady } =
  useWkCatalog()
const db = useWritingDb()

const reviewsDue = computed(() => db.reviewsDue())
const started = computed(() => db.startedIds())
const remainingNew = computed(() =>
  kanjiSorted.value.filter((k) => !started.value.has(k.id)).length,
)
const inProgress = computed(() =>
  db.list().filter((a) => a.startedAt && a.srsStage > 0 && a.srsStage < 9).length,
)
const burned = computed(() => db.list().filter((a) => a.srsStage >= 9).length)

const nextNew = computed(() => {
  const k = kanjiSorted.value.find((x) => !started.value.has(x.id))
  return k ? `L${k.data.level} ${k.data.characters}` : '—'
})

const hasCatalog = computed(() => (summary.value.kanjiCount ?? 0) > 0)

const canSession = computed(
  () =>
    Boolean(settings.value.token) &&
    hasCatalog.value &&
    (reviewsDue.value.length > 0 || remainingNew.value > 0),
)

async function doSync() {
  await sync(settings.value.token)
}

watch(
  [settingsReady, catalogReady, () => settings.value.token],
  ([sReady, cReady, token]) => {
    if (sReady && cReady && token && !hasCatalog.value && !syncing.value) {
      doSync().catch(() => {})
    }
  },
  { immediate: true },
)
</script>

<template>
  <div class="page">
    <nav class="nav">
      <NuxtLink to="/" class="brand">書き方練習</NuxtLink>
      <NuxtLink to="/">Home</NuxtLink>
      <NuxtLink to="/settings">Settings</NuxtLink>
    </nav>

    <div class="stack">
      <header>
        <h1>書き方練習</h1>
        <p class="muted">
          Clues are on/kun + vocab in hiragana. Write with stylus or paper, reveal stroke
          order, self-grade.
        </p>
      </header>

      <div v-if="!settings.token" class="card">
        <p>
          Add your WaniKani API token in
          <NuxtLink to="/settings">Settings</NuxtLink> to load the kanji catalog.
        </p>
      </div>

      <div v-else class="stack">
        <div class="stat-grid">
          <div class="stat">
            <div class="n">{{ reviewsDue.length }}</div>
            <div class="l">Reviews due</div>
          </div>
          <div class="stat">
            <div class="n">{{ Math.min(settings.newPerSession, remainingNew) }}</div>
            <div class="l">New this session</div>
          </div>
          <div class="stat">
            <div class="n">{{ remainingNew }}</div>
            <div class="l">New remaining</div>
          </div>
          <div class="stat">
            <div class="n">{{ inProgress }}</div>
            <div class="l">In SRS</div>
          </div>
          <div class="stat">
            <div class="n">{{ burned }}</div>
            <div class="l">Burned</div>
          </div>
        </div>

        <div class="card stack">
          <p class="muted" style="margin: 0">
            Catalog (Neon):
            <template v-if="hasCatalog">
              {{ summary.kanjiCount }} kanji · {{ summary.vocabCount }} vocab
              <template v-if="summary.syncedAt">
                · synced {{ new Date(summary.syncedAt).toLocaleString() }}
              </template>
            </template>
            <template v-else>not loaded</template>
          </p>
          <p v-if="nextNew !== '—'" class="muted" style="margin: 0">
            Next new: {{ nextNew }}
          </p>
          <p v-if="syncError" style="color: var(--danger); margin: 0">{{ syncError }}</p>
          <div class="row">
            <NuxtLink
              v-if="canSession"
              to="/session"
              class="btn btn-primary btn-lg"
              style="text-decoration: none; display: inline-block"
            >
              Start session
            </NuxtLink>
            <button
              type="button"
              class="btn"
              :disabled="syncing || !settings.token"
              @click="doSync"
            >
              {{ syncing ? 'Syncing…' : hasCatalog ? 'Re-sync catalog' : 'Sync catalog' }}
            </button>
          </div>
          <p v-if="!canSession && hasCatalog" class="muted" style="margin: 0">
            Nothing due and no new kanji left in the catalog.
          </p>
          <p class="muted" style="margin: 0; font-size: 0.85rem">
            Sync only <strong>reads</strong> from WaniKani. Catalog and writing progress
            live in Neon Postgres — nothing is written back to WK.
          </p>
        </div>
      </div>
    </div>

    <AppFooter />
  </div>
</template>
