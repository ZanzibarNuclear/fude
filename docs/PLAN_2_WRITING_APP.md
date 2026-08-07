# Plan 2: Kanji Writing Practice App

Personal Nuxt app for learning **how to write** kanji by hand (pencil + practice paper). Content and level order come from WaniKani; stroke diagrams from **KanjiVG**. Writing progress is **local** and never mutates your WaniKani account.

---

## Product vision (locked)

You sit with **practice paper and a pencil**. The app is a coach and answer key — not a drawing surface.

### Core card flow

```
┌─────────────────────────────────────────┐
│  Prompt (kanji hidden)                  │
│                                         │
│  English:  water                        │
│  Reading:  すい                         │
│                                         │
│  [ Write it on paper ]                  │
│  [ Reveal ]                             │
└─────────────────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────┐
│  Reveal                                 │
│                                         │
│  水   (+ large character)               │
│  Stroke order animation (KanjiVG)       │
│                                         │
│  How did you do?                        │
│  [ Again ]  [ Hard ]  [ Good ]          │
└─────────────────────────────────────────┘
```

| Step | Behavior |
|---|---|
| **Prompt** | Show **primary English meaning** + **hiragana reading** (onyomi/kunyomi — see prompt rules below). Kanji glyph is hidden. |
| **Write** | You write on paper offline. No canvas, no stylus capture, no stroke recognition. |
| **Reveal** | Show the kanji character + animated/steppable **stroke order**. |
| **Self-grade** | Again / Hard / Good → updates local SRS. |

This matches how you’d use a workbook: clue → write → flip for answer → honest mark.

### Session model

Each study session is one sitting:

1. **Reviews due** first (anything with `available_at <= now`), in shuffled order.
2. Then up to **10 new kanji** (configurable; default 10) from the next items in the writing curriculum.
3. New items get a short **lesson beat** before they enter the review stream for that session (or immediately after lesson → first “review” is the same session’s practice card — see below).

Home screen shows roughly:

> **Reviews due: 17 · New available: 10 (batch) · Writing level: 4 · In queue: …**

Optional session summary at the end: correct / hard / again counts.

### Why this shape

- You already recognize a lot from WK/reading, but **writing recall is separate** and patchy.
- Batches of 10 keep sessions finite; SRS accumulates so reviews grow naturally without redoing everything.
- Paper practice is the real skill; the app only schedules and reveals.

---

## Goals

| Goal | Detail |
|---|---|
| Prompt | English + hiragana → recall kanji to write by hand |
| Interaction | Paper + pencil only; app reveals answer + stroke order |
| Grading | Self-grade (Again / Hard / Good) |
| New items | **10 new kanji per session** (default, configurable) |
| Reviews | Standard spaced repetition (WK-like intervals), local |
| Content | WK kanji in level order (1 → …) |
| Stroke order | KanjiVG (+ required attribution) |
| Deploy | Local first, then Vercel |

### Non-goals (v1)

- On-screen drawing / handwriting recognition / stroke matching quizzes
- Replacing WaniKani meaning/reading reviews
- POSTing anything to the WK reviews API
- Multi-user auth / social features

---

## Prompt rules (meanings & readings)

WK kanji subjects include multiple meanings and readings. For writing cards:

| Field | Source | Display |
|---|---|---|
| English | Primary meaning (`meanings` where `primary: true`) | One main gloss; optional smaller list of accepted alternatives after reveal |
| Reading | Prefer **kunyomi** if present, else **onyomi** (or show both as hiragana/katakana as WK provides) | Hiragana for kun; katakana for on is OK if that’s how WK stores them — normalize display so you can read it quickly |
| Ambiguity | Some meanings map to several kanji | Accept that self-grade is contextual; optional later: show “level N WK kanji” as a hint after N seconds |

**Lesson (first introduction)** differs slightly from review:

| Mode | Prompt | Reveal includes |
|---|---|---|
| **Lesson** | May show meaning + reading **with** kanji visible first, then stroke order study | Full stroke animation; “Got it — add to reviews” |
| **Review** | Meaning + reading only (kanji hidden) until Reveal | Kanji + stroke order + grade buttons |

Recommended lesson micro-flow for each of the 10 new items:

