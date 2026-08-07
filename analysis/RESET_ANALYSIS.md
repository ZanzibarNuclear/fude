# WaniKani Reset Analysis

- **User:** toko-toko-yukkuri
- **Current level:** 23 (after prior reset from ~25)
- **Generated:** 2026-08-07
- **Started items analyzed:** 3,777
- **Assignments / stats / subjects pulled:** 9,306 / 9,296 / 3,939

> **Method note:** WaniKani no longer exposes per-session review history via the API (`GET /reviews` is deprecated/empty). This report uses lifetime accuracy, current SRS stages, demotions, and the live review queue.

---

## Recommendation

### Primary: **do not reset further — stay at level 23**

Your levels **1–22 look healthy by every structural metric**. Resetting again would re-teach a large block of material you already hold at Guru+/Burned, which is usually the wrong cure after a long break.

| Signal | What your account shows |
|---|---|
| Mean accuracy by level (1–22) | **96–100%** everywhere |
| Apprentice share (1–22) | **~0–4%** per level (only **63** apprentice items below 23) |
| Guru+ share (1–22) | **~96–100%** |
| Demoted (passed before, now Apprentice) | **42** items total, scattered — not a collapsed band |
| Live review queue | **327** due; mostly Master/Enlightened (**259** at SRS 7–8), only **42** Apprentice |
| Level 23 | Fresh start: **10** items, all Apprentice (expected after 25→23 reset) |

**What feels bad is almost certainly not “levels 1–22 are rotten.”** After 8 months off, a queue full of Enlightened/Master reviews produces a steady drip of misses even at ~97% accuracy. On ~300 reviews, a 3–5% miss rate is still ~10–15 fails — and those stick in memory more than the hundreds correct.

### Secondary (only if you want a psychological clean slate)

| Option | Target | When it makes sense |
|---|---|---|
| **Stay (recommended)** | **23** | Data-backed default |
| Soft upper trim | **21** | If L21–22 leeches/ demotions annoy you most (error rates peak slightly: L21 **4.6%**, L22 **3.7%**) |
| Deeper redo | **18–20** | Only if you want fewer long-interval reviews while you rebuild confidence — **not** because lower levels failed |

Resetting to **22** alone is nearly a no-op (you’re already at 23 with only a handful of L23 items). If you reset at all, jump meaningfully (e.g. **20** or **18**), or don’t bother.

### Practical plan without another reset

1. **Pause new lessons** until the 327 queue and Apprentice pile are calm.
2. **Extra Study / recent mistakes** on the leech list below (especially vocab).
3. Expect **volume pain** for 1–2 weeks of re-awakening Enlightened items; that is normal post-hiatus, not a signal to nuke to level 10.
4. Re-evaluate in 2 weeks: if Apprentice count climbs past ~150 and demotions cluster in a band, *then* consider a reset into that band.

---

## Per-level health

| Lvl | n | Mean% | Med% | Appr% | Guru+% | Burn% | Error rate* | Flag |
|---:|---:|---:|---:|---:|---:|---:|---:|:---|
| 1 | 80 | 99 | 100 | 0 | 100 | 100 | 0.9% | solid |
| 2 | 147 | 99 | 100 | 0 | 100 | 96 | 0.9% | solid |
| 3 | 130 | 100 | 100 | 1 | 99 | 95 | 0.7% | solid |
| 4 | 191 | 99 | 100 | 1 | 99 | 95 | 1.0% | solid |
| 5 | 213 | 99 | 100 | 2 | 98 | 93 | 0.9% | solid |
| 6 | 183 | 99 | 100 | 1 | 99 | 91 | 1.4% | solid |
| 7 | 181 | 98 | 100 | 2 | 98 | 83 | 2.5% | solid |
| 8 | 181 | 99 | 100 | 0 | 100 | 89 | 1.9% | solid |
| 9 | 207 | 98 | 100 | 4 | 96 | 81 | 2.6% | solid |
| 10 | 208 | 98 | 100 | 3 | 97 | 52 | 3.2% | solid (less burned) |
| 11 | 194 | 97 | 100 | 3 | 97 | 50 | 3.3% | solid |
| 12 | 199 | 98 | 100 | 1 | 99 | 55 | 2.8% | solid |
| 13 | 174 | 98 | 100 | 1 | 99 | 52 | 2.4% | solid |
| 14 | 170 | 99 | 100 | 1 | 99 | 11 | 1.4% | solid (young burns) |
| 15 | 175 | 98 | 100 | 2 | 98 | 1 | 2.3% | solid |
| 16 | 171 | 98 | 100 | 2 | 98 | 2 | 2.2% | solid |
| 17 | 167 | 99 | 100 | 1 | 99 | 0 | 1.9% | solid |
| 18 | 163 | 99 | 100 | 0 | 100 | 0 | 1.9% | solid |
| 19 | 156 | 99 | 100 | 3 | 97 | 1 | 2.1% | solid |
| 20 | 156 | 98 | 100 | 1 | 99 | 0 | 2.1% | solid |
| 21 | 146 | 96 | 100 | 3 | 97 | 0 | **4.6%** | slightly softer |
| 22 | 175 | 97 | 100 | 3 | 97 | 0 | **3.7%** | slightly softer |
| 23 | 10 | 100 | 100 | 100 | 0 | 0 | 0.0% | new after reset |

