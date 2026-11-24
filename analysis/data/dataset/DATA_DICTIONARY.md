# Learner dataset

Collected from the live site with PostHog. The team's own tests and visitors
who never signed up are left out, and every learner is replaced with a label
(L1, L2, ... in order of sign-up). No names, contact details, IP addresses,
locations or device details are included.

- Learners: 5 (3 learning English, 2 learning Mandarin)
- Events: 126
- Collected: 2026-11-23 18:42 to 2026-11-24 01:40 (UTC)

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
