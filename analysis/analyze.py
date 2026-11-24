"""
Turns a PostHog export into every number, table and chart in the report's
Results: time to learn the 21 words, time per stage, accuracy against
guessing, the hardest verbs, and the comparison with published rates.

    python analyze.py data/raw/posthog_events.csv
    python analyze.py data/raw/posthog_events.csv --exclude Rithvik "team-check"

Writes CSV tables, a Markdown summary and two PNG charts to output/ (or
output_SYNTHETIC/ when the input is the made-up sample).
"""

import argparse
from pathlib import Path


import pandas as pd  # noqa: E402

LEARNED_AT = 5  # the 21 words count as learned when Stage 5 is first passed
BREAK = pd.Timedelta(minutes=5)  # longer gaps are breaks, not learning
WORDS = 21
PUBLISHED = [  # minutes per word, minutes for 21 words
    ("Word pairs (classic research)", "Recall each word's translation", "0.6-2.0", "13-42"),
    ("SpanishDict app (company data)", "Recall each word's translation", "0.85", "18"),
]
STAGES = {1: "Learn", 2: "Translate", 3: "Match", 4: "Sequence", 5: "Phrases", 6: "Speak", 7: "Make It"}
# Answer events per stage, and the share right expected from guessing.
ANSWERS = {2: ("quiz_answer", "33%"), 3: ("match_attempt", "17-20%"), 4: ("order_verb", "33%"), 5: ("phrase_match", "17-20%")}


def load(path: Path) -> pd.DataFrame:
    df = pd.read_csv(path, low_memory=False)
    # "*.properties.stage" -> "stage", "*.event" -> "event"
    # Top-level fields (timestamp, event) win over properties of the same name.
    top = [c for c in df.columns if not c.startswith("*.properties.")]
    props = [c for c in df.columns if c.startswith("*.properties.")]
    df = df[top + props]
    df.columns = [c.removeprefix("*.").removeprefix("properties.") for c in df.columns]
    df = df.loc[:, ~df.columns.duplicated()].copy()
    df["timestamp"] = pd.to_datetime(df["timestamp"], utc=True, format="mixed")
    df["learner"] = df.get("learner_id", pd.Series(index=df.index)).fillna(df["distinct_id"])
    return df.sort_values("timestamp")


def clean(df: pd.DataFrame, exclude: list[str]) -> pd.DataFrame:
    keep = pd.Series(True, index=df.index)
    if "is_tester" in df:
        keep &= df["is_tester"].astype(str).str.lower() != "true"
    if "is_production" in df:
        keep &= df["is_production"].astype(str).str.lower() == "true"
    if exclude and "nickname" in df:
        names = df["nickname"].astype(str).str.lower()
        for name in exclude:
            keep &= ~names.str.startswith(name.lower())
    return df[keep]


def active_minutes(events: pd.DataFrame, start, end) -> float:
    """Time between consecutive events from start to end, leaving out breaks."""
    times = events.loc[(events["timestamp"] >= start) & (events["timestamp"] <= end), "timestamp"]
    gaps = times.diff().dropna()
    return gaps[gaps <= BREAK].sum().total_seconds() / 60


def per_learner(df: pd.DataFrame) -> pd.DataFrame:
    rows = []
    for learner, ev in df.groupby("learner"):
        reg = ev[ev["event"] == "learner_registered"]
        if reg.empty:
            continue
        start = reg["timestamp"].iloc[0]
        done = ev[ev["event"] == "stage_completed"].dropna(subset=["stage"])
        firsts = done.groupby(done["stage"].astype(int))["timestamp"].min()
        row = {
            "learner": learner,
            "nickname": reg.get("nickname", pd.Series([""])).iloc[0],
            # Learners from before the language choice were all learning English.
            "learning": reg.get("target_language", pd.Series([None])).fillna("en").iloc[0],
            "level": reg.get("target_level", pd.Series([None]))
            .fillna(reg.get("english_level", pd.Series([None])).iloc[0])
            .iloc[0],
            "last_stage": int(firsts.index.max()) if len(firsts) else 0,
        }
        prev_end, prev_active = start, 0.0
        for stage in sorted(STAGES):
            if stage not in firsts:
                continue
            end = firsts[stage]
            total_active = active_minutes(ev, start, end)
            row[f"stage{stage}_active_min"] = round(total_active - prev_active, 2)
            prev_end, prev_active = end, total_active
            if stage == 2:
                row["to_stage2_active_min"] = round(total_active, 2)
            if stage == LEARNED_AT:
                row["elapsed_min"] = round((end - start).total_seconds() / 60, 2)
                row["active_min"] = round(total_active, 2)
                row["words_per_active_min"] = round(WORDS / total_active, 2) if total_active else None
        rows.append(row)
    return pd.DataFrame(rows)


def accuracy(df: pd.DataFrame) -> pd.DataFrame:
    rows = []
    for stage, (event, guess) in ANSWERS.items():
        ev = df[df["event"] == event].copy()
        if ev.empty:
            continue
        key = "stepId" if event == "order_verb" else "itemId"
        # First answer each learner gave for each word (or step).
        first = ev.groupby(["learner", key]).head(1)
        correct = first["correct"].astype(str).str.lower() == "true"
        rows.append({
            "stage": f"{stage}. {STAGES[stage]}",
            "answers": len(ev),
            "first_try_accuracy": f"{correct.mean():.0%}",
            "guessing_level": guess,
        })
    return pd.DataFrame(rows)