1. Show meaning, reading, kanji, stroke order (study).
2. Optional: hide kanji once and do one immediate practice card (write on paper → reveal → grade). That first grade starts SRS at stage 1 (or stage 1 after “Good” only).

---

## Session algorithm

```
on Start Session:
  reviews = assignments where started and available_at <= now
  shuffle(reviews)

  newBatch = next up to NEW_PER_SESSION (10) kanji not yet started,
             in curriculum order (WK level, then lesson_position)

  queue = []
  // Option A (recommended): reviews first, then lessons+practice
  queue += reviews as review cards
  for item in newBatch:
    queue += lesson card
    queue += immediate practice card  // optional but good for writing
  run queue sequentially
```

**Curriculum order:** WK `level` ascending, then `lesson_position` (same as WK lesson order within a level). Independent of whether you’ve burned the item on WK — writing track is separate.

**Catch-up / “I might already know this”:**  
Because writing memory is uncertain, default is **free progression from level 1**, not “only WK-unlocked items.” You can skip a level or mark “already know (burn/skip to Guru)” later as a power user feature — not required for MVP.

---

## SRS (local, WK-like)

Mirror WaniKani’s default spaced repetition system (fetch `GET /spaced_repetition_systems` or hardcode the published intervals as fallback).

| Grade | Effect (v1) |
|---|---|
| **Good** | Stage + 1; schedule next interval for new stage |
| **Hard** | Stay at stage (or half-interval); still schedule soon |
| **Again** | Stage down by 1–2 (simple WK-ish penalty); short interval |

- Stage 0 = not yet lessoned  
- After lesson (+ optional first practice) → stage 1+  
- Burn (stage 9) optional; fine to include so old writing items leave the queue  

Writing SRS does **not** affect WK. Export/import progress JSON for backup (especially once on Vercel + multiple devices — storage is per-browser).

---

## Screens

1. **Home** — reviews due, new remaining today / batch size, start session, progress by level.
2. **Session** — single-purpose card UI (prompt → reveal → grade); large type; works on phone propped next to paper.
3. **Lesson substep** — study meaning/reading/glyph/strokes before first grade.
4. **Level browser** (secondary) — browse WK levels, peek stroke order without scheduling.
5. **Settings** — WK API token, new-per-session (default 10), optional unlock mode later, export/import progress, reset writing progress.

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│  Nuxt 4 (Vue 3)                                         │
├──────────────────────┬──────────────────────────────────┤
│  Client              │  Data                            │
│  • Session UI        │  • WK API (subjects, user, SRS)  │
│  • Reveal + strokes  │  • KanjiVG static assets         │
│  • Self-grade        │  • IndexedDB writing progress    │
│  • No drawing layer  │                                  │
└──────────────────────┴──────────────────────────────────┘
```

### Progress isolation

- **WaniKani:** catalog + optional “my WK level” for soft caps / context.
- **This app:** `writing_assignments` (subject id, stage, available_at, counts).
- Never `POST /reviews` to WK for writing.

---

## Data sources

### WaniKani API (read-only)

| Endpoint | Use |
|---|---|
| `GET /user` | Current WK level (display / optional soft gate) |
| `GET /subjects?types=kanji` | Characters, meanings, readings, level, lesson order |
| `GET /spaced_repetition_systems` | Interval table |

Auth: Bearer token + `Wanikani-Revision: 20170710`. Cache subjects hard (static content).

### KanjiVG

- [KanjiVG](https://github.com/KanjiVG/kanjivg) — CC BY-SA 3.0.
- Vendor under `public/kanjivg/` with license files; pin commit/version.
- UI + README attribution:

> Stroke order diagrams from [KanjiVG](https://kanjivg.tagaini.net/), © Ulrich Apel / KanjiVG contributors, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).

Map: `kanji char → Unicode code point hex → /kanjivg/kanji/{cp}.svg`. Fallback if missing: large static character only.

---

## Technical design (Nuxt)

### Layout (target)

```
app/
  pages/
    index.vue           # home / start session
    session.vue         # active session queue
    levels/[level].vue  # optional browser
    settings.vue
  components/
    PromptCard.vue      # English + reading, kanji hidden
    RevealPanel.vue     # glyph + grade buttons
    StrokeOrderDiagram.vue
    SessionProgress.vue
  composables/
    useWritingSrs.ts
    useSessionQueue.ts
    useKanjiVg.ts
    useWkSubjects.ts
  utils/
    srs.ts
    kanjivg.ts
    readings.ts         # pick display reading / meaning
