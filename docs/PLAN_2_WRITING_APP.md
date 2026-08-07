# Plan 2: WaniKani Writing Practice App

Personal Nuxt app for learning **how to write** kanji, using WaniKani’s level order and SRS pacing, with stroke data from **KanjiVG**. Writing progress is **local** and does not mutate your WaniKani account.

---

## Goals

| Goal | Detail |
|---|---|
| Content | Same kanji (and optional radicals) as WaniKani, ordered by WK level |
| Practice mode | Write characters (self-grade MVP → stroke quiz later) |
| Scheduling | WK-like SRS intervals, stored locally |
| Stroke order | KanjiVG paths + step animation (+ attribution) |
| Deploy | Local first, then Vercel |

Non-goals for v1: competing with WK meaning/reading reviews, social features, multi-user auth, POSTing reviews to the WK API.

---

## Why Nuxt + Vue works

Yes — Vue/Nuxt can use the same ecosystem pieces as a React app:

| Need | Vue/Nuxt approach |
|---|---|
| SVG stroke animation | Plain SVG + Vue components, or Snap.svg / custom path drawing |
| Canvas handwriting | HTML canvas in a Vue component (same browser APIs) |
| Local DB | IndexedDB via `idb` / Dexie (client), or SQLite later if needed |
| WK API | Nitro server routes as a thin proxy (keeps token off the client if desired) |
| Vercel | First-class: `nuxt build` → Nitro vercel preset |

