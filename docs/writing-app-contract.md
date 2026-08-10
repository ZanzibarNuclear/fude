# 書き方練習 — Functional contract

Contract for **what the writing app must do**, independent of implementation.
Source of truth for product behavior; when code and this doc disagree, either fix the code or amend this contract.

---

## 1. Purpose

**書き方練習 (Fude)** helps the user learn **how to write** WaniKani kanji by hand (stylus, finger, or paper).

| In scope | Out of scope |
| --- | --- |
| Stroke order and handwriting practice | Replacing WaniKani for meanings/readings study |
| Local writing SRS (when due to write) | Writing progress back to WaniKani |
| Optional on-screen drawing | Handwriting recognition / auto-grading of ink |
| WK catalog as content source (read-only) | English as the primary review cue |
| Self-grade of **recall** on reviews | Auto-scoring of stroke quality |

WaniKani remains the system of record for **what** a character means and how it is read. This app focuses on **forming the character**.

Paper remains fully valid: on-screen ink is optional coaching, not a requirement to progress.

---

## 2. Surfaces

| Surface | Role |
| --- | --- |
| **Home** | Status; start **Reviews** or **New Kanji** |
| **Settings** | WaniKani API token; sync catalog; optional progress reset |
| **New Kanji session** | Lesson → workbook practice for unenrolled kanji |
| **Review session** | Recall writing from kana clues; self-grade |

Session chrome:

1. **Quit** abandons the current card **without** completing or grading it.
2. New-kanji **lesson** and **practice** use a **wider** layout than home (workbook + side-by-side study).

---

## 3. Content

### 3.1 Catalog

1. Kanji and supporting vocab come from the **WaniKani API** (read-only pull into app storage).
2. **New** kanji order follows WK **level**, then **lesson position**.
3. Writing curriculum is **independent of WK forgetfulness** — it starts from the beginning of the catalog order for items not yet enrolled in *this* app’s SRS, not from the user’s WK review queue.
4. The app **never** POSTs assignments, reviews, or progress to WaniKani.

### 3.2 Why clues work this way

- English is a WK-style **meaning** cue; for **writing**, readings and words that use the character are closer to real Japanese recall of form.
- Vocab must appear as **kana only**. Showing compounds with kanji (e.g. `水泳`) would print shapes related to the target and spoil the exercise.
- On and kun are listed **separately** so reading knowledge can be used without seeing the glyph.

### 3.3 Clue construction

Shown on **lesson** (reference, glyph also visible) and **review prompt** (glyph hidden).

From a WK **kanji** subject:

| Clue line | Source | Transform |
| --- | --- | --- |
| 音読み | `readings` with type onyomi | To **hiragana**; unique values |
| 訓読み | `readings` with type kunyomi | To **hiragana**; unique values |
| ことば | Up to ~4 amalgamation **vocabulary** subjects | Primary **reading** only, hiragana; prefer same/nearby level; skip empty readings |
| Meaning | Primary / accepted `meanings` on the kanji subject | As stored from WK; see visibility rules below |

Rules:

- **No kanji glyphs** in the clue block on the review prompt.
- If only on or only kun exists, show only the sections that exist.
- Nanori may be omitted.
- **Lesson:** English meanings are shown openly with the readings (glyph also visible for orientation).
- **Review prompt:** The **Meaning** label is always shown; English meanings stay hidden behind a one-shot **Reveal** control (no hide). Emergency disambiguation only — does not reveal the glyph.
- **Review reveal:** Glyph, English meanings, and stroke order are shown so the user can confirm the intended character before self-grading.

### 3.4 Stroke order

- Diagrams from **KanjiVG** (attribution required in the product).
- Animation **auto-plays** when a lesson or review reveal shows the diagram; compact **Play** / **Step** icon controls remain (no All).
- Pace is configurable in Settings: **fast** 0.5s, **medium** 1s (default), **slow** 1.5s per stroke.
- Before Play starts, the character may appear as a **ghost** (full shape, low opacity).

---

## 4. Home

Tabs switch **study tracks**: **Kanji** (this contract) | **Hiragana** | **Katakana** (see `docs/kana-track-contract.md`). Stats and sessions are per-track.

| Metric / control | Meaning |
| --- | --- |
| Reviews due | Enrolled in writing SRS and available now |
| Completed today | First writing enrollment today |
| In progress | Enrolled, not burned |
| New remaining | Catalog kanji not yet enrolled in writing SRS |
| Burned | Highest writing stage |
| **Reviews** | Review session (enabled when due count &gt; 0) |
| **New Kanji** | Learn session (enabled when new remaining &gt; 0) |
| **Next 48 hours** | Forecast of *upcoming* reviews (`available_at` after now, within 48h), grouped by local day; expand a day for per-hour totals |

Requires API token and synced catalog before sessions are useful.

