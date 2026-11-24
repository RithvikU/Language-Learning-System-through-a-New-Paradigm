"""
Makes a SYNTHETIC (made-up) dataset in the same shape as a PostHog export, so
analyze.py can be built and tried before real learners use the app.

Every row is marked is_synthetic = True and every nickname starts with
"SYNTHETIC". Never report these numbers as results.

    python generate_synthetic.py            # writes data/synthetic/posthog_events_SYNTHETIC.csv
"""

import json
import random
import uuid
from datetime import datetime, timedelta
from pathlib import Path

import pandas as pd

random.seed(472)  # same file every run
ROOT = Path(__file__).resolve().parent
MODULES = ROOT.parent / "packages" / "content" / "src" / "modules"
OUT = ROOT / "data" / "synthetic" / "posthog_events_SYNTHETIC.csv"

KITCHEN = json.loads((MODULES / "kitchen.json").read_text(encoding="utf-8"))
VERBS = [item["id"] for item in KITCHEN["items"]]
HARD = {"screw", "unscrew", "mix", "stir", "blend", "push", "put"}  # look-alike verbs get more mistakes

# (target language, level, how many stages they finish, speed factor)
LEARNERS = [
    ("en", "beginner", 5, 1.25),
    ("en", "intermediate", 5, 0.95),
    ("en", "intermediate", 7, 0.85),
    ("en", "advanced", 5, 0.7),
    ("en", "none", 3, 1.5),
    ("en", "beginner", 5, 1.1),
    ("zh", "none", 5, 1.4),
    ("zh", "none", 4, 1.6),
    ("zh", "beginner", 5, 1.2),
    ("zh", "intermediate", 6, 0.9),
]


def p(name):
    return f"*.properties.{name}"


def main():
    rows = []
    start_day = datetime(2026, 11, 23, 12, 0)
    for n, (target, level, last_stage, speed) in enumerate(LEARNERS, start=1):
        learner_id = str(uuid.UUID(int=random.getrandbits(128)))
        native = "Mandarin" if target == "en" else "English"
        t = start_day + timedelta(minutes=37 * n + random.randint(0, 20))
        base = {
            "*.distinct_id": learner_id,
            p("learner_id"): learner_id,
            p("nickname"): f"SYNTHETIC-{n:02d}",
            p("native_language"): native,
            p("ui_language"): "zh" if native == "Mandarin" else "en",
            p("target_language"): target,
            p("target_level"): level,
            p("moduleId"): "kitchen" if target == "en" else "kitchen-zh",
            p("is_tester"): False,
            p("is_production"): True,
            p("is_synthetic"): True,
        }

        def emit(event, **props):
            rows.append({"*.event": event, "*.timestamp": t.isoformat(), **base,
                         **{p(k): v for k, v in props.items()}})

        def wait(seconds):
            nonlocal t
            t += timedelta(seconds=seconds * speed * random.uniform(0.7, 1.3))

        emit("learner_registered")
        # One learner takes a 12-minute break, to show active time leaving it out.
        break_after = 2 if n == 3 else None

        for stage in range(1, last_stage + 1):
            emit("$pageview", stage=stage)
            if stage == 1:
                for _ in VERBS:
                    wait(9)  # watching each clip, then clicking Next
                    emit("$autocapture")
            elif stage in (2, 3, 5):
                event = {2: "quiz_answer", 3: "match_attempt", 5: "phrase_match"}[stage]
                for verb in random.sample(VERBS, len(VERBS)):
                    p_wrong = (0.35 if verb in HARD else 0.12) * speed
                    attempt = 1
                    while True:
                        wait(6 if stage == 2 else 8)
                        correct = random.random() > p_wrong or attempt == 3
                        chosen = verb if correct else random.choice([v for v in VERBS if v != verb])
                        props = {"itemId": verb, "correct": correct, "msSinceShown": int(random.uniform(2500, 9000) * speed)}
                        if event == "phrase_match":
                            props["objectItemId"] = chosen
                        else:
                            props["chosenItemId"] = chosen
                            props["attempt"] = attempt
                        emit(event, **props)
                        if correct:
                            break
                        attempt += 1
            elif stage == 4:
                for step in range(20):
                    attempt = 1
                    while True:
                        wait(7)
                        correct = random.random() > 0.15 * speed or attempt == 3
                        emit("order_verb", stepId=f"step-{step}", correct=correct, attempt=attempt)
                        if correct:
                            break
                        attempt += 1
                for _ in range(20):
                    wait(5)  # tapping each step into place
                    emit("$autocapture")
            else:
                for _ in range(20 if stage == 6 else 10):
                    wait(12 if stage == 6 else 15)  # partner questions, chef commands
                    emit("$autocapture")
            emit("stage_completed", stage=stage, firstTime=True)
            if break_after == stage:
                t += timedelta(minutes=12)
            emit("$pageleave")
    df = pd.DataFrame(rows)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(OUT, index=False)
    print(f"wrote {len(df)} SYNTHETIC events for {len(LEARNERS)} made-up learners to {OUT}")


if __name__ == "__main__":
    main()
