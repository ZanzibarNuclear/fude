<script setup lang="ts">
import { KANJIVG_ATTRIBUTION } from '~/utils/kanjivg'
</script>

<template>
  <footer class="footer">
    <p>{{ KANJIVG_ATTRIBUTION }}</p>
    <p>Kanji catalog via WaniKani API · Writing progress stays on this device</p>
  </footer>
</template>

<style scoped>
.footer {
  margin-top: auto;
  padding: 1.5rem 1rem;
  border-top: 1px solid #eee;
  font-size: 0.75rem;
  color: #888;
  line-height: 1.5;
  text-align: center;
}
.footer p {
  margin: 0.25rem 0;
}
</style>