\*Lifetime incorrect / (correct + incorrect) for meaning+reading combined.

Burn % drops after ~L10 because those items are newer in your history (you haven’t had full burn cycles), **not** because you forgot them — Guru+ stays ~97%+.

---

## Where the pain actually is

### Live queue composition (327 due)

| SRS band | Count | Role in “this feels hard” |
|---|---:|---|
| Apprentice (1–4) | 42 | Real leeches / new L23 |
| Guru (5–6) | 26 | Mild |
| Master (7) | 83 | Long-interval re-awakening |
| Enlightened (8) | 176 | **Main volume** after hiatus |

Most of the queue is high-SRS material. Missing a few of these feels catastrophic (“I forgot everything”) even when overall retention is fine.

### Apprentice by level (73 total)

Clustered a bit at **L9–11**, **L21–22**, and all of **L23** — not a freefall from L1.

### Demotions (passed → Apprentice again): 42

Worst offenders include: 叶 (L21), 丸ごと (L4), 由来 (L15), 配る (L10), 失う (L7), 位置 (L22), 減 (L19), etc. These are **surgical Extra Study targets**, not a reason to reset to level 15.

### Broken streaks proxy

Items with a long historical max streak but current streak ≤1: **heaviest at L10–13 and L21–22**. That matches “I came back and started missing things in the middle/upper band,” while **lifetime accuracy still looks fine** (one recent miss barely moves a long correct history).

---

## Top problem items (leeches)

| Chars | Type | Lvl | Acc% | Incorrect | SRS |
|---|---|---:|---:|---:|---:|
| 叶 | kanji | 21 | 67 | 11 | 3 |
| 付き合う | vocabulary | 16 | 50 | 2 | 1 |
| 丸ごと | vocabulary | 4 | 76 | 9 | 1 |
| 他所 | vocabulary | 8 | 78 | 9 | 5 |
| 配る | vocabulary | 10 | 84 | 10 | 3 |
| 失う | vocabulary | 7 | 84 | 9 | 4 |
| 交わる | vocabulary | 9 | 86 | 8 | 4 |
| 思想 | vocabulary | 13 | 84 | 7 | 4 |
| 保つ | vocabulary | 9 | 84 | 7 | 6 |
| 由来 | vocabulary | 15 | 82 | 6 | 3 |
| 位置 | vocabulary | 22 | 85 | 4 | 2 |
| 減 | kanji | 19 | 83 | 4 | 4 |
| 叶う | vocabulary | 21 | 82 | 3 | 3 |
| 諦 | kanji | 22 | 87 | 3 | 4 |

Full ranked list also lives in the analysis script output / re-run with `python3 analysis/reset_analysis.py`.

---

## Bottom line

| Question | Answer |
|---|---|
| How far back should you reset? | **Nowhere — stay at 23.** |
| Is 23→22 useful? | **No** (too shallow). |
| If you reset anyway? | Prefer **20** or **18** for a real re-run of the softest upper band — optional, not indicated. |
| What should you do this week? | Clear queue, Extra Study leeches, **no new lessons** until Apprentice is boring again. |

The 25→23 reset already dropped the unfinished top; the API does not show a ruined foundation under that.
