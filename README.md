# Language-Learning-System-through-a-New-Paradigm

A video-first language learning system. Each word is taught with a short video
clip in place of a translation, then practised in seven stages that build on
each other. Learners can study English from Mandarin or Mandarin from English,
and the site works on phones and computers.

## Live site

**https://cse472-language-learning.vercel.app/#/**

The site redeploys automatically whenever `main` changes.

On the first visit, a learner picks their native language (this sets the
language of the app), the language they want to learn, a nickname and their
level. Both languages can be changed later from the Home page with
**Change languages**, and **New learner** starts over for someone else on the
same device.

| Stage         | What the learner does                                                                                   |
| ------------- | ------------------------------------------------------------------------------------------------------- |
| 1 · Learn     | Watch the 21 kitchen verbs, each with its video                                                         |
| 2 · Translate | Match each verb with its translation, one at a time in random order (three mistakes restarts the stage) |
| 3 · Match     | Match each verb with what it acts on, one group at a time                                               |
| 4 · Sequence  | Choose the right verb for each step of a recipe, then put the steps in order                            |
| 5 · Phrases   | Choose each verb's preposition or complement, then match it with its object ("put in the ice cream")    |
| 6 · Speak     | Two learners on two devices take turns asking and answering out loud over a live voice call (WebRTC)    |
| 7 · Make It   | Instruct Chef Koda step by step to make a milkshake; steps out of order cause animated kitchen mishaps  |

Each stage unlocks when the one before it is passed. Correct answers earn
points (more for a first try), finished stages earn a bonus, and badges mark
milestones. Koda, the wolf mascot, cheers the learner on.

Modules:

- **Kitchen** (English, 21 verbs): `/#/kitchen`, all seven stages
- **Kitchen** (Mandarin, the same 21 verbs with pinyin): `/#/kitchen-zh`, all seven stages
- **Golf** (English, 20 verbs): `/#/golf`, Stage 1 only so far

## Quick start

Requires Node.js 22.18 or later. pnpm 12.18 is downloaded automatically.

```bash
pnpm install
pnpm dev          # web app → http://localhost:5173
pnpm check        # format + lint + type-check (Oxfmt, Oxlint, tsgo) via Vite+
pnpm fix          # fix formatting and lint issues where possible
pnpm test         # all package tests (Vitest)
pnpm build        # production build of the web app
pnpm schema       # regenerate JSON Schema for the content model
pnpm -F @mh/diagrams playground   # gallery of every moving diagram
```

Toolchain: [Vite+](https://viteplus.dev) (`vp`: Vite 8 / Rolldown, Vitest,
Oxlint, Oxfmt, tsgo type-checking, Vite Task caching), pnpm workspaces,
TypeScript 7, React 19, TanStack Router + Query, Zustand, Tailwind 4, shadcn/ui
(Base UI), Motion, Zod 4, PeerJS (Stage 6). `vp` is installed per project, so
`pnpm exec vp <cmd>` works anywhere in the repo with no global install.

## Layout

```
apps/
  web/              Learner-facing web app (React). Composes everything below.
packages/
  core/             Domain model: zod schemas + types, the ContentSource port,
                    pure stage logic. No React, no DOM (enforced by tsconfig
                    lib + a lint rule), so a mobile app or backend can reuse it.
  content/          Word lists as plain JSON (one file per module) + a
                    ContentSource that serves them.
  diagrams/         "Moving diagram" renderers: kind → React/SVG component.
  ui/               Design system: shadcn/ui components and theme tokens.
analysis/           Python script that turns a PostHog export into the
                    results tables (see analysis/README.md).
```

Dependency direction: `web → diagrams/ui/content → core`. Nothing depends on `web`.

## Languages

- **App language:** every piece of interface text is written once in English
  in `t("…")` and looked up in the Mandarin table in
  `apps/web/src/app/i18n-zh.ts`. A test fails if any message has no Mandarin
  version.
- **Language being learned:** `MODULE_FOR` in `apps/web/src/app/i18n.ts` picks
  the module (`kitchen` for English, `kitchen-zh` for Mandarin).
- The learner's choice is saved in the browser. Learners saved before the
  language choice existed are asked again on their next visit.

## Learner data

Every answer is recorded (which word, what the learner chose, right or wrong,
which try, how long it took) through the activity log in
`apps/web/src/app/activity-log.ts`. A copy stays in the browser's localStorage
(`JSON.parse(localStorage.getItem("mh.activity"))` in the console).

