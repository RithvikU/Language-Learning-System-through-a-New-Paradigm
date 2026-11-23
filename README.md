# Language-Learning-System-through-a-New-Paradigm

A learner-centered language learning system built on second-language acquisition research, with collaborative learning, multiple proficiency levels, and web/mobile support.

## Live site

**https://cse472-language-learning.vercel.app/#/**

- **Stage 1 · Learn:** the 21 kitchen verbs with their videos
- **Stage 2 · Translate:** match the English and Chinese for each verb, one at a time in random order, with a counter and 3-mistake limit
- **Stage 3 · Match:** match each verb with what it acts on, one group at a time
- **Stage 4 · Sequence:** choose the right verbs, then put the steps of a recipe in order
- **Stage 5 · Phrases:** choose each verb's preposition, then match it with its object
- **Stage 6 · Speak:** two-player live WebRTC voice Q&A — Student A asks aloud while Student B listens and picks the response, then swap roles
- **Stage 7 · Make It:** instruct Chef Koda step by step in sequence to make a milkshake (with animated kitchen mishaps for out-of-order steps)

The site redeploys automatically whenever `main` changes.

## What it does

A learning system built with Dr. Michael Hadzantonis (MH), our project mentor.
Each module is one topic (Kitchen: 21 verbs at `/#/kitchen`; Golf: 20 verbs at
`/#/golf`), and each word comes with a video clip or a moving diagram instead of
a translation. Kitchen has seven stages that build on each other: learn the
words, match them with their Chinese translations, match them with what they act
on, use them in the steps of a recipe, add the right preposition and object
("put in the ice cream"), ask/answer spoken questions live with a partner, and
instruct Chef Koda step by step to make a milkshake.
Golf has Stage 1 so far.

Every answer is recorded (which word, what the learner chose, right or wrong,
which try, how long it took) through the activity log in
`apps/web/src/app/activity-log.ts`. A copy stays in the browser's localStorage
(`JSON.parse(localStorage.getItem("mh.activity"))` in the console).

## Learner data

For learner testing, the live site also sends its data to PostHog
(`apps/web/src/app/analytics.ts`):

- **Learner details:** on the first visit a learner gives a nickname, their
  native language and their English level. Each learner gets a generated id,
  and every event after that carries these details (`learner_id`, `nickname`,
  `native_language`, `english_level`); the few events from before (the first
  page view, the clicks in the dialog) are joined to the same person in
  PostHog, so count by person rather than by `learner_id` on events.
- **Answers:** every activity-log event (`quiz_answer`, `match_attempt`,
  `order_check`, `phrase_match`, `interactive_answer`, `game_step`, …) with
  the same fields as above, plus `stage_completed` when a stage is finished
  (it fires again when a finished stage is replayed; count `firstTime: true`
  for stages completed. "First time" is per device).
- **Use:** page views (which stage), time on page, clicks, and session
  replays (screen recordings of each visit).
- **Feedback:** short surveys, set up in PostHog.

Requests go through `/ingest` on our own domain (see `vercel.json`) so ad
blockers don't drop them. Nothing is sent from `localhost`.

When several learners share one device, **Prototype → New learner** clears the
current learner and their progress and asks the welcome questions again.

Our own testing is kept apart from learners': opening the site once with
`?tester=1` (e.g. `https://cse472-language-learning.vercel.app/?tester=1`)
marks that browser for good, and its events and person carry `is_tester: true`
(`?tester=0` clears it). Events and people from PR previews carry
`is_production: false`.
Leave both out when analysing learner data. Events and people can be exported
as CSV from PostHog.

## Quick start

```bash
pnpm install
pnpm dev          # web app → http://localhost:5173
pnpm check        # format + lint + type-check (Oxfmt, Oxlint, tsgo) via Vite+
pnpm test         # all package tests (Vitest)
pnpm build        # production build of the web app
pnpm schema       # regenerate JSON Schema for the content model
pnpm -F @mh/diagrams playground   # gallery of every moving diagram
```

Toolchain: [Vite+](https://viteplus.dev) (`vp`: Vite 8 / Rolldown, Vitest,
Oxlint, Oxfmt, tsgo type-checking, Vite Task caching), pnpm workspaces,
TypeScript 7, React 19, TanStack Router + Query, Tailwind 4, shadcn/ui (Base UI),
Motion, Zod 4. `vp` is installed per-project, so no global install is needed —
`pnpm exec vp <cmd>` works anywhere in the repo.

