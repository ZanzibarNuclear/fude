# Kana writing tracks — functional contract

Parallel **hiragana** and **katakana** tracks in 書き方練習. Complements the kanji track (`writing-app-contract.md`); does not replace it.

---

## 1. Purpose

Learn **how to write** kana by hand with the same SRS and session patterns as kanji.

| In scope | Out of scope (v1) |
| --- | --- |
| Hiragana + katakana as **separate** tracks | Yōon (きゃ…), small kana (っゃゅょ…), ゐ/ゑ |
| Basic 46 + dakuten/handakuten | Opposite-script drills (write か as カ) |
| KanjiVG stroke order (same as kanji) | WaniKani catalog / API for kana |
| Independent SRS progress per track | Sharing review queues across tracks |

---

## 2. Curriculum

Static list in `app/utils/kana-curriculum.ts` (no Neon catalog for glyphs).

### 2.1 Order per script

1. **Basic monographs (46)** — modern gojūon without ゐ/ゑ:  
   あ行 → か → さ → た → な → は → ま → や → ら → わ/を → ん  
   (same order for katakana ア…).
2. **Variations** after the 46, row order:  
   **g** (が…) → **z** (ざ…) → **d** (だ…) → **b** (ば…) → **p** (ぱ…).

Romaji labels use common Hepburn-style cues (`shi`, `chi`, `tsu`, `fu`, `ji`, `di`/`du` for ぢ/づ).

### 2.2 Subject ids

`subject_id = 2_000_000 + Unicode code point` so assignments never collide with WaniKani subject ids. Track is inferred from the code point (hiragana vs katakana block).

---

## 3. Home

Tabs: **Kanji** | **Hiragana** | **Katakana**.

Each tab shows its own stats, **Reviews** / **New …** buttons, and 48h forecast for that track only.

- Kana tabs work **without** a WK API token.
- Kanji tab still requires token + synced catalog.

Session links: `/session?track=hiragana|katakana|kanji&mode=review|new`.

---

## 4. Sessions (same shape as kanji)

### 4.1 New

```
Lesson (glyph + romaji + stroke + trace) → Practice workbook → Done (enroll + next)
```

- **Done** enrolls at Apprentice 1, due immediately for reviews.
- **Quit** before Done leaves the item new.

### 4.2 Review

```
Prompt (romaji only) → write → Check Answer → grade
  → 正解: next
  → 大変 / ダメ: practice → Done → next (or home if last)
```

---

## 5. SRS

Identical intervals and grade rules to the writing-app contract §9. Progress lives in the same `assignments` table, filtered by track on the client/API.

---

## 6. Stroke data

KanjiVG SVG by code point (same CDN helper as kanji). Credits still cover KanjiVG.

---

## 7. Changelog

| Date | Change |
| --- | --- |
| 2026-08-10 | Initial kana tracks: full 46 + dakuten/handakuten; parallel home tabs; shared session UI. |