The live site also sends this data to PostHog (`apps/web/src/app/analytics.ts`):

- **Learner details:** each learner gets a generated id, and every event
  carries `learner_id`, `nickname`, `native_language`, `ui_language`,
  `target_language` and `target_level`. `learner_registered` fires on sign-up
  and `languages_changed` when the languages are changed.
- **Answers:** every activity-log event (`quiz_answer`, `match_attempt`,
  `order_check`, `phrase_match`, `interactive_answer`, `game_step`, …), plus
  `stage_completed` when a stage is passed (`firstTime: true` the first time
  on that device).
- **Use:** page views, time on page, clicks and session replays.

Requests go through `/ingest` on the site's own domain (see `vercel.json`) so
ad blockers don't drop them. Nothing is sent from `localhost`.

Team testing is kept apart from learners': opening the site once with
`?tester=1` marks that browser, and its events carry `is_tester: true`
(`?tester=0` clears it). Events from PR previews carry `is_production: false`.
Leave both out when analysing learner data. `analysis/` does this
automatically; see `analysis/README.md` for how to export from PostHog and
produce the results tables.

## Where to extend

| You want to…               | Change                                                                                                                                                                                                                                       |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Add a module               | Add `packages/content/src/modules/<id>.json` and list it in `packages/content/src/index.ts`; it is served at `/#/<id>`.                                                                                                                      |
| Add a language             | Add a module with that `targetLanguage`, add it to `MODULE_FOR` and the language lists in `apps/web/src/app/i18n.ts`, and add a translation table like `i18n-zh.ts`.                                                                         |
| Change Stage 3 pairs       | Edit `"matching"` in the module JSON: groups of `{ itemId, phrase }`. Tests reject unknown words and repeated phrases.                                                                                                                       |
| Change Stage 4 steps       | Edit `"ordering"` in the module JSON. One line per step, in the right order; `[Wash\|Push\|*Pour] the milk` marks the right verb with `*`.                                                                                                   |
| Change Stage 5 phrases     | Edit `"phrasal"` in the module JSON: groups of `{ itemId, particle, object }`, e.g. `"particle": "[*in\|around\|to]"`. Leave out `particle` for a verb with no preposition.                                                                  |
| Change Stage 6 partner Q&A | Edit `"interactive"` in the module JSON: rounds with `asker` (`"A"` or `"B"`) and `turns` of `{ question, options }` (`"[*Right\|Wrong\|Wrong]"`).                                                                                           |
| Change Stage 7 game steps  | Edit `"game"` in the module JSON: `steps` with `scene`, `prompt` and `choices` (mark the right command `correct: true`, and give out-of-order choices a `mishap` and `caption`).                                                             |
| Add / reorder words        | Edit the module JSON; `items` order is presentation order. `pnpm test` validates it.                                                                                                                                                         |
| Add a display mode         | New component in `apps/web/src/features/presentation/modes/`, registered in `modes/registry.tsx`.                                                                                                                                            |
| Add a diagram kind         | Add its schema to `packages/core/src/schema/diagram.ts`, then write and register a renderer in `packages/diagrams`.                                                                                                                          |
| Connect a real backend     | Implement `ContentSource` (`packages/core/src/ports/content-source.ts`) over HTTP and return it from `apps/web/src/app/content.ts`. `packages/core/schema/*.schema.json` (from `pnpm schema`) validates the same content in other languages. |

## Concepts

- **Module:** one topic's word list in one target language, in presentation
  order, plus the data for Stages 3 to 7.
- **Item:** a word or phrase: lemma, part of speech, translation, pinyin for
  Mandarin (`romanization`), variants, optional definition and a video or
  diagram.
- **Display modes (Stage 1):** learner-switchable ways to present the words.
  All modes share one place in the list, so switching keeps your place, and
  the current word is in the URL (`?at=chunk`).
  - _Word grid_ (default): numbered grid of the words; click a word to see its clip.
  - _One at a time_: one word fills the screen; ←/→ to step.
  - _All at once_: every word with its clip; diagrams animate on hover; click to enlarge.
  - _Build up_: each step adds a word while earlier ones stay listed.
- **Diagram spec:** data describing a moving diagram (`kind` + parameters);
  renderers in `@mh/diagrams` draw it. Respects `prefers-reduced-motion`,
  except video clips, which still play when the learner taps a word.
