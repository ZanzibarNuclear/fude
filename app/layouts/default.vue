<script setup lang="ts">
import { authClient } from '~~/lib/auth-client'

// Do NOT top-level-await the session: that suspends NuxtLayout and delays
// NuxtPage setup, which triggers NUXT_E4011 ("NuxtPage has not been used").
// useSession() returns a Ref<{ data, isPending, error, refetch }>.
const sessionState = authClient.useSession() as {
  value: {
    data: { user?: { id: string; email?: string | null } } | null
    isPending: boolean
  }
}
const session = computed(() => sessionState.value?.data ?? null)
const sessionPending = computed(() => sessionState.value?.isPending ?? true)
const isSignedIn = computed(() => Boolean(session.value?.user))

const { init: initSettings, ready: settingsReady } = useSettings()
const { hydrate: hydrateWriting, ready: writingReady } = useWritingDb()
const { hydrate: hydrateCatalog, ready: catalogReady } = useWkCatalog()
const hydratedFor = ref<string | null>(null)

watch(
  () => session.value?.user?.id as string | undefined,
  async (userId) => {
    if (!userId) {
      hydratedFor.value = null
      return
    }
    if (hydratedFor.value === userId) return
    hydratedFor.value = userId
    await initSettings()
    await Promise.all([hydrateWriting(), hydrateCatalog()])
  },
  { immediate: true },
)

const booting = computed(() => {
  if (sessionPending.value) return true
  if (!isSignedIn.value) return false
  return !settingsReady.value || !writingReady.value || !catalogReady.value
})
</script>

<template>
  <!-- Always render the default slot so NuxtPage stays mounted (avoids NUXT_E4011). -->
  <div v-show="!sessionPending && !booting && isSignedIn">
    <slot />
  </div>

  <div v-if="sessionPending || booting" class="boot">
    <div class="card loading-card">
      <div class="spinner" aria-hidden="true" />
      <p class="muted">Loading…</p>
    </div>
  </div>
  <AuthLoginPanel v-else-if="!isSignedIn" />
</template>

<style scoped>
.boot {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  background: var(--bg, #f6f4f1);
}
.loading-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
  min-width: 10rem;
  background: var(--card, #fff);
  border: 1px solid var(--border, #e6e2dc);
  border-radius: var(--radius, 14px);
  padding: 1.25rem 1.5rem;
}
.spinner {
  width: 1.75rem;
  height: 1.75rem;
  border: 2.5px solid #e6e2dc;
  border-top-color: var(--accent, #2d6a4f);
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
.muted {
  margin: 0;
  color: var(--muted, #6b6560);
}
</style>
