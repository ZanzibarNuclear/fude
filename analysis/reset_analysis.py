#!/usr/bin/env python3
"""WaniKani reset-level recommendation from assignments + review statistics."""

from __future__ import annotations

import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import defaultdict
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path

API_BASE = "https://api.wanikani.com/v2"
REVISION = "20170710"
ROOT = Path(__file__).resolve().parents[1]
CACHE_DIR = Path(__file__).resolve().parent / "cache"
CACHE_DIR.mkdir(exist_ok=True)

# SRS stage bands (default WK system stages 0-9)
STAGE_BANDS = [
    (0, 0, "Lesson"),
    (1, 4, "Apprentice"),
    (5, 6, "Guru"),
    (7, 7, "Master"),
    (8, 8, "Enlightened"),
    (9, 9, "Burned"),
]


def load_token() -> str:
    env_path = ROOT / ".env"
    if env_path.exists():
        for line in env_path.read_text().splitlines():
            line = line.strip()
            if line.startswith("WANIKANI_API_TOKEN="):
                return line.split("=", 1)[1].strip().strip('"').strip("'")
    token = os.environ.get("WANIKANI_API_TOKEN")
    if not token:
        sys.exit("WANIKANI_API_TOKEN not set (env or .env)")
    return token


class WKClient:
    def __init__(self, token: str):
        self.token = token
        self._remaining = 60

    def _request(self, url: str) -> dict:
        req = urllib.request.Request(
            url,
            headers={
                "Authorization": f"Bearer {self.token}",
                "Wanikani-Revision": REVISION,
            },
        )
        while True:
            try:
                with urllib.request.urlopen(req) as resp:
                    remaining = resp.headers.get("RateLimit-Remaining")
                    if remaining is not None:
                        self._remaining = int(remaining)
                    return json.load(resp)
            except urllib.error.HTTPError as e:
                if e.code == 429:
                    reset = e.headers.get("RateLimit-Reset")
                    wait = 5
                    if reset:
                        wait = max(1, int(reset) - int(time.time()) + 1)
                    print(f"  rate limited, sleeping {wait}s...", file=sys.stderr)
                    time.sleep(wait)
                    continue
                body = e.read().decode("utf-8", errors="replace")
                raise RuntimeError(f"HTTP {e.code} for {url}: {body}") from e

    def get_collection(self, path: str, params: dict | None = None) -> list[dict]:
        qs = urllib.parse.urlencode(params or {}, doseq=True)
        url = f"{API_BASE}/{path}"
        if qs:
            url = f"{url}?{qs}"
        items: list[dict] = []
        page = 0
        while url:
            page += 1
            if self._remaining < 3:
                time.sleep(1)
            print(f"  fetching {path} page {page}...", file=sys.stderr)
            body = self._request(url)
            items.extend(body.get("data") or [])
            url = (body.get("pages") or {}).get("next_url")
        return items

    def get_resource(self, path: str) -> dict:
        return self._request(f"{API_BASE}/{path}")


def cache_path(name: str) -> Path:
    return CACHE_DIR / name


def load_or_fetch(name: str, fetcher, force: bool = False):
    path = cache_path(name)
    if path.exists() and not force:
        age = time.time() - path.stat().st_mtime
        if age < 3600:  # 1h cache for iterative runs
            print(f"  using cache {name} ({age:.0f}s old)", file=sys.stderr)
            return json.loads(path.read_text())
    data = fetcher()
    path.write_text(json.dumps(data))
    return data


def band_name(stage: int) -> str:
    for lo, hi, name in STAGE_BANDS:
        if lo <= stage <= hi:
            return name
    return f"stage_{stage}"


@dataclass
class Item:
    subject_id: int
    level: int
    subject_type: str
    characters: str
    srs_stage: int
    percentage_correct: int | None
    meaning_correct: int
    meaning_incorrect: int
    reading_correct: int
    reading_incorrect: int
    meaning_current_streak: int
    reading_current_streak: int
    burned: bool
    passed: bool
    started: bool
    unlocked: bool


