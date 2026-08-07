<script setup lang="ts">
useHead({ title: '設定 · 書き方練習' })

const { settings, ready: settingsReady, update } = useSettings()
const { summary, syncing, syncError, sync } = useWkCatalog()
const db = useWritingDb()

const tokenInput = ref('')
const newPer = ref(10)
const message = ref('')
const importText = ref('')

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

function downloadBackup() {
  const blob = new Blob([db.exportJson()], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `wk-write-progress-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(url)
}

async function doImport() {
  try {
    await db.importJson(importText.value)
    message.value = 'Progress imported.'
    importText.value = ''
  } catch (e) {
    message.value = e instanceof Error ? e.message : 'Import failed'
  }
}

async function resetProgress() {
  if (!confirm('Delete all local writing progress on this device?')) return
  await db.resetAll()
  message.value = 'Progress cleared.'
}
</script>

<template>
  <div class="page">
    <nav class="nav">
      <NuxtLink to="/" class="brand">書き方練習</NuxtLink>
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
        <h2>Progress backup</h2>
        <p class="muted" style="margin: 0">
          Writing SRS lives in Neon. Export is still useful as a backup.
        </p>
        <div class="row">
          <button type="button" class="btn" @click="downloadBackup">Export JSON</button>
          <button type="button" class="btn btn-again" @click="resetProgress">
            Reset progress
          </button>
        </div>
        <label class="field">
          Import JSON
          <textarea
            v-model="importText"
            rows="4"
            style="
              font: inherit;
              padding: 0.5rem;
              border-radius: 10px;
              border: 1px solid var(--border);
            "
            placeholder="Paste backup JSON"
          />
        </label>
        <button type="button" class="btn" :disabled="!importText.trim()" @click="doImport">
          Import
        </button>
      </div>
    </div>

    <AppFooter />
  </div>
</template>
