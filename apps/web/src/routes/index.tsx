import { LanguageSwitcher } from "@/components/language-switcher.tsx";
import { MODULE_FOR, t, useLanguage, useLanguageName } from "@/app/i18n.ts";
import type { Module } from "@mh/core";
import { cn } from "@mh/ui/lib/utils";
import { useSuspenseQueries, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRightIcon, CheckIcon, LockIcon, StarIcon } from "lucide-react";
import {
  BottomNav,
  hueStyle,
  isComplete,
  isUnlocked,
  levelsFor,
  type LevelEntry,
} from "@/features/modules/levels.tsx";
import { moduleQuery, modulesQuery } from "@/features/modules/queries.ts";
import { BADGES } from "@/features/celebrate/badges.ts";
import { Wolf } from "@/features/celebrate/mascot.tsx";
import { useProgress } from "@/features/modules/progress.ts";

/**
 * Home: where to pick up, then every stage of a chapter as a coloured tile.
 * Modelled on playful learning apps (pastel cards, a progress ring, a tab bar).
 */
export const Route = createFileRoute("/")({
  loader: async ({ context }) => {
    const summaries = await context.queryClient.ensureQueryData(modulesQuery(context.content));
    await Promise.all(
      summaries.map((s) => context.queryClient.ensureQueryData(moduleQuery(context.content, s.id))),
    );
  },
  component: HomePage,
});

function HomePage() {
  const { content } = Route.useRouteContext();
  const { data: summaries } = useSuspenseQuery(modulesQuery(content));
  const modules = useSuspenseQueries({
    queries: summaries.map((s) => moduleQuery(content, s.id)),
  }).map((q) => q.data);

  const target = useLanguage((s) => s.target);
  const languageName = useLanguageName();
  const last = useProgress((state) => state.last);
  const completed = useProgress((state) => state.completed);
  const rightAnswers = useProgress((state) => state.rightAnswers);
  const points = useProgress((state) => state.points);
  const unlockAll = useProgress((state) => state.unlockAll);
  // Home shows one set of stages: the module that teaches the learner's chosen language.
  const lastModule = modules.find((m) => m.id === MODULE_FOR[target]) ?? modules[0];
  if (!lastModule) return null;

  const lastLevels = levelsFor(lastModule);
  // Where to pick up: the last stage opened, or the next one once it is finished.
  const at = Math.max(
    0,
    lastLevels.findIndex(
      (entry) => entry.level === last?.level && last?.moduleId === lastModule.id,
    ),
  );
  const lastLevel =
    isComplete(lastModule, lastLevels[at]!.level, completed) && lastLevels[at + 1]
      ? lastLevels[at + 1]!
      : lastLevels[at]!;
  const done = lastLevels.filter((entry) => isComplete(lastModule, entry.level, completed)).length;
  const percent = Math.round((done / lastLevels.length) * 100);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-7 px-4 pb-36 sm:px-6 sm:pb-12">
      <header className="flex items-center gap-3">
        <span className="size-16 shrink-0">
          <Wolf />
        </span>
        <div className="flex flex-col leading-tight">
          <span className="text-sm font-semibold text-muted-foreground">{t("Welcome back")}</span>
          <span className="font-display text-xl font-extrabold">
            {t("Let's learn some verbs in {language}", { language: languageName(target) })}
          </span>
        </div>
        <span
          style={hueStyle(65)}
          className="stage-soft ml-auto flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold whitespace-nowrap"
        >
          <StarIcon className="size-4 fill-current" />
          {t("{n} pts", { n: points })}
        </span>
      </header>

      <LanguageSwitcher />

      <ContinueCard
        module={lastModule}
        level={lastLevel}
        started={last != null}
        percent={percent}
      />

      <section className="flex flex-col gap-4">
        <h2 className="font-display text-2xl font-extrabold">{t("Stages")}</h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
          {lastLevels.map((entry) => (
            <li key={entry.level}>
              <StageTile
                module={lastModule}
                entry={entry}
                done={isComplete(lastModule, entry.level, completed)}
                locked={!isUnlocked(lastModule, entry.level, completed, unlockAll)}
              />
            </li>
          ))}
        </ul>
      </section>

      <Badges completed={completed} rightAnswers={rightAnswers} />

      <BottomNav module={lastModule} levels={lastLevels} current="home" completed={completed} />
    </div>
  );
}