KanjiVG is data + SVG, not React-specific. Libraries like **hanzi-writer** are canvas/SVG-oriented and can be wrapped in Vue; for full control we can parse KanjiVG ourselves.

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│  Nuxt 4 (Vue 3) — SPA-ish app, SSR optional for shell   │
├──────────────────────┬──────────────────────────────────┤
│  Client              │  Server (Nitro)                   │
│  • Lessons / reviews │  • GET /api/wk/* proxy            │
│  • Stroke canvas     │  • Token from runtime config/env  │
│  • Local SRS store   │  • Optional subject cache         │
│  • KanjiVG assets    │                                  │
└──────────────────────┴──────────────────────────────────┘
         │                          │
         ▼                          ▼
   IndexedDB (progress)      WaniKani API v2
   public/kanjivg/*.svg      (subjects, user, SRS defs)
```

### Progress isolation

- **WaniKani** remains source of truth for *which kanji exist* and *your unlock level*.
- **This app** owns writing assignments: `subject_id`, `srs_stage`, `available_at`, incorrect counts, lesson-completed flag.
- Never call `POST /reviews` or `PUT /assignments/.../start` against WK for writing practice.

---

## Data sources

### 1. WaniKani API

| Endpoint | Use |
|---|---|
| `GET /user` | Level, `subscription.max_level_granted` |
| `GET /subjects?types=kanji` (+ radicals later) | Characters, meanings, readings, level, components |
| `GET /spaced_repetition_systems` | Interval table to mirror |
| `GET /assignments` (optional) | Limit writing lessons to items you’ve unlocked/started on WK |

Auth: `Authorization: Bearer <token>`, `Wanikani-Revision: 20170710`.

Rate limit: 60 req/min — cache subjects aggressively (they rarely change).

### 2. KanjiVG

- Upstream: [KanjiVG](https://github.com/KanjiVG/kanjivg) (stroke order SVGs).
- License: **Creative Commons Attribution-Share Alike 3.0** ([CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)).
- Compliance plan:
  1. Vendor a pinned subset or full set under `public/kanjivg/` (or fetch at build time).
  2. Keep `LICENSE` / `COPYING` from KanjiVG in-repo.
  3. Visible attribution in UI footer and README (see below).
  4. If we redistribute modified SVGs, share-alike applies to those derivatives.

**Attribution text (UI + README):**

> Stroke order diagrams from [KanjiVG](https://kanjivg.tagaini.net/), © Ulrich Apel / KanjiVG contributors, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).

### 3. Mapping WK characters → KanjiVG files

KanjiVG files are typically named by Unicode code point, e.g. `0f9a8.svg` style paths under `kanji/`.

Helper: `char → codepoint hex → /kanjivg/kanji/{codepoint}.svg`.

Some WK “kanji” or radicals may lack KanjiVG coverage — show a fallback (static character + “no stroke data”).

---

## Product UX

### Screens

1. **Home / summary** — reviews due, lessons available, current writing level, streak (optional).
2. **Lessons** — meaning + reading (from WK) + animated stroke order; user traces once or watches; mark lesson complete → enter SRS stage 1.
3. **Reviews** — prompt with meaning (and/or reading); user draws on canvas; reveal correct kanji + stroke diagram; **self-grade**: Again / Hard / Good (MVP).
4. **Item browser** — by WK level; jump to stroke diagram for study.
5. **Settings** — paste/store API token (local only), unlock mode (`follow WK unlocks` vs `free by level`), SRS tweak later.

### Review prompt variants (v1 → v2)

| Version | Prompt | Response |
|---|---|---|
| **MVP** | Show meaning | Draw freely → reveal → self-grade |
| v1.1 | Show meaning | Draw → compare side-by-side with KanjiVG |
| v2 | Show meaning | Stroke-by-stroke quiz (order + direction) using path matching |

Self-grade is honest enough for a personal tool and avoids ML handwriting recognition.

### SRS rules (mirror WK)

- Load default WK SRS stages/intervals from API (or hardcode the published table as fallback).
- Correct (Good): stage + 1, schedule next `available_at` from interval.
- Hard: optional (stay or smaller bump).
- Again: stage down (WK-like penalty: drop multiple stages on repeated fails — start simple: drop 1–2 stages).
- Stage 0 = lesson queue; burn = optional “graduated writing” (stage 9) or stop at Enlightened.

Writing SRS should feel familiar but can be slightly gentler than WK if desired (config flag).

### Unlock policy

**Default:** Only offer writing lessons for kanji whose WK assignment is unlocked (or started). That way you write what you already “know” in WK.

**Alt:** Free progression by level 1→N independent of WK (good if writing lags reading).

---

## Technical design (Nuxt)

### Project layout (target)

```
app/
  pages/
    index.vue
    lessons.vue
    reviews.vue
    levels/[level].vue
    settings.vue
  components/
    StrokeOrderDiagram.vue
    WritingCanvas.vue
    ReviewCard.vue
    SrsBadge.vue
  composables/
    useWritingSrs.ts
    useKanjiVg.ts
    useWkSubjects.ts
  utils/
    srs.ts
    kanjivg.ts
server/
  api/
    wk/
      user.get.ts
      subjects.get.ts
      srs.get.ts
public/
  kanjivg/          # vendored SVGs (+ LICENSE)
docs/
  PLAN_2_WRITING_APP.md
```

### Env / config

```bash
# .env (never commit)
WANIKANI_API_TOKEN=...
# NUXT_ public only if we intentionally expose something
```

`nuxt.config.ts` runtimeConfig:

```ts
runtimeConfig: {
  wanikaniApiToken: '', // from WANIKANI_API_TOKEN / NUXT_WANIKANI_API_TOKEN
}
```

Server routes attach the token; client never needs it if we proxy all WK calls.

For pure local personal use, client-side token in `localStorage` is also fine (simpler, slightly less clean). **Decision for build:** server proxy when deploying to Vercel with env var; optional localStorage override for local dev.

### Client storage

IndexedDB schema (Dexie sketch):

```ts
writing_assignments: {
  subjectId, // PK
  level, characters,
  srsStage,
  unlockedAt, startedAt, availableAt, burnedAt,
  incorrectCount, correctCount,
  updatedAt
}
settings: { key, value }
```

Export/import JSON backup button (important if browser storage is wiped).

### StrokeOrderDiagram component

1. Fetch `/kanjivg/kanji/{cp}.svg`.
2. Parse path groups (`kvg:type` stroke order).
3. Render frames: previous strokes muted, current emphasized, start dot (same idea as the Greasyfork/Jisho diagram).
4. Controls: play animation, step stroke, show all.

### Vercel

- Nitro preset `vercel` (default with Nuxt on Vercel).
- Set `WANIKANI_API_TOKEN` (or `NUXT_WANIKANI_API_TOKEN`) in project env.
- Note: personal token in a hosted app means **anyone who can hit your deployment uses your WK quota/data** — protect with:
  - Vercel Deployment Protection / password, or
  - Simple app password / magic gate, or
  - Keep private preview-only.

For “use wherever I am,” prefer **password-protected deployment** or client-entered token (token stays in browser, never on server). **Recommended for personal host:** client-entered token in localStorage + public WK-free assets; server only if we add non-secret APIs later.

**Revised deploy recommendation:**

| Mode | Token location | Hosting |
|---|---|---|
| Local | `.env` or settings UI | `npm run dev` |
| Vercel personal | **User pastes token in Settings** (localStorage) | No shared secret on server; works on any device after paste |

This avoids putting your long-lived WK token in Vercel env for a personal writing app and matches “use on phone + laptop.”

---

## Implementation phases

### Phase 0 — Scaffold ✅ (this PR/session)

- Nuxt minimal app, git repo, `.gitignore`, env example
- This plan doc
- Analysis tooling already under `analysis/`

### Phase 1 — Content + stroke viewer

- Settings: save WK token (localStorage)
- Server or client fetch: user + kanji subjects for levels 1…user.level
- Level browser + item page
- Vendor KanjiVG subset (levels 1–10 first) or full set
- `StrokeOrderDiagram` animation
- Attribution footer

### Phase 2 — Local SRS + lessons/reviews MVP

- Implement SRS intervals (from WK API or constants)
- Lesson flow → create writing assignment
- Review queue (`available_at <= now`)
- Canvas + self-grade
- Summary dashboard

### Phase 3 — Polish

- Unlock mode: follow WK assignments
- Backup/export progress
- Mobile layout / pen-friendly canvas
- Offline shell (cached subjects + KanjiVG)

### Phase 4 — Optional upgrades

- Stroke-order quiz (path matching)
- Radicals writing track
- Stats (accuracy, leeches for writing)
- PWA install

---

## KanjiVG acquisition steps (when building Phase 1)

```bash
# Example — pin a release/commit
git clone --depth 1 https://github.com/KanjiVG/kanjivg.git tmp-kanjivg
# copy kanji/*.svg + licensing files into public/kanjivg/
# document version/commit in public/kanjivg/VERSION
```

Prefer a **build script** (`scripts/vendor-kanjivg.mjs`) so we don’t hand-copy 6k files blindly; CI/local can regenerate.

Repo size: full KanjiVG is multi‑MB — acceptable for Vercel; if too large, vendor only codepoints for WK levels 1–60 kanji (~2k characters).

---

## Compliance checklist

- [ ] KanjiVG license files present
- [ ] Attribution in UI footer on every main page
- [ ] Attribution in README
- [ ] WK content: personal learning use; respect `max_level_granted` if ever multi-user
- [ ] Do not re-sell WK mnemonics/content
- [ ] `.env` / tokens never committed
- [ ] API token rotatable (user already shared in chat — **rotate after this work**)

---

## Stack choices (locked for build)

| Choice | Pick |
|---|---|
| Framework | **Nuxt 4** + Vue 3 + TypeScript |
| Styling | TBD at build (UnoCSS or plain CSS — keep simple) |
| Stroke data | **KanjiVG** (vendored) |
| Progress DB | IndexedDB (Dexie) |
| Handwriting v1 | Canvas + self-grade |
| WK integration | Read-only subjects/user; token in localStorage for Vercel portability |
| Host | Local → Vercel |

---

## Open decisions (confirm before/during build)

1. **Unlock mode default:** follow WK unlocks vs free-by-level?
2. **Scope v1:** kanji only, or radicals too?
3. **Styling:** minimal custom CSS vs Nuxt UI?
4. **Token UX:** localStorage paste only (recommended for Vercel), or server env proxy?

Suggested defaults: **follow WK unlocks**, **kanji only**, **minimal CSS**, **localStorage token**.

---

## Success criteria (MVP)

- [ ] Load your WK kanji list with a token
- [ ] Show animated stroke order for a kanji via KanjiVG
- [ ] Complete a lesson and get a writing review scheduled
- [ ] Complete a self-graded review and see SRS stage change
- [ ] Progress survives refresh (IndexedDB)
- [ ] Deploys to Vercel and works after pasting token on another device
- [ ] KanjiVG attribution visible

---

## Out of scope (explicit)

- Replacing WaniKani
- Syncing writing fails into WK SRS
- Scraping Jisho for strokes (KanjiVG only)
- Perfect automatic handwriting recognition in v1