## Layout

```
apps/
  web/              Learner-facing SPA (React). Composes everything below.
packages/
  core/             Domain model: zod schemas + types, the ContentSource port,
                    pure sequencing logic. No React, no DOM (enforced by tsconfig
                    lib + a lint rule) — reusable by a mobile app or a TS backend.
  content/          Word lists as plain JSON (one file per module) + a
                    ContentSource that serves it. Language-agnostic data.
  diagrams/         "Moving diagram" renderers: kind → React/SVG component.
  ui/               Design system: shadcn/ui components and theme tokens.
```

Dependency direction: `web → diagrams/ui/content → core`. Nothing depends on `web`.

## Where to extend

| You want to…                 | Change                                                                                                                                                                                                                                           |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Add a module                 | Add `packages/content/src/modules/<id>.json`, list it in `packages/content/src/index.ts`; it is served at `/<id>`.                                                                                                                               |
| Change Level 3 pairs         | Edit `"matching"` in the module JSON: groups of `{ itemId, phrase }`. Tests reject unknown words and repeated phrases.                                                                                                                           |
| Change Level 4 steps         | Edit `"ordering"` in the module JSON. One line per step, in the right order; `[Wash\|Push\|*Pour] the milk` marks the right verb with `*`.                                                                                                       |
| Change Level 5 phrases       | Edit `"phrasal"` in the module JSON: groups of `{ itemId, particle, object }`, e.g. `"particle": "[*in\|around\|to]"`. Leave out `particle` for a verb with no preposition.                                                                      |
| Change Level 6 partner Q&A   | Edit `"interactive"` in the module JSON: rounds with `asker` (`"A"` or `"B"`) and `turns` of `{ question, options }` (`"[*Right\|Wrong\|Wrong]"`).                                                                                               |
| Change Level 7 game steps    | Edit `"game"` in the module JSON: sequential `steps` with `scene`, `prompt`, and `choices` (marking `correct: true` on the right command and `mishap` + `caption` on out-of-order distractors).                                                  |
| Add / reorder words          | Edit the module JSON; `items` order is presentation order. `pnpm test` validates it.                                                                                                                                                             |
| Add a display mode ("taste") | New component in `apps/web/src/features/presentation/modes/`, register in `modes/registry.tsx`.                                                                                                                                                  |
| Add a diagram kind           | Add its schema to `packages/core/src/schema/diagram.ts`, write + register a renderer in `packages/diagrams`.                                                                                                                                     |
| Connect a real backend       | Implement `ContentSource` (`packages/core/src/ports/content-source.ts`) over HTTP and return it from `apps/web/src/app/content.ts`. Use `packages/core/schema/*.schema.json` (from `pnpm schema`) to validate the same content in Go/Python/etc. |

## Concepts

- **Module** — one topic's word list (e.g. the golf verbs), in presentation order.
- **Item** — a word/phrase: lemma, part of speech, variants ("air shot" for
  _whiff_), optional definition, optional diagram spec, editor-only `notes`.
- **Presentation modes ("tastes")** — learner-switchable ways to present the words; the
  choice is persisted locally. All modes share one cursor, so switching keeps
  your place, and the current word is in the URL (`?at=chunk`).
  - _Word grid_ (default) — numbered grid of the words alone; click a word to
    pop out its clip.
  - _One at a time_ — one word fills the screen; ←/→ to step.
  - _All at once_ — grid of every word; diagrams animate on hover; click to enlarge.
  - _Build up_ — each step adds a word while earlier ones stay listed (our
    proposal for the third taste; easy to swap).
- **Diagram spec** — data describing a moving diagram (`kind` + parameters);
  renderers in `@mh/diagrams` draw it. Respects `prefers-reduced-motion`, except
  video clips, which still play when the learner taps a word.

## Open questions for MH

- Word order: we follow the whiteboard order (swing, putt, drive, …); the
  definitions list used a different (process-based) order.
- _sink_: the provided definition was cut off; we completed it — needs confirming.
- What the third "taste" should be, if not _Build up_.
