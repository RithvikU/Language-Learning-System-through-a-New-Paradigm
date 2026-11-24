"""
Turns a raw PostHog export into the shareable learner dataset:

- leaves out the team's tests (tester-flagged browsers, PR previews and any
  nicknames passed with --exclude) and visitors who never signed up
- replaces each learner with a label (L1, L2, ... in order of sign-up) and
  drops nicknames, PostHog ids, URLs, IP-based location and device details
- keeps only the columns the analysis needs

    python prepare_dataset.py data/raw/posthog_events.csv --exclude rithvik team-check

Writes to data/dataset/:
    learner_events.csv   one row per event
    learners.csv         one row per learner: languages, level, stage times
    DATA_DICTIONARY.md   what every column means

analyze.py reads learner_events.csv the same way it reads a raw export.
"""

import argparse
from pathlib import Path

import pandas as pd

from analyze import clean, load, per_learner

EVENT_COLUMNS = [
    "learner_id", "timestamp", "event", "moduleId", "stage", "firstTime",
    "itemId", "chosenItemId", "objectItemId", "stepId", "correct", "attempt", "msSinceShown",
    "native_language", "ui_language", "target_language", "target_level", "english_level",
]

DICTIONARY = """# Learner dataset

Collected from the live site with PostHog. The team's own tests and visitors
who never signed up are left out, and every learner is replaced with a label
(L1, L2, ... in order of sign-up). No names, contact details, IP addresses,
locations or device details are included.

- Learners: {learners} ({en} learning English, {zh} learning Mandarin)
- Events: {events}
- Collected: {start} to {end} (UTC)

## learner_events.csv

One row per event, in time order.

| Column | Meaning |
| --- | --- |
| learner_id | Learner label (L1, L2, ...) |
| timestamp | When the event happened (UTC) |
| event | What happened (see below) |
| moduleId | `kitchen` (learning English) or `kitchen-zh` (learning Mandarin) |
| stage | Stage number, on `stage_completed` |
| firstTime | `True` the first time the stage was passed on that device |
| itemId | The verb being asked about |
| chosenItemId | The verb the learner picked (Stages 2 and 3) |
| objectItemId | The object matched with the verb (Stages 3 and 5) |
| stepId | Recipe step (Stage 4) |
| correct | Whether the answer was right |
| attempt | Which try this was for the word |
| msSinceShown | Milliseconds from the question appearing to the answer |
| native_language | The learner's native language (English or Mandarin) |
| ui_language | Language of the app's interface (`en` or `zh`) |
| target_language | Language being learned (`en` or `zh`) |
| target_level | Starting level in the language being learned: none, beginner, intermediate or advanced |
| english_level | Same as target_level, on learners from before the language choice was added |

Events:

| Event | Meaning |
| --- | --- |
| learner_registered | The learner finished the welcome questions |
| languages_changed | The learner changed their languages |
| $pageview, $pageleave | A page (stage) was opened or left |
| $autocapture | A click; used only to measure time spent in Stage 1, which has no answers |
| quiz_answer | Stage 2: matching a verb with its translation |
| match_attempt | Stage 3: matching a verb with what it acts on |
| order_verb, order_check | Stage 4: choosing a step's verb; checking the order of the steps |
| phrase_particle, phrase_match | Stage 5: choosing the preposition; matching with the object |
| interactive_answer | Stage 6: answering the partner |
| game_step | Stage 7: an instruction given to Chef Koda |
| stage_completed | A stage was passed |

## learners.csv

One row per learner.

| Column | Meaning |
| --- | --- |
| learner_id | Learner label |
| learning | Language being learned (`en` or `zh`) |
| level | Starting level in that language |
| last_stage | Highest stage passed |
| stageN_active_min | Active minutes spent on stage N (empty if not passed) |
| to_stage2_active_min | Active minutes from sign-up to passing Stage 2 |
| elapsed_min | Clock minutes from sign-up to first passing Stage 5 |
| active_min | Active minutes from sign-up to first passing Stage 5 |
| words_per_active_min | 21 divided by active_min |

The 21 words count as learned when a learner first passes Stage 5. Active time
adds up the gaps between a learner's events and leaves out any gap over 5
minutes as a break.
"""


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("csv", type=Path)
    parser.add_argument("--exclude", nargs="*", default=[], help="nicknames to leave out (team tests)")
    args = parser.parse_args()

    df = clean(load(args.csv), args.exclude)

    # Learners who signed up, labelled in order of sign-up.
    reg = df[df["event"] == "learner_registered"].groupby("learner")["timestamp"].min().sort_values()
    labels = {learner: f"L{i}" for i, learner in enumerate(reg.index, start=1)}
    df = df[df["learner"].isin(labels)].copy()

    learners = per_learner(df)
    learners["learner"] = learners["learner"].map(labels)
    learners = learners.drop(columns=["nickname"]).rename(columns={"learner": "learner_id"})
    learners = learners.sort_values("learner_id", key=lambda s: s.str[1:].astype(int))

    df["learner_id"] = df["learner"].map(labels)
    # Learner details are only on some events in older exports; fill them in per learner.
    detail = [c for c in ["native_language", "ui_language", "target_language", "target_level", "english_level"] if c in df]
    df[detail] = df.groupby("learner_id")[detail].transform(lambda s: s.ffill().bfill())
    events = df[[c for c in EVENT_COLUMNS if c in df]]
    events = events.dropna(axis=1, how="all")
    for col in ["stage", "attempt", "msSinceShown"]:
        if col in events:
            events[col] = pd.to_numeric(events[col], errors="coerce").astype("Int64")
    events = events.assign(timestamp=events["timestamp"].dt.strftime("%Y-%m-%dT%H:%M:%S.%fZ").str[:-4] + "Z")

    out = Path(__file__).resolve().parent / "data" / "dataset"
    out.mkdir(parents=True, exist_ok=True)
    events.to_csv(out / "learner_events.csv", index=False)
    learners.to_csv(out / "learners.csv", index=False)
    (out / "DATA_DICTIONARY.md").write_text(DICTIONARY.format(
        learners=len(learners),
        en=(learners["learning"] == "en").sum(),
        zh=(learners["learning"] == "zh").sum(),
        events=len(events),
        start=df["timestamp"].min().strftime("%Y-%m-%d %H:%M"),
        end=df["timestamp"].max().strftime("%Y-%m-%d %H:%M"),
    ), encoding="utf-8")
    print(f"{len(learners)} learners, {len(events)} events -> {out}")


if __name__ == "__main__":
    main()
