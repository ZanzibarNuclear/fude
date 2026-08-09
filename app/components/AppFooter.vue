<template>
  <footer class="footer">
    <p class="copy">
      © 2026
      <a
        href="https://atomicambitions.com"
        target="_blank"
        rel="noopener noreferrer"
        >Atomic Ambitions</a
      >. All rights reserved.
    </p>
  </footer>
  <CreditsModal />
</template>

<style scoped>
.footer {
  margin-top: auto;
  padding: 1rem 1rem 0.25rem;
  border-top: 1px solid #eee;
  font-size: 0.75rem;
  color: #888;
  line-height: 1.45;
  text-align: center;
}
.footer p {
  margin: 0.2rem 0;
}
.footer a {
  color: #666;
  text-decoration: underline;
  text-underline-offset: 2px;
}
.footer a:hover {
  color: var(--accent, #2d6a4f);
}
</style>