The forecast is a **heads-up only** (already-due items stay in **Reviews due**, not double-counted in the forecast). Aggregation runs on the server by hour so the home page does not re-scan full assignment rows for this widget.

---

## 5. Sessions

Sessions are **split**:

| Mode | Queue |
| --- | --- |
| **Reviews** | Enrolled items with `available_at <= now`, not burned; may be shuffled |
| **New Kanji** | All catalog kanji not yet enrolled, in WK level / lesson order; user may stop anytime |

There is no single mixed queue that forces “reviews first then a cap of N new” in one run — the user chooses the mode from home. New queue is **not** capped at 10; exit whenever.

---

## 6. New Kanji flow

```
Lesson (see + short trace) → Practice workbook → Done (enroll + next) | Quit
```

### 6.1 Lesson

**Goal:** Introduce the character before freehand drills.

| Must show | Behavior |
| --- | --- |
| Large kanji glyph | Character under study |
| Meanings (if available) | Orientation only |
| Reading / vocab clues | §3.3 |
| Stroke order | Play / Step (icons) |
| Single **trace** pad | Ghost under ink; optional drawing |
| **Practice** | Go to workbook (**does not** enroll) |
| **Quit** | Leave; item stays **new** |

### 6.2 Practice (workbook)

**Goal:** Paper-workbook style drills. **No** readings, **no** grade of ink.

| Region | Content |
| --- | --- |
| Top | Large glyph for reference only (no level / queue chrome) |
| Upper left | Stroke order (same size class as lesson) |
| Upper right | **Trace**: two rows of ghost-backed squares |
| Below | **Practice**: two rows × five empty squares |
| Cell size | ~half the lesson single pad, to reduce scrolling |

| Control | Effect |
| --- | --- |
| **Done** | **Complete** (enroll) → next item’s **lesson** (or session complete) |
| **Quit** (nav) | Leave **without** complete; still new |

### 6.3 Enrollment (**Done** only)

1. Item becomes **enrolled** in local writing SRS.
2. Stage **Apprentice 1** (first review stage).
3. **Due immediately** for Reviews (same-day reinforce).
4. First **review** grade is the first real SRS step after that.

Opening a lesson or drawing without **Done** must **not** enroll.

---

## 7. Review flow

```
Prompt (clue, kanji hidden) → write (optional) → Check Answer → self-grade
  → 正解: next due
  → 大変 / ダメ: practice workbook → Done (next review or home)
```

### 7.1 Prompt

| Must show | Must not show |
| --- | --- |
| Kana clues (§3.3) | Target kanji glyph |
| Optional blank freehand pad | Stroke diagram (until check) |
| **Meaning** label + **Reveal** (meanings replace the button; no hide) | Meaning forced open |
| **Check Answer** | — |

### 7.2 Check Answer (same card — not a separate page)

Clues and ink stay visible. **Check Answer** keeps the same pad size (so ink does not shift) and lays out:

| Region | Content |
| --- | --- |
| Top | Same clue block as prompt (including any emergency Meaning) |
| Side-by-side | **Your writing** (left, read-only, stroke count) · **Stroke order** (right, auto-plays; no second meanings block) |
| Below | Self-grade **正解** / **大変** / **ダメ** |

No full-screen swap; compact side-by-side compare.

### 7.3 After grade

| Grade | Immediate next step |
| --- | --- |
| **正解** | Next due review (or session complete) |
| **大変** or **ダメ** | Workbook practice (glyph + stroke order + drills). Grade is **already saved**. Single **Done** → next review, or **home** if that was the last item. |

**Quit** mid-card before grading applies **no** grade. Quit during post-grade practice leaves the grade saved.

---

## 8. Drawing (functional)

1. Pads accept pointer input (mouse, pen, touch) where available.
2. **Ghost**: faint full-character guide under ink (KanjiVG when available).
3. Workbook cells are compact (ink only; no per-cell undo required).
4. Standalone pads (lesson trace, review) offer **Clear** only (full wipe; no stroke undo).
5. Ink is **ephemeral** — not required to persist or drive SRS.
6. Progress is never blocked solely because the user did not draw.

---

## 9. Writing SRS

Local ladder, independent of the user’s WaniKani account SRS. Progress lives only in the app database.

### 9.1 Lifecycle

| State | Rule |
| --- | --- |
| **New** | Not enrolled — still in New Kanji queue |
| **Enrolled** | Completed new practice via **Done** |
| **Due** | Enrolled, stage 1–8, `available_at <= now` |
| **Burned** | Stage 9; out of review queue |

### 9.2 Stages and intervals

Stage names are WK-flavored labels. **Interval hours** apply to the stage you **land on** after a grade (used when scheduling `available_at`):

