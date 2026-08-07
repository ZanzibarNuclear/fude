<template>
  <footer class="footer">
    <p>
      Stroke order diagrams from
      <a href="https://kanjivg.tagaini.net/" target="_blank" rel="noopener noreferrer"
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
  </footer>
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
