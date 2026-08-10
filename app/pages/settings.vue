<script setup lang="ts">
import { authClient } from '~~/lib/auth-client'
import type { StrokeSpeed } from '~/utils/types'

useHead({ title: '設定 · 書き方練習' })

const { settings, ready: settingsReady, update } = useSettings()
const { summary, syncing, syncError, sync } = useWkCatalog()
const db = useWritingDb()

const sessionState = authClient.useSession() as {
  value: {
    data: { user?: { email?: string | null } } | null
  }
}
const userEmail = computed(
  () => sessionState.value?.data?.user?.email?.trim() || '—',
)

const tokenInput = ref('')
const editingToken = ref(false)
const savingToken = ref(false)
const message = ref('')
const showResetModal = ref(false)
const resetting = ref(false)
const savingSpeed = ref(false)

/** Reserved for a future level picker; UI always uses 0 for now. */
const resetTargetLevel = ref(0)

const strokeSpeed = computed({
  get: (): StrokeSpeed => settings.value.strokeSpeed ?? 'medium',
  set: (v: StrokeSpeed) => {
    void setStrokeSpeed(v)
  },
})

const hasToken = computed(() => Boolean(settings.value.token?.trim()))

/** Masked token for display (last 4 chars only). */
const maskedToken = computed(() => {
  const t = settings.value.token?.trim() ?? ''
  if (!t) return 'Not set'
  if (t.length <= 4) return '••••'
  return `••••••••${t.slice(-4)}`
})

watch(
  settingsReady,
  (ok) => {
    if (ok && !editingToken.value) {
      tokenInput.value = settings.value.token
    }
  },
  { immediate: true },
)

function startEditToken() {
  tokenInput.value = settings.value.token
  editingToken.value = true
  message.value = ''
}

function cancelEditToken() {
  tokenInput.value = settings.value.token
  editingToken.value = false
}

async function saveToken() {
  savingToken.value = true
  try {
    await update({ token: tokenInput.value.trim() })
    editingToken.value = false
    message.value = 'Token saved.'
  } catch (e) {
    message.value = e instanceof Error ? e.message : 'Failed to save token'
  } finally {
    savingToken.value = false
  }
}

async function syncNow() {
  const token = settings.value.token?.trim()
  if (!token) {
    message.value = 'Add your API token first.'
    return
  }
  try {
    await sync(token)
    await update({ lastSyncAt: new Date().toISOString() })
    message.value = `Synced ${summary.value.kanjiCount} kanji + ${summary.value.vocabCount} vocab.`
  } catch {
    message.value = syncError.value || 'Sync failed'
  }
}