| Stage | Name | Hours until next due (after landing here) |
| --- | --- | --- |
| 1 | Apprentice 1 | 4 |
| 2 | Apprentice 2 | 8 |
| 3 | Apprentice 3 | 24 |
| 4 | Apprentice 4 | 48 |
| 5 | Guru 1 | 168 (~1 week) |
| 6 | Guru 2 | 336 (~2 weeks) |
| 7 | Master | 720 (~1 month) |
| 8 | Enlightened | 2880 (~4 months) |
| 9 | Burned | never due |

Scheduling snaps `available_at` down to the hour (minutes/seconds cleared).

### 9.3 First completion (**Done** on new practice)

When an item has **never** been graded before (`correctCount + incorrectCount === 0`):

- Set stage **1** (Apprentice 1).
- Set `available_at` to **now** (due for Reviews immediately).
- **Do not** run the normal “Good advances stage” step yet — the next review is the first real SRS move.
- (Internally this path still records a grade of `good` for counting; the stage effect is fixed to “enroll at 1, due now”.)

### 9.4 Review grades (after enrollment)

UI labels → internal grade: **正解** → `good`, **大変** → `hard`, **ダメ** → `again`.

| Button | Stage change | Next due |
| --- | --- | --- |
| **正解** | `stage = min(9, stage + 1)` | Interval for the **new** stage (table above). 正解 at 8 → stage 9 burned. |
| **大変** | **No change** (stage stays put) | **Half** of the current stage’s interval hours, minimum **4 hours** |
| **ダメ** | `stage = max(1, stage - 1)` | Interval for the **resulting** stage (moves **backward** one step, then reschedules from there) |

Examples (already enrolled):

- Stage 3 + **正解** → stage 4, due in 48h.  
- Stage 3 + **大変** → stage 3, due in `max(4, 24/2)` = 12h.  
- Stage 3 + **ダメ** → stage 2, due in 8h.  
- Stage 1 + **ダメ** → stage 1 (floor), due in 4h.

### 9.5 Counters

- **正解** and **大変** increment `correctCount`.  
- **ダメ** increments `incorrectCount`.  
- “Enrolled / in SRS” for home and New queue is “has at least one graded answer” (`correctCount + incorrectCount > 0`).

---

## 10. Settings

1. **API token** — shown masked; pencil enters edit mode (Save / Cancel). Not required for other prefs.
2. **Stroke animation** speed — dropdown only; **auto-saves** on change (fast / medium / slow = 0.5s / 1s / 1.5s per stroke).
3. **Sync catalog** — read-only pull from WK; re-sync occasionally to keep up with WK changes; writing progress stays intact.
4. **Clear Progress** — wipe practice history when restarting (catalog kept).

---

## 11. Product constraints

| Constraint | Intent |
| --- | --- |
| Personal tool | No multi-user product requirements |
| Stylus-friendly | Lesson and practice usable on a pen display |
| KanjiVG attribution | Visible via **Credits** in the hamburger menu |
| Optional ink | Paper always acceptable |

---

## 12. Acceptance snapshots

1. **New → Quit** on lesson or practice → same kanji still under New Kanji.  
2. **New → Practice → Done** → leaves New; due under Reviews; next lesson (or session complete).  
3. **New → Practice → Quit** → still new (not enrolled).  
4. **Practice** shows **no** on/kun/ことば; lesson and review prompt still use §3.3.  
5. **Review** prompt never shows the target kanji before **Check Answer**.  
6. Sync never uploads writing progress.  
7. Clues are hiragana-only readings; no English/kanji in the clue block.  
8. Review **正解** advances stage; **ダメ** decreases stage (min 1); **大変** keeps stage and shortens wait.

---

## 13. Changelog

| Date | Change |
| --- | --- |
| 2026-08-08 | Initial contract; SRS section expanded to match coded intervals and grades; non-goals removed. |
| 2026-08-08 | Review grade labels: 正解 / 大変 / ダメ. |
| 2026-08-08 | Home: 48h upcoming-review forecast (day groups, hour drilldown). |
| 2026-08-09 | Review prompt: emergency English meanings; reveal shows glyph + meanings. |
| 2026-08-09 | Stroke auto-play + speed setting; drawing Clear only; Settings sync card. |
| 2026-08-09 | Settings UX: masked token + pencil, auto-save stroke speed, Clear Progress. |
| 2026-08-09 | Review: 大変/ダメ opens reinforce practice before next due. |
| 2026-08-09 | Practice workbook: single Done for learn and review; no queue chrome. |
| 2026-08-09 | Review reveal stays on-page: stroke order beside writing + grades. |
| 2026-08-09 | Credits modal; footer copyright for Atomic Ambitions. |
| 2026-08-09 | Hamburger nav (Credits, Settings); brand goes home. |
| 2026-08-10 | Parallel kana tracks — see `docs/kana-track-contract.md`. |
| 2026-08-10 | Multi-user: Better Auth magic link + per-user assignments/settings. |
