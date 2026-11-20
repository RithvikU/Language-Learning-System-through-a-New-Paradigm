import type { Module } from "@mh/core";
import { cn } from "@mh/ui/lib/utils";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { ModuleScope } from "./module-scope.tsx";

/**
 * The module's levels, as Michael defined them:
 *   1 — learn the words (grid + videos)
 *   2 — pick the translation (quiz)
 *   3 — match each word with what it acts on
 *   4 — choose the verbs, then put the steps in order
 *   5 — choose each verb's preposition, then match its object
 * A level only appears when the module has the data it needs.
 */
/** What the learner sees each level called. Michael's 11/16 spec: "Stage 1: …". */
const LEVEL_WORD = "Stage";

const LEVELS = [
  { level: 1, label: "Learn", to: "/$moduleId" },
  { level: 2, label: "Translate", to: "/$moduleId/quiz" },
  { level: 3, label: "Match", to: "/$moduleId/match" },
  { level: 4, label: "Sequence", to: "/$moduleId/sequence" },
  { level: 5, label: "Phrases", to: "/$moduleId/phrases" },
] as const;

export type Level = (typeof LEVELS)[number]["level"];

export const canQuiz = (module: Module) =>
  module.items.filter((item) => item.translation).length >= 3;

export const canMatch = (module: Module) => (module.matching?.groups.length ?? 0) > 0;

export const canOrder = (module: Module) => (module.ordering?.sets.length ?? 0) > 0;

export const canPhrase = (module: Module) => (module.phrasal?.groups.length ?? 0) > 0;

function available(module: Module, level: Level) {
  if (level === 2) return canQuiz(module);
  if (level === 3) return canMatch(module);
  if (level === 4) return canOrder(module);
  if (level === 5) return canPhrase(module);
  return true;
}

type LevelEntry = (typeof LEVELS)[number];

/**
 * The frame every level page shares: the stage list, the level's title, and a
 * bordered panel holding the activity.
 *
 * The stage list doubles as a progress bar: stages before this one are
 * tinted. On wide screens (xl) it is a vertical list at the side (Michael, 11/18:
 * "this should be vertical and stylized better, and to the side"); on
 * smaller screens it stays a compact bar above the title.
 */
export function LevelPage({
  module,
  current,
  subtitle,
  children,
}: {
  module: Module;
  current: Level;
  subtitle?: string;
  children: ReactNode;
}) {
  const levels = LEVELS.filter((entry) => available(module, entry.level));
  const here = LEVELS.find((entry) => entry.level === current)!;
  const withNav = levels.length > 1;
  return (
    <ModuleScope
      module={module}
      className={cn(
        "mx-auto w-full max-w-6xl px-4 pb-12 sm:px-6",
        withNav && "xl:grid xl:grid-cols-[12rem_minmax(0,1fr)] xl:items-start xl:gap-8",
      )}
    >
      {withNav && (
        <aside className="sticky top-6 hidden xl:block">
          <StageList module={module} levels={levels} current={current} />
        </aside>
      )}
      <div className="min-w-0">
        <header className="flex flex-col items-center gap-4 pb-6 text-center sm:gap-5">
          {withNav && <StageBar module={module} levels={levels} current={current} />}
          <div className="flex flex-col items-center gap-1">
            <h1 className="font-display text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
              {LEVEL_WORD} {here.level}: {here.label}
            </h1>
            {subtitle && <p className="text-muted-foreground">{subtitle}</p>}
          </div>
        </header>
        <div className="rounded-3xl border bg-card p-3 shadow-sm sm:p-8">{children}</div>
      </div>
    </ModuleScope>
  );
}

/** Wide screens: the stages as a vertical list, joined by a line like a progress track. */
function StageList({
  module,
  levels,
  current,
}: {
  module: Module;
  levels: LevelEntry[];
  current: Level;
}) {
  return (
    <nav aria-label={`${LEVEL_WORD}s`} className="rounded-2xl border bg-card p-2 shadow-xs">
      <ol className="flex flex-col">
        {levels.map((entry, i) => {
          const active = entry.level === current;
          const before = entry.level < current;
          const next = levels[i + 1];
          return (
            <li key={entry.level} className="relative">
              {/* The line down to the next stage; tinted up to the current one. */}
              {next && (
                <span
                  aria-hidden
                  className={cn(
                    "absolute top-11 left-[1.5625rem] h-4 w-0.5 rounded-full",
                    next.level <= current ? "bg-primary/50" : "bg-border",
                  )}
                />
              )}
              <Link
                to={entry.to}
                params={{ moduleId: module.id }}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-xl p-2 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  active ? "bg-module-soft" : "hover:bg-muted",
                )}
              >
                <span
                  className={cn(
                    "flex size-9 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold tabular-nums",
                    active && "border-primary bg-primary text-primary-foreground",
                    before && "border-primary/50 bg-module-soft text-module-foreground",
                    !active && !before && "border-border bg-card text-muted-foreground",
                  )}
                >
                  {entry.level}
                </span>
                <span className="flex flex-col text-left leading-tight">
                  <span className="text-xs text-muted-foreground">
                    {LEVEL_WORD} {entry.level}
                  </span>
                  <span
                    className={cn(
                      "font-medium",
                      active && "text-foreground",
                      before && "text-module-foreground",
                      !active && !before && "text-muted-foreground",
                    )}
                  >
                    {entry.label}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** Narrower screens: the stages as a compact bar above the title. */
function StageBar({
  module,
  levels,
  current,
}: {
  module: Module;
  levels: LevelEntry[];
  current: Level;
}) {
  return (
    <nav
      aria-label={`${LEVEL_WORD}s`}
      className="flex max-w-full items-center overflow-x-auto rounded-full border bg-card p-1 text-sm shadow-xs xl:hidden"
    >
      {levels.map((entry) => {
        const active = entry.level === current;
        const before = entry.level < current;
        return (
          <Link
            key={entry.level}
            to={entry.to}
            params={{ moduleId: module.id }}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-1.5 rounded-full px-3 py-1.5 whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              active && "bg-primary text-primary-foreground",
              before && "bg-module-soft text-module-foreground hover:bg-module-soft/70",
              !active && !before && "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <span className="font-semibold whitespace-nowrap">
              <span className="sr-only sm:not-sr-only">{LEVEL_WORD} </span>
              {entry.level}
            </span>
            <span className="hidden sm:inline">· {entry.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
