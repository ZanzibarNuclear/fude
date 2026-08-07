<script setup lang="ts">
useHead({ title: '設定 · 書き方練習' })

const { settings, ready: settingsReady, update } = useSettings()
const { summary, syncing, syncError, sync } = useWkCatalog()
const db = useWritingDb()

const tokenInput = ref('')
const newPer = ref(10)
const message = ref('')
const showResetModal = ref(false)
const resetting = ref(false)

/** Reserved for a future level picker; UI always uses 0 for now. */
const resetTargetLevel = ref(0)

watch(
  settingsReady,
  (ok) => {
    if (ok) {
      tokenInput.value = settings.value.token
      newPer.value = settings.value.newPerSession
    }
  },
  { immediate: true },
)

watch(
  () => settings.value.token,
  (t) => {
    if (t && !tokenInput.value) tokenInput.value = t
  },
)

async function save() {
  await update({
    token: tokenInput.value.trim(),
    newPerSession: Math.max(1, Math.min(50, Number(newPer.value) || 10)),
  })
  message.value = 'Saved.'
}

async function syncNow() {
  await save()
  try {
    await sync(settings.value.token)
    await update({ lastSyncAt: new Date().toISOString() })
    message.value = `Synced ${summary.value.kanjiCount} kanji + ${summary.value.vocabCount} vocab into Neon.`
  } catch {
    message.value = syncError.value || 'Sync failed'
  }
}

function openResetModal() {
  resetTargetLevel.value = 0
  showResetModal.value = true
}

function closeResetModal() {
  if (resetting.value) return
  showResetModal.value = false
}

async function confirmReset() {
  resetting.value = true
  try {
    await db.resetProgress(resetTargetLevel.value)
    showResetModal.value = false
    message.value =
      resetTargetLevel.value <= 0
        ? 'Progress cleared. Catalog kept — you can start from the beginning.'
        : `Progress from level ${resetTargetLevel.value} upward cleared. Catalog kept.`
  } catch (e) {
    message.value = e instanceof Error ? e.message : 'Reset failed'
  } finally {
    resetting.value = false
  }
}

function onBackdrop(e: MouseEvent) {
  if (e.target === e.currentTarget) closeResetModal()
}
</script>

<template>
  <div class="page">
    <nav class="nav">
      <NuxtLink to="/" class="brand" title="書き方練習">筆</NuxtLink>
      <NuxtLink to="/">Home</NuxtLink>
      <NuxtLink to="/settings">Settings</NuxtLink>
    </nav>

    <div class="stack">
      <h1>Settings</h1>

      <div class="card stack">
        <label class="field">
          WaniKani API token
          <input
            v-model="tokenInput"
            type="text"
            autocomplete="off"
            spellcheck="false"
            placeholder="Bearer token from WK settings"
          />
        </label>
        <p class="muted" style="margin: 0; font-size: 0.85rem">
          Create a token at wanikani.com → Settings → API Tokens. Stored in Neon with
          your settings. Sync is <strong>read-only</strong> against WaniKani (GET subjects
          only).
        </p>

        <label class="field">
          New kanji per session
          <input v-model.number="newPer" type="number" min="1" max="50" />
        </label>

        <div class="row">
          <button type="button" class="btn btn-primary" @click="save">Save</button>
          <button type="button" class="btn" :disabled="syncing" @click="syncNow">
            {{ syncing ? 'Syncing…' : 'Save & sync catalog' }}
          </button>
        </div>
        <p v-if="message" class="muted" style="margin: 0">{{ message }}</p>
        <p v-if="syncError" style="color: var(--danger); margin: 0">{{ syncError }}</p>
        <p v-if="summary.kanjiCount" class="muted" style="margin: 0; font-size: 0.85rem">
          DB: {{ summary.kanjiCount }} kanji, {{ summary.vocabCount }} vocab
          <template v-if="summary.syncedAt">
            ({{ new Date(summary.syncedAt).toLocaleString() }})
          </template>
        </p>
      </div>

      <div class="card stack">
        <h2>Progress</h2>
        <p class="muted" style="margin: 0; font-size: 0.9rem">
          Clear your writing SRS history. The kanji/vocab catalog is not deleted.
        </p>
        <button type="button" class="btn btn-again" @click="openResetModal">
          Start Over
        </button>
      </div>
    </div>

    <AppFooter />

    <!-- Confirm reset -->
    <div
      v-if="showResetModal"
      class="modal-backdrop"
      role="presentation"
      @click="onBackdrop"
    >
      <div
        class="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="reset-title"
        @click.stop
      >
        <h2 id="reset-title">Are you sure?</h2>
        <p class="muted">
          This will erase all writing progress and start you over from the beginning.
          Your catalog (kanji &amp; vocab data) stays in place — no re-sync needed.
        </p>
        <div class="row modal-actions">
          <button
            type="button"
            class="btn"
            :disabled="resetting"
            @click="closeResetModal"
          >
            Cancel
          </button>
          <button
            type="button"
            class="btn btn-again"
            :disabled="resetting"
            @click="confirmReset"
          >
            {{ resetting ? 'Clearing…' : 'Yes, start over' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgb(0 0 0 / 45%);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  z-index: 100;
}
.modal {
  background: var(--card, #fff);
  border-radius: 14px;
  border: 1px solid var(--border, #e6e2dc);
  padding: 1.25rem 1.35rem;
  max-width: 22rem;
  width: 100%;
  box-shadow: 0 12px 40px rgb(0 0 0 / 18%);
}
.modal h2 {
  margin: 0 0 0.5rem;
  font-size: 1.15rem;
}
.modal p {
  margin: 0 0 1rem;
  font-size: 0.9rem;
  line-height: 1.45;
}
.modal-actions {
  justify-content: flex-end;
}
</style>