def build_items(assignments, stats, subjects) -> list[Item]:
    subj_by_id = {s["id"]: s for s in subjects}
    stats_by_sid = {s["data"]["subject_id"]: s["data"] for s in stats}
    items: list[Item] = []
    for a in assignments:
        d = a["data"]
        sid = d["subject_id"]
        subj = subj_by_id.get(sid)
        if not subj:
            continue
        sd = subj["data"]
        st = stats_by_sid.get(sid, {})
        chars = sd.get("characters") or sd.get("slug") or "?"
        items.append(
            Item(
                subject_id=sid,
                level=sd["level"],
                subject_type=subj["object"],
                characters=chars if isinstance(chars, str) else str(chars),
                srs_stage=d.get("srs_stage") or 0,
                percentage_correct=st.get("percentage_correct"),
                meaning_correct=st.get("meaning_correct") or 0,
                meaning_incorrect=st.get("meaning_incorrect") or 0,
                reading_correct=st.get("reading_correct") or 0,
                reading_incorrect=st.get("reading_incorrect") or 0,
                meaning_current_streak=st.get("meaning_current_streak") or 0,
                reading_current_streak=st.get("reading_current_streak") or 0,
                burned=bool(d.get("burned_at")),
                passed=bool(d.get("passed_at")),
                started=bool(d.get("started_at")),
                unlocked=bool(d.get("unlocked_at")),
            )
        )
    return items


def pct(n: int, d: int) -> float:
    return (100.0 * n / d) if d else 0.0


def median(vals: list[float]) -> float:
    if not vals:
        return 0.0
    s = sorted(vals)
    m = len(s) // 2
    if len(s) % 2:
        return float(s[m])
    return (s[m - 1] + s[m]) / 2.0