def hardest_verbs(df: pd.DataFrame, learners: int) -> pd.DataFrame:
    ev = df[df["event"].isin(["quiz_answer", "match_attempt", "phrase_match"])].copy()
    if ev.empty:
        return pd.DataFrame()
    ev["wrong"] = ev["correct"].astype(str).str.lower() != "true"
    table = ev.groupby("itemId").agg(mistakes=("wrong", "sum"), median_response_s=("msSinceShown", "median"))
    table["mistakes_per_learner"] = (table["mistakes"] / max(learners, 1)).round(2)
    table["median_response_s"] = (table["median_response_s"] / 1000).round(1)
    return table.sort_values("mistakes", ascending=False).head(5).reset_index()


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("csv", type=Path)
    parser.add_argument("--exclude", nargs="*", default=[], help="nicknames to leave out (team tests)")
    args = parser.parse_args()

    df = clean(load(args.csv), args.exclude)
    synthetic = "is_synthetic" in df and df["is_synthetic"].astype(str).str.lower().eq("true").any()
    out = Path(__file__).resolve().parent / ("output_SYNTHETIC" if synthetic else "output")
    out.mkdir(exist_ok=True)
    tag = "SYNTHETIC - NOT REAL RESULTS: " if synthetic else ""

    learners = per_learner(df)
    finished = learners.dropna(subset=["active_min"]) if "active_min" in learners else learners.iloc[0:0]
    acc = accuracy(df)
    hard = hardest_verbs(df, len(learners))

    stage_cols = [f"stage{s}_active_min" for s in STAGES if f"stage{s}_active_min" in learners]
    per_stage = pd.DataFrame({
        "stage": [f"{c[5]}. {STAGES[int(c[5])]}" for c in stage_cols],
        "median_active_min": [learners[c].median() for c in stage_cols],
        "learners_passed": [learners[c].notna().sum() for c in stage_cols],
    })
    total_1_5 = per_stage.loc[per_stage["stage"].str[0].astype(int) <= LEARNED_AT, "median_active_min"].sum()
    per_stage["share_of_stages_1_5"] = [
        f"{m / total_1_5:.0%}" if int(s[0]) <= LEARNED_AT and total_1_5 else "-"
        for s, m in zip(per_stage["stage"], per_stage["median_active_min"])
    ]

    by_group = []
    for col, label in [("learning", "Learning"), ("level", "Level")]:
        for value, g in finished.groupby(col):
            by_group.append({"group": f"{label}: {value}", "learners": len(g),
                             "median_active_min": g["active_min"].median(),
                             "range_min": f"{g['active_min'].min():.1f}-{g['active_min'].max():.1f}"})
    by_group = pd.DataFrame(by_group)

    med = lambda s: round(s.median(), 2) if len(s.dropna()) else None  # noqa: E731
    comparison = pd.DataFrame(
        [("This app, Stages 1-2", "Recognize each word from its video and translation",
          med(learners.get("to_stage2_active_min", pd.Series(dtype=float)) / WORDS),
          med(learners.get("to_stage2_active_min", pd.Series(dtype=float)))),
         ("This app, Stages 1-5", "Also use each word with objects, in a recipe, and in phrases",
          med(finished["active_min"] / WORDS) if len(finished) else None,
          med(finished["active_min"]) if len(finished) else None)]
        + PUBLISHED,
        columns=["method", "learner_can_afterwards", "minutes_per_word", "minutes_for_21_words"],
    )

    for name, table in [("learners", learners), ("time_per_stage", per_stage), ("by_group", by_group),
                        ("accuracy", acc), ("hardest_verbs", hard), ("comparison", comparison)]:
        table.to_csv(out / f"{name}.csv", index=False)

    lines = [f"# {tag}Results", ""]
    lines += [f"- Learners: {len(learners)} ({(learners['learning'] == 'en').sum()} learning English, "
              f"{(learners['learning'] == 'zh').sum()} learning Mandarin)",
              f"- Reached Stage {LEARNED_AT}: {len(finished)}"]
    if len(finished):
        lines += [f"- Median active time to learn the 21 words: {finished['active_min'].median():.1f} min "
                  f"(range {finished['active_min'].min():.1f}-{finished['active_min'].max():.1f}); "
                  f"median elapsed {finished['elapsed_min'].median():.1f} min",
                  f"- About {WORDS / finished['active_min'].median():.2f} words per active minute"]
    for title, table in [("Time per learner", learners), ("Compared with published rates", comparison),
                         ("Time per stage", per_stage), ("By language and level", by_group),
                         ("First-try accuracy", acc), ("Hardest verbs", hard)]:
        lines += ["", f"## {title}", "", table.to_markdown(index=False) if len(table) else "(no data)"]
    (out / "summary.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines[:6]))
    print(f"\nwrote tables and summary.md to {out}")


if __name__ == "__main__":
    main()
