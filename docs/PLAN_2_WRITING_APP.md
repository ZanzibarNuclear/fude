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
│  音読み  いち ・ いつ                   │
│  訓読み  ひと                           │
│                                         │
│  ことば                                 │
│  いち  /  ひとり  /  ひとつ             │
│  (vocab readings only — all hiragana)   │
│                                         │
│  [ Write it on paper ]                  │
│  [ Reveal ]                             │
└─────────────────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────┐
│  Reveal                                 │
│                                         │
│  一   (+ large character)               │
│  Stroke order animation (KanjiVG)       │
│  (optional: meanings for confirmation)  │
│                                         │
│  How did you do?                        │
│  [ Again ]  [ Hard ]  [ Good ]          │
└─────────────────────────────────────────┘
```

| Step | Behavior |
|---|---|
| **Prompt** | **No English.** Show **on’yomi** and **kun’yomi** (as hiragana) plus a few **vocabulary readings** (hiragana only). Never show kanji glyphs in the clue — that would give away the shape you’re trying to recall. |
| **Write** | Pencil on practice paper. No canvas / stylus capture. |
| **Reveal** | Kanji character + KanjiVG stroke order (+ optional English meanings after reveal only). |
| **Self-grade** | Again / Hard / Good → local SRS. |

### Why this clue design

- English is a WK-style meaning recall cue; for **writing**, readings + words that use the character are closer to real Japanese recall.
- Vocab must appear as **kana only**. Showing `水泳` would print the target (or related) kanji and spoil the exercise.
- On/kun listed separately so you can still use reading knowledge without seeing the form.

### Session model

1. **Reviews due** first (`available_at <= now`), shuffled.
2. Up to **10 new kanji** (default, configurable) in WK level / lesson order.
3. Each new item: short **lesson** (see glyph + strokes) → immediate practice card (clue → write → reveal → grade).

---

## Goals

| Goal | Detail |
|---|---|
| Prompt | On + kun (hiragana) + vocab readings (hiragana) |
| No spoilers | No kanji and no English in the clue |
| Interaction | Paper + pencil; reveal + stroke order |
| Grading | Self: Again / Hard / Good |
| New items | 10 per session default |
| Reviews | WK-like SRS, local |
| Content | WK kanji, level order |
| Strokes | KanjiVG (+ attribution) |

---

## Clue construction (detail)

From a WK **kanji** subject:

| Clue line | Source | Transform |
|---|---|---|
| 音読み | `readings` where `type === 'onyomi'` | katakana → hiragana; join unique |
| 訓読み | `readings` where `type === 'kunyomi'` | same (drop okurigana markers if any awkwardness) |
| ことば | Up to ~4 amalgamation **vocabulary** subjects | primary **reading** only, hiragana; prefer same/nearby level; skip if reading empty |

Nanori optional (omit in v1 unless useful).

If a kanji has only on or only kun, show the section that exists.

**Reveal panel** may show primary English meaning(s) small, under the glyph, so you can confirm you wrote the intended character when readings are ambiguous.

---

## Session algorithm

```
reviews = started assignments with available_at <= now  (shuffle)
newBatch = next ≤10 not-started kanji in level, lesson_position order
queue = review cards + (lesson + practice) per new item
```

Curriculum is independent of WK forgetfulness (starts level 1). Writing SRS never POSTs to WK.

---

## SRS (local, WK-like)

| Grade | Effect |
|---|---|
| Good | stage + 1; schedule interval for new stage |
| Hard | stay at stage; shorter/same interval |
| Again | stage down (min 1); short interval |

Stages 1–8 active; 9 = burned (out of queue).

---

## Stack

Nuxt 4 + Vue 3 + TypeScript · KanjiVG (CDN or vendored) · localStorage/IndexedDB progress · WK read-only API · paper input only.

---

## Phases

- **Phase 0** ✅ scaffold  
- **Phase 1–2** ✅ MVP build (this iteration): sync, session, clues, reveal, SRS  
- **Phase 3** polish after you try it  

---

## Success criteria (MVP)

- [x] Clues are on/kun + vocab, all kana, no English/kanji in prompt  
- [x] Session: reviews + up to 10 new  
- [x] Reveal + stroke order + self-grade  
- [x] Progress persists  
- [x] KanjiVG attribution  

## Out of scope

On-screen drawing, WK writeback, English-as-clue, showing kanji in clues.
