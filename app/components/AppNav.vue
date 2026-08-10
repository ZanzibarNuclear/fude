<script setup lang="ts">
import { signOut } from '~~/lib/auth-client'

const { showCredits } = useCredits()
const menuOpen = ref(false)
const root = ref<HTMLElement | null>(null)

function toggleMenu() {
  menuOpen.value = !menuOpen.value
}

function closeMenu() {
  menuOpen.value = false
}

function openCredits() {
  closeMenu()
  showCredits()
}

async function onSignOut() {
  closeMenu()
  await signOut()
  // Full reload clears in-memory progress for the previous user.
  if (import.meta.client) window.location.href = '/'
}

function onDocPointer(e: PointerEvent) {
  if (!menuOpen.value || !root.value) return
  const t = e.target as Node | null
  if (t && !root.value.contains(t)) closeMenu()
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && menuOpen.value) closeMenu()
}

onMounted(() => {
  document.addEventListener('pointerdown', onDocPointer)
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onDocPointer)
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <nav ref="root" class="nav app-nav">
    <NuxtLink to="/" class="brand" title="書き方練習">筆</NuxtLink>

    <div class="menu">
      <button
        type="button"
        class="burger"
        :aria-expanded="menuOpen"
        aria-haspopup="true"
        aria-controls="app-nav-menu"
        aria-label="Menu"
        @click="toggleMenu"
      >
        <span class="burger-line" aria-hidden="true" />
        <span class="burger-line" aria-hidden="true" />
        <span class="burger-line" aria-hidden="true" />
      </button>

      <div
        v-if="menuOpen"
        id="app-nav-menu"
        class="menu-panel"
        role="menu"
      >
        <button
          type="button"
          class="menu-item"
          role="menuitem"
          @click="openCredits"
        >
          Credits
        </button>
        <NuxtLink
          to="/settings"
          class="menu-item"
          role="menuitem"
          @click="closeMenu"
        >
          Settings
        </NuxtLink>
        <button
          type="button"
          class="menu-item"
          role="menuitem"
          @click="onSignOut"
        >
          Sign out
        </button>
      </div>
    </div>
  </nav>
</template>

<style scoped>
.app-nav {
  position: relative;
  justify-content: flex-start;
}
.menu {
  position: relative;
  margin-left: auto;
}
.burger {
  appearance: none;
  display: inline-flex;
  flex-direction: column;
  justify-content: center;
  gap: 5px;
  width: 2.5rem;
  height: 2.5rem;
  padding: 0.55rem 0.5rem;
  border: none;
  border-radius: 10px;
  background: transparent;
  cursor: pointer;
  box-sizing: border-box;
}
.burger:hover .burger-line {
  background: var(--accent, #2d6a4f);
}
.burger-line {
  display: block;
  height: 2px;
  width: 100%;
  background: var(--muted, #6b6560);
  border-radius: 1px;
  transition: background 0.15s;
}
.menu-panel {
  position: absolute;
  top: calc(100% + 0.35rem);
  right: 0;
  min-width: 9.5rem;
  padding: 0.35rem;
  background: var(--card, #fff);
  border: 1px solid var(--border, #e6e2dc);
  border-radius: 12px;
  box-shadow: 0 8px 24px rgb(0 0 0 / 10%);
  z-index: 50;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}
.menu-item {
  appearance: none;
  display: block;
  width: 100%;
  text-align: left;
  border: none;
  background: transparent;
  font: inherit;
  font-size: 0.95rem;
  color: var(--ink, #1c1b19);
  padding: 0.55rem 0.75rem;
  border-radius: 8px;
  cursor: pointer;
  text-decoration: none;
  box-sizing: border-box;
}
.menu-item:hover,
.menu-item.router-link-active {
  background: #f6f4f1;
  color: var(--accent, #2d6a4f);
}
a.menu-item:hover {
  text-decoration: none;
}
</style>