/** The big card at the top: where to pick up, and how many of the chapter's stages are done. */
function ContinueCard({
  module,
  level,
  started,
  percent,
}: {
  module: Module;
  level: LevelEntry;
  started: boolean;
  percent: number;
}) {
  const r = 22;
  const circumference = 2 * Math.PI * r;
  return (
    <Link
      to={level.to}
      params={{ moduleId: module.id }}
      style={hueStyle(165)}
      className="stage-tile group relative flex flex-col gap-4 overflow-hidden rounded-[2rem] p-5 shadow-sm transition-transform outline-none hover:-translate-y-0.5 focus-visible:ring-3 focus-visible:ring-ring/50 sm:p-6"
    >
      <div className="flex items-center gap-3 rounded-2xl bg-white/85 p-3 dark:bg-white/10">
        <div className="flex flex-1 flex-col">
          <span className="font-bold">
            {started ? t("Pick up where you left off") : t("Start here")}
          </span>
          <span className="text-sm opacity-75">{t("{n} verbs", { n: module.items.length })}</span>
        </div>
        <svg
          viewBox="0 0 56 56"
          className="size-14 -rotate-90"
          aria-label={t("{n}% of stages done", { n: percent })}
          role="img"
        >
          <circle
            cx="28"
            cy="28"
            r={r}
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.15"
            strokeWidth="6"
          />
          <circle
            cx="28"
            cy="28"
            r={r}
            fill="none"
            stroke="currentColor"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - percent / 100)}
          />
          <text
            x="28"
            y="33"
            textAnchor="middle"
            fontSize="14"
            fontWeight="800"
            fill="currentColor"
            transform="rotate(90 28 28)"
          >
            {percent}%
          </text>
        </svg>
      </div>
      <div className="flex items-end justify-between gap-3">
        <div className="flex flex-col">
          <span className="text-sm font-semibold opacity-75">
            {t("Stage {n}", { n: level.level })}
          </span>
          <span className="font-display text-3xl font-extrabold tracking-tight">{level.label}</span>
        </div>
        <span className="flex size-11 items-center justify-center rounded-full bg-foreground text-background transition-transform group-hover:translate-x-0.5">
          <ArrowRightIcon className="size-5" />
        </span>
      </div>
      <span
        aria-hidden
        className="pointer-events-none absolute -top-16 -right-12 size-44 rounded-full bg-white/25 dark:bg-white/5"
      />
    </Link>
  );
}

function StageTile({
  module,
  entry,
  done,
  locked,
}: {
  module: Module;
  entry: LevelEntry;
  done: boolean;
  locked: boolean;
}) {
  const Icon = entry.icon;
  const tile =
    "stage-tile relative flex aspect-square flex-col justify-between overflow-hidden rounded-[1.75rem] p-4 shadow-sm sm:aspect-[5/4]";
  const body = (
    <>
      <div className="flex items-start justify-between">
        <span className="flex size-10 items-center justify-center rounded-full bg-white/85 text-sm font-extrabold dark:bg-white/10">
          {locked ? <LockIcon className="size-4" /> : entry.level}
        </span>
        {done && (
          <span className="flex items-center gap-1 rounded-full bg-white/85 px-2 py-0.5 text-xs font-bold dark:bg-white/10">
            <CheckIcon className="size-3.5" />
            {t("Done")}
          </span>
        )}
      </div>
      <Icon aria-hidden className="absolute top-1/2 right-3 size-16 -translate-y-1/2 opacity-20" />
      <div className="flex flex-col">
        <span className="font-display text-xl font-extrabold">{entry.label}</span>
        <span className="text-xs font-medium opacity-75 sm:text-sm">
          {locked ? t("Finish Stage {n} to unlock", { n: entry.level - 1 }) : entry.blurb}
        </span>
      </div>
    </>
  );
  if (locked) {
    return (
      <div
        aria-disabled
        aria-label={t("Stage {n}: {label} (locked)", { n: entry.level, label: entry.label })}
        style={hueStyle(entry.hue)}
        className={cn(tile, "opacity-55 grayscale-[0.6]")}
      >
        {body}
      </div>
    );
  }
  return (
    <Link
      to={entry.to}
      params={{ moduleId: module.id }}
      style={hueStyle(entry.hue)}
      className={cn(
        tile,
        "transition-transform outline-none hover:-translate-y-0.5 focus-visible:ring-3 focus-visible:ring-ring/50",
      )}
    >
      {body}
    </Link>
  );
}

/** "My badges": every badge, coloured once earned, faded with how to earn it before. */
function Badges({
  completed,
  rightAnswers,
}: {
  completed: readonly string[];
  rightAnswers: number;
}) {
  const earned = BADGES.filter((badge) => badge.earned({ completed, rightAnswers })).length;
  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-2xl font-extrabold">{t("My badges")}</h2>
        <span className="text-sm font-semibold text-muted-foreground">
          {t("{a}/{b} earned · {n} right answers", {
            a: earned,
            b: BADGES.length,
            n: rightAnswers,
          })}
        </span>
      </div>
      <ul className="grid grid-cols-3 gap-3 rounded-[2rem] bg-card p-4 shadow-sm ring-1 ring-black/8 sm:grid-cols-5 sm:gap-4 sm:p-5 dark:ring-white/10">
        {BADGES.map((badge) => {
          const has = badge.earned({ completed, rightAnswers });
          const Icon = badge.icon;
          return (
            <li
              key={badge.id}
              title={has ? badge.name : badge.how}
              aria-label={`${badge.name}: ${has ? t("earned") : badge.how}`}
              className="flex flex-col items-center gap-1.5 text-center"
            >
              <span
                style={hueStyle(badge.hue)}
                className={cn(
                  "flex size-12 items-center justify-center rounded-2xl sm:size-14",
                  has ? "stage-tile shadow-sm" : "bg-muted text-muted-foreground/50",
                )}
              >
                {has ? <Icon className="size-6" /> : <LockIcon className="size-4" />}
              </span>
              <span
                className={cn("text-xs leading-tight font-bold", !has && "text-muted-foreground")}
              >
                {badge.name}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