async function setStrokeSpeed(speed: StrokeSpeed) {
  if (savingSpeed.value || settings.value.strokeSpeed === speed) return
  savingSpeed.value = true
  try {
    await update({ strokeSpeed: speed })
    // Auto-saves; no status toast needed for a simple preference.
  } catch (e) {
    message.value = e instanceof Error ? e.message : 'Failed to save stroke speed'
  } finally {
    savingSpeed.value = false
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
    <AppNav />

    <div class="stack">
      <h1>Settings</h1>

      <div class="card stack">
        <div class="account-block">
          <span class="field-label">Signed in as</span>
          <div class="email-readonly" title="Signed-in account">
            {{ userEmail }}
          </div>
        </div>

        <div class="token-block">
          <span class="field-label">WaniKani API token</span>

          <!-- Read-only masked view -->
          <div v-if="!editingToken" class="token-row">
            <span
              class="token-mask"
              :class="{ 'is-empty': !hasToken }"
              :title="hasToken ? 'Token on file' : 'No token saved'"
            >
              {{ maskedToken }}
            </span>
            <button
              type="button"
              class="icon-btn"
              :aria-label="hasToken ? 'Edit API token' : 'Add API token'"
              title="Edit"
              @click="startEditToken"
            >
              ✎
            </button>
          </div>

          <!-- Edit mode -->
          <div v-else class="token-edit">
            <input
              v-model="tokenInput"
              class="token-input"
              type="text"
              autocomplete="off"
              spellcheck="false"
              placeholder="Bearer token from WK settings"
            />
            <div class="row token-actions">
              <button
                type="button"
                class="btn btn-primary"
                :disabled="savingToken"
                @click="saveToken"
              >
                {{ savingToken ? 'Saving…' : 'Save' }}
              </button>
              <button
                type="button"
                class="btn"
                :disabled="savingToken"
                @click="cancelEditToken"
              >
                Cancel
              </button>
            </div>
            <p class="hint">
              From wanikani.com → Settings → API Tokens. Read-only access (GET
              subjects only).
            </p>
          </div>
        </div>

        <label class="field speed-field">
          Stroke animation
          <select v-model="strokeSpeed" :disabled="savingSpeed">
            <option value="fast">Fast (0.5 s / stroke)</option>
            <option value="medium">Medium (1 s / stroke)</option>
            <option value="slow">Slow (1.5 s / stroke)</option>
          </select>
        </label>
      </div>

      <div class="card stack">
        <h2>Sync catalog</h2>
        <p class="muted card-desc">
          Pull kanji and vocab from WaniKani into this app. Re-sync occasionally to
          keep up with WaniKani changes. Your writing progress stays intact.
        </p>
        <button
          type="button"
          class="btn btn-hard"
          :disabled="syncing || !hasToken"
          @click="syncNow"
        >
          {{ syncing ? 'Syncing…' : 'Sync catalog' }}
        </button>
        <p v-if="summary.kanjiCount" class="muted meta-line">
          DB: {{ summary.kanjiCount }} kanji, {{ summary.vocabCount }} vocab
          <template v-if="summary.syncedAt">
            ({{ new Date(summary.syncedAt).toLocaleString() }})
          </template>
        </p>
        <p v-if="syncError" class="error-line">{{ syncError }}</p>
      </div>

      <div class="card stack">
        <h2>Clear Progress</h2>
        <p class="muted card-desc">
          Clear your practice history when you want to restart.
        </p>
        <button type="button" class="btn btn-again" @click="openResetModal">
          Start Over
        </button>
      </div>

      <p v-if="message" class="muted settings-msg">{{ message }}</p>
    </div>

    <AppFooter />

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
.field-label {
  display: block;
  font-size: 0.9rem;
  color: var(--muted);
  margin-bottom: 0.35rem;
}
.account-block {
  display: flex;
  flex-direction: column;
}
.email-readonly {
  font-size: 0.95rem;
  padding: 0.6rem 0.75rem;
  border-radius: 10px;
  border: 1px solid var(--border);
  background: #faf9f7;
  color: var(--ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  user-select: text;
}
.token-block {
  display: flex;
  flex-direction: column;
}
.token-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.token-mask {
  flex: 1;
  min-width: 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.95rem;
  letter-spacing: 0.04em;
  padding: 0.6rem 0.75rem;
  border-radius: 10px;
  border: 1px solid var(--border);
  background: #faf9f7;
  color: var(--ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.token-mask.is-empty {
  color: var(--muted);
  font-family: inherit;
  letter-spacing: normal;
  font-style: italic;
}
.icon-btn {
  appearance: none;
  flex-shrink: 0;
  width: 2.5rem;
  height: 2.5rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--card);
  color: var(--muted);
  font-size: 1.1rem;
  cursor: pointer;
  line-height: 1;
}
.icon-btn:hover {
  border-color: #ccc;
  color: var(--ink);
  background: #fafafa;
}
.token-edit {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}
.token-input {
  font: inherit;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.9rem;
  padding: 0.6rem 0.75rem;
  border-radius: 10px;
  border: 1px solid var(--border);
  background: #fff;
  color: var(--ink);
  width: 100%;
  box-sizing: border-box;
}
.token-actions {
  gap: 0.5rem;
}
.hint {
  margin: 0;
  font-size: 0.8rem;
  color: var(--muted);
  line-height: 1.4;
}
.speed-field {
  margin-top: 0.15rem;
}
.card-desc {
  margin: 0;
  font-size: 0.9rem;
}
.meta-line {
  margin: 0;
  font-size: 0.85rem;
}
.error-line {
  color: var(--danger);
  margin: 0;
}
.settings-msg {
  margin: 0;
  font-size: 0.9rem;
  text-align: center;
}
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
