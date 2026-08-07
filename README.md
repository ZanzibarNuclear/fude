# wanikani-assist

Personal tools around [WaniKani](https://www.wanikani.com/):

1. **Reset analysis** — research script that recommends how far to reset after a long break (`analysis/`).
2. **Writing practice app** — Nuxt app for learning to *write* kanji with WK levels/SRS pacing and [KanjiVG](https://kanjivg.tagaini.net/) stroke order (planned; see `docs/PLAN_2_WRITING_APP.md`).

## Setup

```bash
cp .env.example .env
# put your WaniKani API token in .env

npm install
npm run dev
```

### Reset analysis

```bash
python3 analysis/reset_analysis.py --force
# writes analysis/RESET_ANALYSIS.md
```

## Security

- Never commit `.env` or API tokens.
- Analysis cache under `analysis/cache/` is gitignored (personal progress data).
- If a token was shared in chat or committed by mistake, **revoke/rotate it** in WaniKani settings.

## License / attribution

App code: private/personal unless otherwise noted.

Stroke order data (when vendored): **KanjiVG**, © Ulrich Apel / contributors, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).

WaniKani subject content is © Tofugu / WaniKani; used for personal learning via their API. Not for resale or multi-tenant commercial apps without respecting their terms and subscription limits.

## Docs

- [Reset analysis report](./analysis/RESET_ANALYSIS.md)
- [Plan 2 — writing app](./docs/PLAN_2_WRITING_APP.md)
