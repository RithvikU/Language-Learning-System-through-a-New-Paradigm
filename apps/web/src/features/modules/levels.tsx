import type { Module } from "@mh/core";
import { cn } from "@mh/ui/lib/utils";
import { Link } from "@tanstack/react-router";

/**
 * The module's levels, as Michael defined them:
 *   1 — learn the words (grid + videos)
 *   2 — pick the translation (quiz)
 *   3 — match each word with what it acts on
 *   4 — choose the verbs, then put the steps in order
 *   5 — choose each verb's preposition, then match its object
 * A level only appears when the module has the data it needs.
 */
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

/** Title row shared by every level page, with the level switcher on the right. */
export function ModuleHeader({
  module,
  current,
  subtitle,
}: {
  module: Module;
  current: Level;
  subtitle?: string;
}) {
  const levels = LEVELS.filter((entry) => available(module, entry.level));
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 pt-2 pb-6">
      <div className="flex items-baseline gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">{module.title}</h1>
        {subtitle && <span className="text-sm text-muted-foreground">{subtitle}</span>}
      </div>
      {levels.length > 1 && (
        <nav
          aria-label="Levels"
          className="flex items-center rounded-full border bg-card p-1 text-sm"
        >
          <span className="px-2 font-semibold text-muted-foreground sm:hidden" aria-hidden>
            Level
          </span>
          {levels.map((entry) => {
            const active = entry.level === current;
            return (
              <Link
                key={entry.level}
                to={entry.to}
                params={{ moduleId: module.id }}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-1.5 rounded-full px-3 py-1.5 whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <span className="font-semibold whitespace-nowrap">
                  <span className="sr-only sm:not-sr-only">Level </span>
                  {entry.level}
                </span>
                <span className="hidden sm:inline">· {entry.label}</span>
              </Link>
            );
          })}
        </nav>
      )}
    </header>
  );
}
