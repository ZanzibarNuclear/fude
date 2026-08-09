<script setup lang="ts">
const { open, hideCredits } = useCredits()

function onBackdrop(e: MouseEvent) {
  if (e.target === e.currentTarget) hideCredits()
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && open.value) hideCredits()
}

watch(open, (isOpen) => {
  if (!import.meta.client) return
  document.body.style.overflow = isOpen ? 'hidden' : ''
})

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  if (import.meta.client) document.body.style.overflow = ''
})
</script>

<template>
  <div
    v-if="open"
    class="modal-backdrop"
    role="presentation"
    @click="onBackdrop"
  >
    <div
      class="modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="credits-title"
      @click.stop
    >
      <h2 id="credits-title">Credits</h2>
      <div class="credits-body">
        <p>
          Stroke order diagrams from
          <a
            href="https://kanjivg.tagaini.net/"
            target="_blank"
            rel="noopener noreferrer"
            >KanjiVG</a
          >,<br />
          © Ulrich Apel / contributors,
          <a
            href="https://creativecommons.org/licenses/by-sa/3.0/"
            target="_blank"
            rel="noopener noreferrer"
            >CC BY-SA 3.0</a
          >.
        </p>
        <p>
          Kanji catalog via
          <a
            href="https://docs.api.wanikani.com/20170710/"
            target="_blank"
            rel="noopener noreferrer"
            >WaniKani API</a
          >.
        </p>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-primary" @click="hideCredits">
          OK
        </button>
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
  margin: 0 0 0.65rem;
  font-size: 1.15rem;
}
.credits-body {
  font-size: 0.9rem;
  color: var(--muted, #6b6560);
  line-height: 1.45;
  margin-bottom: 1rem;
}
.credits-body p {
  margin: 0 0 0.65rem;
}
.credits-body p:last-child {
  margin-bottom: 0;
}
.credits-body a {
  color: var(--accent, #2d6a4f);
  text-decoration: underline;
  text-underline-offset: 2px;
}
.modal-actions {
  display: flex;
  justify-content: flex-end;
}
</style>
