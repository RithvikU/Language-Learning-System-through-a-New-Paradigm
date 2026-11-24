# Learner data analysis

Turns a PostHog export into the numbers, tables and charts in the report's Results.

## Setup

```
pip install -r requirements.txt
```

## Real data

1. In PostHog, open Activity, set the date range to cover the learner sessions, and
   export all events as CSV. Keep `$autocapture` (clicks): Stage 1 records no
   answers, so its time comes from the clicks between words.
2. Save it, untouched, as `data/raw/posthog_events.csv`.
3. Run, leaving out the team's own test sessions by nickname:

   ```
   python analyze.py data/raw/posthog_events.csv --exclude rithvik team-check
   ```

Results go to `output/`: `summary.md` (every table) and each table as a CSV.

How the measures are defined:

- **Learned** = first time a learner passes Stage 5.
- **Elapsed time** = from `learner_registered` to that point.
- **Active time** = the gaps between a learner's events in that span, leaving out
  any gap over 5 minutes (breaks, closed tabs).
- **First-try accuracy** = share of words (Stage 4: steps) answered right the
  first time, per stage, against the level guessing would give.

Before committing real data, replace nicknames with labels (L1, L2, ...).

## Synthetic sample (not real data)

`generate_synthetic.py` makes a made-up dataset in the same format, so the
script can be tried before real learners use the app:

```
python generate_synthetic.py
python analyze.py data/synthetic/posthog_events_SYNTHETIC.csv
```

Every synthetic row is marked `is_synthetic = True`, nicknames start with
`SYNTHETIC`, and results go to `output_SYNTHETIC/` with "SYNTHETIC - NOT REAL
RESULTS" on every title and chart. These numbers must never be reported as results.
