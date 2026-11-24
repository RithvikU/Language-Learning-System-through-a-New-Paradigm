# Learner data analysis

Turns a PostHog export into the shareable learner dataset and the numbers and
tables in the report's Results.

## Setup

```
pip install -r requirements.txt
```

## Real data

1. In PostHog, open Activity, set the date range to cover the learner sessions, and
   export all events as CSV. Keep `$autocapture` (clicks): Stage 1 records no
   answers, so its time comes from the clicks between words.
2. Save it, untouched, as `data/raw/posthog_events.csv`. This raw file has
   nicknames and PostHog's location and device details, so `data/raw/` is
   left out of git.
3. Make the shareable dataset, leaving out the team's own test sessions by
   nickname:

   ```
   python prepare_dataset.py data/raw/posthog_events.csv --exclude rithvik team-check
   ```

   This writes `data/dataset/`: `learner_events.csv` (one row per event),
   `learners.csv` (one row per learner) and `DATA_DICTIONARY.md`. Learners
   are labelled L1, L2, ... and no names, contact details, IP addresses,
   locations or device details are kept. This is the folder to commit and
   submit.

4. Work out the results from it:

   ```
   python analyze.py data/dataset/learner_events.csv
   ```

   Results go to `output/`: `summary.md` (every table) and each table as a CSV.

How the measures are defined:

- **Learned** = first time a learner passes Stage 5.
- **Elapsed time** = from `learner_registered` to that point.
- **Active time** = the gaps between a learner's events in that span, leaving out
  any gap over 5 minutes (breaks, closed tabs).
- **First-try accuracy** = share of words (Stage 4: steps) answered right the
  first time, per stage, against the level guessing would give.
