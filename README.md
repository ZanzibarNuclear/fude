# 筆 / 書き方練習

Fude for kanji writing practice.

Personal tools around [WaniKani](https://www.wanikani.com/):

1. **Reset analysis** — `analysis/` (see `analysis/RESET_ANALYSIS.md`).
2. **書き方練習** — Nuxt app: stylus or paper writing with kana-only clues, SRS in Neon, [KanjiVG](https://kanjivg.tagaini.net/) stroke order.

## Writing app (quick start)

```bash
cp .env.example .env   # optional; token can also be pasted in Settings UI
npm install
npm run dev
```

Open the app → **Settings** → paste your WaniKani API token → **Save & sync catalog** → **Home** → **Start session**.

### How a session works

1. Reviews due (local SRS), then up to **10 new** kanji (configurable).
2. **Lesson:** see character + readings/vocab clues + stroke order.
3. **Practice/Review clue (no English, no kanji glyphs):**
   - 音読み / 訓読み in hiragana
   - ことば — a few vocab **readings** in hiragana only
4. Write on **paper** with a pencil.
5. **Check Answer** → stroke order beside writing → self-grade 正解 / 大変 / ダメ.

Progress and catalog are stored in **Neon Postgres** (`DATABASE_URL`). Sync still only _reads_ from WaniKani.

**Accounts:** magic-link sign-in (Better Auth + Resend). See [docs/auth-setup.md](docs/auth-setup.md).

### Attribution

Stroke order diagrams from [KanjiVG](https://kanjivg.tagaini.net/), © Ulrich Apel / contributors, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).

Kanji catalog via the WaniKani API for personal learning. Writing progress never writes back to WaniKani.

## Analysis

```bash
# WANIKANI_API_TOKEN in .env
python3 analysis/reset_analysis.py --force
```

## Docs

- [Writing app functional contract](./docs/writing-app-contract.md) — product behavior / requirements
- [Neon setup](./docs/neon-setup.md)
- [Reset analysis report](./analysis/RESET_ANALYSIS.md)