public/
  kanjivg/
```

**Removed from earlier plan:** `WritingCanvas`, pen input, stroke-matching quiz (unless revisited much later).

### Storage (IndexedDB / Dexie)

```ts
writing_assignments: {
  subjectId,       // PK (WK subject id)
  level,
  characters,
  srsStage,
  startedAt,
  availableAt,
  burnedAt,
  incorrectCount,
  correctCount,
  updatedAt,
}
settings: {
  // newPerSession: 10, token, etc.
}
```

### Token / deploy

| Mode | Token |
|---|---|
| Local | Settings UI → localStorage, or `.env` for tooling |
| Vercel | **Paste token in Settings** (localStorage per device) |

Avoid putting a long-lived WK token in public deployment env unless the deploy is password-protected. Progress is per-browser — use **export/import** when switching devices.

### StrokeOrderDiagram

1. Load vendored KanjiVG SVG.  
2. Parse stroke paths in order.  
3. Play / step / show-all controls (same idea as the Greasyfork/Jisho diagram).  
4. Shown only **after Reveal** (and during lessons).

---

## Implementation phases

### Phase 0 — Scaffold ✅

- Nuxt app, git, analysis tooling, this plan.

### Phase 1 — Catalog + stroke reveal

- Settings: token, batch size default 10.
- Load WK kanji subjects; cache.
- Vendor KanjiVG for needed codepoints.
- Level browser + single-item “study” page with stroke animation.
- Attribution footer.

### Phase 2 — Sessions + SRS (MVP product)

- Curriculum queue (level order).
- Session: due reviews → up to 10 new (lesson + practice).
- Prompt = English + reading; Reveal = kanji + strokes; self-grade.
- Home counts; progress persisted.
- Export/import backup.

### Phase 3 — Polish

- Mobile-friendly session UI (large type, fat buttons for “good/again” with pencil in the other hand).
- Session end summary.
- Soft settings: skip item, “I know this” jump stage, adjust batch size.
- Offline: cached subjects + KanjiVG after first load.

### Phase 4 — Optional later

- Vocab writing (multi-character) — out of scope until kanji track works.
- Stats / writing leeches list.
- PWA.
- ~~On-screen drawing~~ — only if you change your mind.

---

## Stack choices (locked)

| Choice | Pick |
|---|---|
| Framework | Nuxt 4 + Vue 3 + TypeScript |
| Input | **Paper + pencil** (no app drawing) |
| Prompt | **English meaning + reading** |
| Grade | Self: Again / Hard / Good |
| New items | **10 per session** (configurable) |
| Session order | Reviews due → new batch |
| Stroke data | KanjiVG (vendored, attributed) |
| Progress | IndexedDB; export/import |
| WK | Read-only catalog |
| Host | Local → Vercel |

---

## Decisions (updated)

| Topic | Decision |
|---|---|
| Drawing on screen | **No** |
| Prompt | English + hiragana/katakana reading |
| Batch size | **10** new / session default |
| Curriculum start | **Level 1 upward** (writing track independent of WK forgetfulness) |
| Scope v1 | **Kanji only** |
| Styling | Minimal CSS, large readable session UI |
| Token | localStorage paste for portability |

Still flexible at build time: exact Hard-grade math; whether lesson includes an immediate practice card; on vs kun preference when both exist.

---

## Success criteria (MVP)

- [ ] Start a session with N due reviews + up to 10 new kanji
- [ ] See English + reading with kanji hidden
- [ ] Reveal shows kanji + KanjiVG stroke order
- [ ] Self-grade updates SRS and next `available_at`
- [ ] Progress survives refresh
- [ ] No drawing UI required
- [ ] Attribution visible; token not committed

---

## Out of scope (explicit)

- Replacing WaniKani
- Syncing writing results into WK SRS
- Scraping Jisho (KanjiVG only)
- Handwriting recognition / canvas tracing
- Multi-kanji vocab compounds (until later)