def analyze(items: list[Item], current_level: int) -> dict:
    by_level: dict[int, list[Item]] = defaultdict(list)
    for it in items:
        if it.unlocked or it.started:
            by_level[it.level].append(it)

    level_rows = []
    for level in range(1, current_level + 1):
        group = by_level.get(level, [])
        started = [i for i in group if i.started]
        with_stats = [i for i in started if i.percentage_correct is not None]
        accuracies = [float(i.percentage_correct) for i in with_stats]

        band_counts = defaultdict(int)
        for i in started:
            band_counts[band_name(i.srs_stage)] += 1

        apprentice = sum(1 for i in started if 1 <= i.srs_stage <= 4)
        guru_plus = sum(1 for i in started if i.srs_stage >= 5)
        burned = sum(1 for i in started if i.srs_stage >= 9)
        low_acc = sum(1 for i in with_stats if (i.percentage_correct or 0) < 70)
        mid_acc = sum(1 for i in with_stats if (i.percentage_correct or 0) < 80)
        leeches = []
        for i in with_stats:
            total_inc = i.meaning_incorrect + i.reading_incorrect
            total_cor = i.meaning_correct + i.reading_correct
            if total_inc >= 3 and (i.percentage_correct or 100) < 85:
                leeches.append(i)
            elif total_inc >= 5:
                leeches.append(i)

        # Type breakdown for started items
        type_acc: dict[str, list[float]] = defaultdict(list)
        type_app: dict[str, int] = defaultdict(int)
        type_n: dict[str, int] = defaultdict(int)
        for i in started:
            type_n[i.subject_type] += 1
            if 1 <= i.srs_stage <= 4:
                type_app[i.subject_type] += 1
            if i.percentage_correct is not None:
                type_acc[i.subject_type].append(float(i.percentage_correct))

        level_rows.append(
            {
                "level": level,
                "started": len(started),
                "with_stats": len(with_stats),
                "mean_acc": sum(accuracies) / len(accuracies) if accuracies else None,
                "median_acc": median(accuracies) if accuracies else None,
                "pct_apprentice": pct(apprentice, len(started)),
                "pct_guru_plus": pct(guru_plus, len(started)),
                "pct_burned": pct(burned, len(started)),
                "pct_low_acc": pct(low_acc, len(with_stats)),
                "pct_below_80": pct(mid_acc, len(with_stats)),
                "leech_count": len(leeches),
                "band_counts": dict(band_counts),
                "type_mean_acc": {
                    t: (sum(v) / len(v) if v else None) for t, v in type_acc.items()
                },
                "type_pct_apprentice": {
                    t: pct(type_app[t], type_n[t]) for t in type_n
                },
                "type_n": dict(type_n),
                "items": started,
            }
        )

    # Global leeches
    all_started = [i for i in items if i.started and i.percentage_correct is not None]
    leech_scores = []
    for i in all_started:
        total_inc = i.meaning_incorrect + i.reading_incorrect
        total = total_inc + i.meaning_correct + i.reading_correct
        if total < 3:
            continue
        # Higher score = worse
        score = (100 - (i.percentage_correct or 100)) + total_inc * 2
        if (i.percentage_correct or 100) < 90 or total_inc >= 3:
            leech_scores.append((score, i))
    leech_scores.sort(key=lambda x: -x[0])

    # Recommendation: walk high -> low, find healthy prefix
    # Healthy level criteria (tunable)
    def is_healthy(row: dict) -> bool:
        if not row["started"] or row["mean_acc"] is None:
            return False
        # After long break, allow slightly softer thresholds for lower levels
        return (
            row["mean_acc"] >= 85
            and row["median_acc"] >= 85
            and row["pct_guru_plus"] >= 60
            and row["pct_apprentice"] <= 30
            and row["pct_low_acc"] <= 20
        )

    def is_weak(row: dict) -> bool:
        if not row["started"] or row["mean_acc"] is None:
            return True
        return (
            row["mean_acc"] < 80
            or row["pct_apprentice"] > 40
            or row["pct_guru_plus"] < 50
            or row["pct_low_acc"] > 25
        )

    # Find highest L such that levels 1..L are mostly healthy
    # Also find "cliff" where weakness starts clustering
    recommended = 1
    cliff_level = None
    cumulative_notes = []

    for L in range(1, current_level + 1):
        rows = [r for r in level_rows if r["level"] <= L]
        healthy_count = sum(1 for r in rows if is_healthy(r))
        weak_count = sum(1 for r in rows if is_weak(r))
        # Require last 2 levels healthy-ish for "safe through L"
        recent = [r for r in level_rows if L - 1 <= r["level"] <= L and r["level"] >= 1]
        recent_ok = all(not is_weak(r) for r in recent if r["started"])

        if weak_count == 0 and healthy_count >= max(1, L - 1):
            recommended = L
        elif not is_weak(level_rows[L - 1]) and weak_count <= max(1, L // 10):
            recommended = L

        if cliff_level is None and L >= 3:
            # Cliff: this level weak AND previous was healthier
            prev = level_rows[L - 2]
            cur = level_rows[L - 1]
            if is_weak(cur) and (prev["mean_acc"] or 0) - (cur["mean_acc"] or 0) >= 5:
                if (cur["pct_apprentice"] or 0) >= (prev["pct_apprentice"] or 0) + 10:
                    cliff_level = L

    # Better algorithm: rolling window health score
    scores = []
    for row in level_rows:
        if not row["started"] or row["mean_acc"] is None:
            scores.append(0)
            continue
        s = 0.0
        s += min(40, row["mean_acc"] * 0.4)  # up to 40 from accuracy
        s += min(30, row["pct_guru_plus"] * 0.3)  # up to 30
        s -= min(25, row["pct_apprentice"] * 0.4)
        s -= min(20, row["pct_low_acc"] * 0.5)
        scores.append(max(0, min(100, s)))

    # Recommend highest level where score stays decent through that level
    # and cumulative score from 1..L is good
    rec_by_score = 1
    for L in range(1, current_level + 1):
        window = scores[max(0, L - 3) : L]  # last up to 3 levels
        if window and min(window) >= 45 and scores[L - 1] >= 50:
            rec_by_score = L
        elif window and min(window) >= 40 and scores[L - 1] >= 55:
            rec_by_score = L

    # Alternative: find first sustained weak zone
    first_bad_streak_start = None
    streak = 0
    streak_start = None
    for i, sc in enumerate(scores):
        if sc < 45:
            if streak == 0:
                streak_start = i + 1
            streak += 1
            if streak >= 2 and first_bad_streak_start is None:
                first_bad_streak_start = streak_start
        else:
            streak = 0
            streak_start = None

    # Conservative recommendation: reset to just before first sustained weak zone
    # Aggressive: rec_by_score
    if first_bad_streak_start:
        conservative = max(1, first_bad_streak_start - 1)
    else:
        conservative = rec_by_score

    # Also check kanji-only health (level-up gate is 90% kanji pass)
    kanji_weak_from = None
    for row in level_rows:
        items_k = [i for i in row["items"] if i.subject_type == "kanji" and i.started]
        if len(items_k) < 3:
            continue
        app_k = sum(1 for i in items_k if 1 <= i.srs_stage <= 4)
        accs = [float(i.percentage_correct) for i in items_k if i.percentage_correct is not None]
        mean_k = sum(accs) / len(accs) if accs else 0
        if pct(app_k, len(items_k)) > 35 or mean_k < 80:
            if kanji_weak_from is None:
                kanji_weak_from = row["level"]

    return {
        "level_rows": level_rows,
        "scores": scores,
        "rec_by_score": rec_by_score,
        "conservative": conservative,
        "first_bad_streak_start": first_bad_streak_start,
        "cliff_level": cliff_level,
        "kanji_weak_from": kanji_weak_from,
        "top_leeches": leech_scores[:40],
        "all_started_count": len(all_started),
    }


def print_report(user: dict, result: dict, current_level: int) -> str:
    lines: list[str] = []
    ud = user["data"]
    lines.append("# WaniKani Reset Analysis")
    lines.append("")
    lines.append(f"- **User:** {ud.get('username')}")
    lines.append(f"- **Current level:** {current_level}")
    lines.append(f"- **Generated:** {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}")
    lines.append(f"- **Started items analyzed:** {result['all_started_count']}")
    lines.append("")
    lines.append("## Recommendation")
    lines.append("")
    cons = result["conservative"]
    score_rec = result["rec_by_score"]
    kanji_w = result["kanji_weak_from"]
    bad = result["first_bad_streak_start"]

    # Final pick: prefer conservative if it differs
    final = min(cons, score_rec)
    if kanji_w and kanji_w <= final + 2:
        final = min(final, max(1, kanji_w - 1))

    lines.append(f"**Primary recommendation: reset to level {final}**")
    lines.append("")
    lines.append("| Lens | Suggested target |")
    lines.append("|---|---|")
    lines.append(f"| Score-based (healthy through) | **{score_rec}** |")
    lines.append(f"| Conservative (before weak streak) | **{cons}** |")
    if bad:
        lines.append(f"| First sustained weak zone starts | level {bad} |")
    if kanji_w:
        lines.append(f"| Kanji first look weak from | level {kanji_w} |")
    if result["cliff_level"]:
        lines.append(f"| Sharp cliff detected at | level {result['cliff_level']} |")
    lines.append(f"| **Blended recommendation** | **{final}** |")
    lines.append("")
    lines.append(
        f"You are currently at **level {current_level}** (after a prior reset from ~25). "
        f"The data suggests material becomes unreliable around the mid/upper teens–low twenties "
        f"depending on the metric — see the per-level table."
    )
    lines.append("")
    lines.append("### How to read this")
    lines.append("")
    lines.append(
        "The API no longer exposes per-session review history, so this uses **lifetime accuracy** "
        "plus **current SRS stage distribution** by level. After a long break, demoted items "
        "(Apprentice %) and low `% correct` by level are the best reset signals."
    )
    lines.append("")
    lines.append("## Per-level health")
    lines.append("")
    lines.append(
        "| Lvl | n | Mean% | Med% | Appr% | Guru+% | Burn% | <70% | Leeches | Score | Flag |"
    )
    lines.append("|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|:---|")

    for row, sc in zip(result["level_rows"], result["scores"]):
        if not row["started"]:
            continue
        mean = f"{row['mean_acc']:.0f}" if row["mean_acc"] is not None else "—"
        med = f"{row['median_acc']:.0f}" if row["median_acc"] is not None else "—"
        flag = ""
        if sc < 40:
            flag = "WEAK"
        elif sc < 55:
            flag = "soft"
        elif sc >= 70:
            flag = "ok"
        else:
            flag = "ok~"
        lines.append(
            f"| {row['level']} | {row['started']} | {mean} | {med} | "
            f"{row['pct_apprentice']:.0f} | {row['pct_guru_plus']:.0f} | "
            f"{row['pct_burned']:.0f} | {row['pct_low_acc']:.0f} | "
            f"{row['leech_count']} | {sc:.0f} | {flag} |"
        )

    lines.append("")
    lines.append("## Type breakdown (kanji vs vocab) for weaker levels")
    lines.append("")
    lines.append("| Lvl | Kanji n | Kanji mean% | Kanji Appr% | Vocab n | Vocab mean% | Vocab Appr% |")
    lines.append("|---:|---:|---:|---:|---:|---:|---:|")
    for row in result["level_rows"]:
        if not row["started"]:
            continue
        if row["mean_acc"] is not None and row["mean_acc"] >= 88 and row["pct_apprentice"] < 20:
            continue  # skip clearly healthy
        ta = row["type_mean_acc"]
        tp = row["type_pct_apprentice"]
        tn = row["type_n"]

        def fmt(t):
            n = tn.get(t, 0)
            m = ta.get(t)
            a = tp.get(t, 0)
            ms = f"{m:.0f}" if m is not None else "—"
            return n, ms, f"{a:.0f}"

        kn, km, ka = fmt("kanji")
        vn, vm, va = fmt("vocabulary")
        if kn + vn == 0:
            continue
        lines.append(f"| {row['level']} | {kn} | {km} | {ka} | {vn} | {vm} | {va} |")

    lines.append("")
    lines.append("## Top problem items (leeches)")
    lines.append("")
    lines.append("| Chars | Type | Lvl | Acc% | Incorrect | SRS |")
    lines.append("|---|---|---:|---:|---:|---:|")
    for score, i in result["top_leeches"][:30]:
        inc = i.meaning_incorrect + i.reading_incorrect
        lines.append(
            f"| {i.characters} | {i.subject_type} | {i.level} | "
            f"{i.percentage_correct} | {inc} | {i.srs_stage} |"
        )

    lines.append("")
    lines.append("## Interpretation notes")
    lines.append("")
    lines.append(
        f"- Resetting to **{final}** means you re-do lessons/reviews from that level upward; "
        "items below stay as-is (per WK reset behavior)."
    )
    lines.append(
        "- If reviews still feel brutal after resetting there, drop another 2–3 levels — "
        "post-hiatus retention often needs a wider safety margin than the numbers alone."
    )
    lines.append(
        "- Lifetime accuracy understates recent forgetting if you had years of correct answers "
        "before the break; weight **Apprentice %** and current leeches heavily."
    )
    lines.append("")
    return "\n".join(lines)


def main():
    force = "--force" in sys.argv
    token = load_token()
    client = WKClient(token)

    print("Fetching user...", file=sys.stderr)
    user = load_or_fetch("user.json", lambda: client.get_resource("user"), force)
    current_level = user["data"]["level"]
    print(f"Level {current_level} ({user['data'].get('username')})", file=sys.stderr)

    print("Fetching assignments...", file=sys.stderr)
    assignments = load_or_fetch(
        "assignments.json",
        lambda: client.get_collection("assignments"),
        force,
    )
    print(f"  {len(assignments)} assignments", file=sys.stderr)

    print("Fetching review statistics...", file=sys.stderr)
    stats = load_or_fetch(
        "review_statistics.json",
        lambda: client.get_collection("review_statistics"),
        force,
    )
    print(f"  {len(stats)} stats", file=sys.stderr)

    print("Fetching subjects (levels 1..current)...", file=sys.stderr)
    levels = ",".join(str(i) for i in range(1, current_level + 1))
    subjects = load_or_fetch(
        "subjects.json",
        lambda: client.get_collection(
            "subjects",
            {"levels": levels, "hidden": "false"},
        ),
        force,
    )
    print(f"  {len(subjects)} subjects", file=sys.stderr)

    items = build_items(assignments, stats, subjects)
    result = analyze(items, current_level)
    report = print_report(user, result, current_level)

    out = Path(__file__).resolve().parent / "RESET_ANALYSIS.md"
    out.write_text(report)
    print(report)
    print(f"\nWrote {out}", file=sys.stderr)

    # Also dump JSON summary for tooling
    summary = {
        "username": user["data"].get("username"),
        "current_level": current_level,
        "recommendation": min(result["conservative"], result["rec_by_score"]),
        "rec_by_score": result["rec_by_score"],
        "conservative": result["conservative"],
        "first_bad_streak_start": result["first_bad_streak_start"],
        "kanji_weak_from": result["kanji_weak_from"],
        "level_scores": [
            {
                "level": r["level"],
                "score": result["scores"][i],
                "mean_acc": r["mean_acc"],
                "pct_apprentice": r["pct_apprentice"],
                "pct_guru_plus": r["pct_guru_plus"],
                "started": r["started"],
            }
            for i, r in enumerate(result["level_rows"])
        ],
    }
    # refine final same as report
    final = min(result["conservative"], result["rec_by_score"])
    if result["kanji_weak_from"] and result["kanji_weak_from"] <= final + 2:
        final = min(final, max(1, result["kanji_weak_from"] - 1))
    summary["recommendation"] = final
    (Path(__file__).resolve().parent / "summary.json").write_text(
        json.dumps(summary, indent=2)
    )


if __name__ == "__main__":
    main()
