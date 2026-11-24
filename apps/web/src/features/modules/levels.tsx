import { t } from "@/app/i18n.ts";
import type { Module } from "@mh/core";
import { Button } from "@mh/ui/components/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@mh/ui/components/dialog";
import { cn } from "@mh/ui/lib/utils";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BookOpenIcon,
  CheckIcon,
  CupSodaIcon,
  HouseIcon,
  LanguagesIcon,
  ListOrderedIcon,
  LockIcon,
  type LucideIcon,
  MessageSquareTextIcon,
  MicIcon,
  PuzzleIcon,
  StarIcon,
} from "lucide-react";
import { motion } from "motion/react";
import { type CSSProperties, type ReactNode, useEffect } from "react";
import { dismissStagePrompt, useCheer } from "@/features/celebrate/cheer.ts";
import { Confetti, Wolf, WolfBuddy } from "@/features/celebrate/mascot.tsx";
import { ModuleScope } from "./module-scope.tsx";
import { stageKey, useProgress } from "./progress.ts";

/**
 * The module's stages, as Michael defined them:
 *   1 — learn the words (grid + videos)
 *   2 — match the English and Chinese (quiz)
 *   3 — match each word with what it acts on
 *   4 — choose the verbs, then put the steps in order
 *   5 — choose each verb's preposition, then match its object
 *   6 — speak with a partner aloud, then swap roles
 *   7 — guide Chef Koda step by step to make a milkshake
 * A stage only appears when the module has the data it needs.
 *
 * Each stage has its own colour (`hue`, OKLCH) and icon, used on the home
 * tiles, the page banner and the bottom bar, so learners can tell them apart
 * at a glance.
 */
/** What the learner sees each level called. Michael's 11/16 spec: "Stage 1: …". */
export const LEVEL_WORD = "Stage";

export const LEVELS = [
  {
    level: 1,
    get label() {
      return t("Learn");
    },
    to: "/$moduleId",
    hue: 245,
    icon: BookOpenIcon,
    get blurb() {
      return t("Watch each verb in action");
    },
  },
  {
    level: 2,
    get label() {
      return t("Translate");
    },
    to: "/$moduleId/quiz",
    hue: 58,
    icon: LanguagesIcon,
    get blurb() {
      return t("Match each word with its translation");
    },
  },
  {
    level: 3,
    get label() {
      return t("Match");
    },
    to: "/$moduleId/match",
    hue: 288,
    icon: PuzzleIcon,
    get blurb() {
      return t("Pair verbs with what they act on");
    },
  },
  {
    level: 4,
    get label() {
      return t("Sequence");
    },
    to: "/$moduleId/sequence",
    hue: 192,
    icon: ListOrderedIcon,
    get blurb() {
      return t("Choose the verbs, then order the steps");
    },
  },
  {
    level: 5,
    get label() {
      return t("Phrases");
    },
    to: "/$moduleId/phrases",
    hue: 148,
    icon: MessageSquareTextIcon,
    get blurb() {
      return t("Add the preposition and the object");
    },
  },
  {
    level: 6,
    get label() {
      return t("Speak");
    },
    to: "/$moduleId/interactive",
    hue: 28,
    icon: MicIcon,
    get blurb() {
      return t("Ask a partner aloud, then swap roles");
    },
  },
  {
    level: 7,
    get label() {
      return t("Make It");
    },
    to: "/$moduleId/game",
    hue: 108,
    icon: CupSodaIcon,
    get blurb() {
      return t("Guide Koda step by step to make a shake");
    },
  },
] as const satisfies readonly {
  level: number;
  label: string;
  to: string;
  hue: number;
  icon: LucideIcon;
  blurb: string;
}[];

export type Level = (typeof LEVELS)[number]["level"];
export type LevelEntry = (typeof LEVELS)[number];

export const canQuiz = (module: Module) =>
  module.items.filter((item) => item.translation).length >= 3;

export const canMatch = (module: Module) => (module.matching?.groups.length ?? 0) > 0;

export const canOrder = (module: Module) => (module.ordering?.sets.length ?? 0) > 0;

export const canPhrase = (module: Module) => (module.phrasal?.groups.length ?? 0) > 0;

export const canInteractive = (module: Module) => (module.interactive?.rounds.length ?? 0) > 0;

export const canGame = (module: Module) => (module.game?.steps.length ?? 0) > 0;

function available(module: Module, level: Level) {
  if (level === 2) return canQuiz(module);
  if (level === 3) return canMatch(module);
  if (level === 4) return canOrder(module);
  if (level === 5) return canPhrase(module);
  if (level === 6) return canInteractive(module);
  if (level === 7) return canGame(module);
  return true;
}

/** The stages this module has, in order. */
export const levelsFor = (module: Module) =>
  LEVELS.filter((entry) => available(module, entry.level));

/**
 * A stage is open once the stage before it (among this module's stages) is
 * finished; the first stage is always open.
 */
export function isUnlocked(
  module: Module,
  level: Level,
  completed: readonly string[],
  unlockAll = false,
) {
  if (unlockAll) return true;
  const levels = levelsFor(module);
  const at = levels.findIndex((entry) => entry.level === level);
  if (at <= 0) return true;
  return completed.includes(stageKey(module.id, levels[at - 1]!.level));
}

export const isComplete = (module: Module, level: Level, completed: readonly string[]) =>
  completed.includes(stageKey(module.id, level));

/** Sets `--stage-hue` for the .stage-* classes in styles.css. */
export const hueStyle = (hue: number) => ({ "--stage-hue": hue }) as CSSProperties;

/**
 * The frame every stage page shares: a coloured banner with the stage's name,
 * then the activity in a crisp white card. The stage list sits at the side on
 * wide screens (Michael, 11/18: "vertical … and to the side"), as a pill bar
 * above the banner on tablets, and as a bottom tab bar on phones.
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
  const levels = levelsFor(module);
  const here = LEVELS.find((entry) => entry.level === current)!;
  const withNav = levels.length > 1;
  const completed = useProgress((state) => state.completed);
  const points = useProgress((state) => state.points);
  const unlockAll = useProgress((state) => state.unlockAll);
  const visit = useProgress((state) => state.visit);
  const unlocked = isUnlocked(module, current, completed, unlockAll);
  const done = isComplete(module, current, completed);
  const at = levels.findIndex((entry) => entry.level === current);
  const previous = at > 0 ? levels[at - 1] : undefined;
  const next = levels[at + 1];

  // Only an open stage counts as "where you left off".
  useEffect(() => {
    if (unlocked) visit(module.id, current);
  }, [module.id, current, unlocked, visit]);

  return (
    <ModuleScope
      module={module}
      hue={here.hue}
      className={cn(
        "mx-auto w-full max-w-6xl px-4 pb-36 sm:px-6 sm:pb-12",
        withNav && "xl:grid xl:grid-cols-[13rem_minmax(0,1fr)] xl:items-start xl:gap-6",
      )}
    >
      {withNav && (
        <aside className="sticky top-6 hidden xl:block">
          <StageList
            module={module}
            levels={levels}
            current={current}
            completed={completed}
            unlockAll={unlockAll}
          />
        </aside>
      )}
      <div className="min-w-0">
        {withNav && (
          <div className="flex justify-center pb-4 max-sm:hidden xl:hidden">
            <StageBar
              module={module}
              levels={levels}
              current={current}
              completed={completed}
              unlockAll={unlockAll}
            />
          </div>
        )}
        <header
          style={hueStyle(here.hue)}
          className="stage-tile relative mb-5 flex items-center gap-4 rounded-[2rem] p-5 shadow-sm sm:p-6"
        >
          <Link
            to="/"
            aria-label={t("Home")}
            className="relative z-10 flex size-10 shrink-0 items-center justify-center self-start rounded-full bg-white/85 transition-colors outline-none hover:bg-white focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-white/10 dark:hover:bg-white/20"
          >
            <ArrowLeftIcon className="size-5" />
          </Link>
          <div className="relative z-10 flex min-w-0 flex-1 flex-col gap-1">
            <span className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-full bg-white/85 px-2.5 py-0.5 text-xs font-bold tracking-wide uppercase dark:bg-white/10">
                {t("Stage {n}", { n: here.level })}
              </span>
              <span
                aria-label={t("{n} points", { n: points })}
                className="flex items-center gap-1 rounded-full bg-white/85 px-2.5 py-0.5 text-xs font-bold tabular-nums dark:bg-white/10"
              >
                <StarIcon className="size-3 fill-current" />
                {t("{n} pts", { n: points })}
              </span>
            </span>
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-balance sm:text-4xl">
              {here.label}
            </h1>
            {subtitle && <p className="text-sm font-medium opacity-85 sm:text-base">{subtitle}</p>}
          </div>
          <WolfBuddy className="z-10 self-center" />
          {/* A soft bubble in the corner, clipped to the banner. */}
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 overflow-hidden rounded-[2rem]"
          >
            <span className="absolute -right-10 -bottom-14 size-40 rounded-full bg-white/25 dark:bg-white/5" />
          </span>
        </header>
        <div className="rounded-[2rem] bg-card p-3 shadow-[0_8px_30px_-12px_oklch(0.3_0.05_265/0.18)] ring-1 ring-black/8 sm:p-6 dark:ring-white/10">
          {unlocked ? children : <Locked module={module} previous={previous} />}
        </div>
        {unlocked && done && (
          <Link
            to={next ? next.to : "/"}
            params={next ? { moduleId: module.id } : undefined}
            style={hueStyle(next ? next.hue : 148)}
            className="stage-tile mt-5 flex items-center gap-4 rounded-[2rem] p-5 shadow-sm transition-transform outline-none hover:-translate-y-0.5 focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className="flex size-11 items-center justify-center rounded-full bg-white/85 dark:bg-white/10">
              <CheckIcon className="size-5" />
            </span>
            <span className="flex flex-1 flex-col">
              <span className="text-sm font-semibold opacity-80">
                {next
                  ? t("Stage {a} done · Stage {b} unlocked", { a: here.level, b: next.level })
                  : t("Stage {n} done · Module complete", { n: here.level })}
              </span>
              <span className="font-display text-xl font-extrabold">
                {next ? t("Next: {label}", { label: next.label }) : t("Back to Home")}
              </span>
            </span>
            <span className="flex size-11 items-center justify-center rounded-full bg-foreground text-background">
              <ArrowRightIcon className="size-5" />
            </span>
          </Link>
        )}
      </div>
      <StageCompleteDialog module={module} here={here} next={next} />
      <BottomNav
        module={module}
        levels={withNav ? levels : []}
        current={current}
        completed={completed}
      />
    </ModuleScope>
  );
}

/**
 * Shown at the completion of every stage: celebratory Koda + "Move onto next
 * stage?" with Yes / No buttons (Michael, 11/21).
 */
function StageCompleteDialog({
  module,
  here,
  next,
}: {
  module: Module;
  here: LevelEntry;
  next?: LevelEntry;
}) {
  const navigate = useNavigate();
  const stagePrompt = useCheer((state) => state.stagePrompt);
  const open = stagePrompt?.moduleId === module.id && stagePrompt.level === here.level;

  const handleStay = () => {
    dismissStagePrompt();
  };

  const handleAdvance = () => {
    dismissStagePrompt();
    if (next) {
      void navigate({ to: next.to, params: { moduleId: module.id } });
    } else {
      void navigate({ to: "/" });
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) dismissStagePrompt();
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="gap-5 rounded-[2rem] p-6 text-center shadow-2xl sm:max-w-md sm:p-7"
      >
        <div className="flex flex-col items-center gap-3">
          <div className="relative size-28 sm:size-32">
            <Confetti id={stagePrompt?.id} big />
            <motion.div
              key={stagePrompt?.id ?? "idle"}
              animate={{ y: [0, -16, 0, -8, 0], rotate: [0, -6, 6, -3, 0] }}
              transition={{ duration: 0.95, ease: "easeOut" }}
              className="size-full"
            >
              <Wolf happy />
            </motion.div>
          </div>
          <span className="flex flex-wrap items-center justify-center gap-2">
            <span
              style={hueStyle(here.hue)}
              className="stage-soft rounded-full px-3 py-1 text-xs font-extrabold tracking-wide uppercase"
            >
              {t("Stage {n} complete", { n: here.level })}
            </span>
            {(stagePrompt?.bonusPoints ?? 0) > 0 && (
              <span
                style={hueStyle(65)}
                className="stage-soft flex items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold tabular-nums"
              >
                <StarIcon className="size-3.5 fill-current" />
                {t("+{n} pts", { n: stagePrompt?.bonusPoints ?? 0 })}
              </span>
            )}
          </span>
          <DialogTitle className="font-display text-2xl font-extrabold tracking-tight text-balance sm:text-3xl">
            {next ? t("Move onto the next stage?") : t("All stages complete!")}
          </DialogTitle>
          <DialogDescription className="text-base font-medium text-muted-foreground">
            {next
              ? t("Next up: Stage {n} · {label}", { n: next.level, label: next.label })
              : t("Return to the home screen?")}
          </DialogDescription>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <Button
            variant="secondary"
            size="lg"
            onClick={handleStay}
            className="h-11 rounded-full border border-border px-5 text-base font-bold"
          >
            {t("No")}
          </Button>
          <Button
            size="lg"
            onClick={handleAdvance}
            style={hueStyle(next?.hue ?? 165)}
            className="stage-chip h-11 rounded-full border-0 px-5 text-base font-bold hover:opacity-90"
          >
            {t("Yes")}
            <ArrowRightIcon data-icon="inline-end" />
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Shown in place of a stage that is not open yet. */
function Locked({ module, previous }: { module: Module; previous?: LevelEntry }) {
  return (
    <div className="flex flex-col items-center gap-4 py-10 text-center">
      <span className="flex size-16 items-center justify-center rounded-3xl bg-muted text-muted-foreground">
        <LockIcon className="size-7" />
      </span>
      <div className="flex flex-col gap-1">
        <p className="font-display text-2xl font-extrabold">{t("This stage is locked")}</p>
        {previous && (
          <p className="text-muted-foreground">
            {t("Finish Stage {n}: {label} to open it.", {
              n: previous.level,
              label: previous.label,
            })}
          </p>
        )}
      </div>
      {previous && (
        <Link
          to={previous.to}
          params={{ moduleId: module.id }}
          style={hueStyle(previous.hue)}
          className="stage-chip flex items-center gap-2 rounded-full px-5 py-2.5 font-bold outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {t("Go to Stage {n}", { n: previous.level })}
          <ArrowRightIcon className="size-4" />
        </Link>
      )}
    </div>
  );
}

/** A stage in a menu that is not open yet: shown, but not a link. */
function lockedLabel(entry: LevelEntry) {
  return t("Stage {n}: {label} (locked)", { n: entry.level, label: entry.label });
}

/** Wide screens: the stages as a vertical list of coloured chips. */
function StageList({
  module,
  levels,
  current,
  completed,
  unlockAll,
}: {
  module: Module;
  levels: LevelEntry[];
  current: Level;
  completed: readonly string[];
  unlockAll: boolean;
}) {
  return (
    <nav
      aria-label={`${t("Stages")}`}
      className="flex flex-col gap-1 rounded-[1.75rem] bg-card p-2 shadow-sm ring-1 ring-black/8 dark:ring-white/10"
    >
      <Link
        to="/"
        className="flex items-center gap-3 rounded-2xl p-2 text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <span className="flex size-10 items-center justify-center rounded-2xl bg-muted">
          <HouseIcon className="size-5" />
        </span>
        <span className="font-semibold">{t("Home")}</span>
      </Link>
      <ol className="flex flex-col gap-1">
        {levels.map((entry) => {
          const active = entry.level === current;
          const Icon = entry.icon;
          if (!active && !isUnlocked(module, entry.level, completed, unlockAll)) {
            return (
              <li key={entry.level}>
                <span
                  aria-disabled
                  aria-label={lockedLabel(entry)}
                  className="flex items-center gap-3 rounded-2xl p-2 text-muted-foreground opacity-60"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-muted">
                    <LockIcon className="size-4" />
                  </span>
                  <span className="flex flex-col text-left leading-tight">
                    <span className="text-xs font-semibold">
                      {t("Stage {n}", { n: entry.level })}
                    </span>
                    <span className="font-bold">{entry.label}</span>
                  </span>
                </span>
              </li>
            );
          }
          const done = isComplete(module, entry.level, completed);
          return (
            <li key={entry.level} style={hueStyle(entry.hue)}>
              <Link
                to={entry.to}
                params={{ moduleId: module.id }}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-2xl p-2 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  active ? "stage-soft" : "hover:bg-muted",
                )}
              >
                <span
                  className={cn(
                    "flex size-10 shrink-0 items-center justify-center rounded-2xl",
                    active ? "stage-chip shadow-sm" : "stage-tile",
                  )}
                >
                  <Icon className="size-5" />
                </span>
                <span className="flex flex-1 flex-col text-left leading-tight">
                  <span className="text-xs font-semibold opacity-75">
                    {t("Stage {n}", { n: entry.level })}
                  </span>
                  <span className="font-bold">{entry.label}</span>
                </span>
                {done && <CheckIcon aria-label="done" className="stage-ink size-4" />}
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** Tablets: the stages as a compact pill bar above the banner. */
function StageBar({
  module,
  levels,
  current,
  completed,
  unlockAll,
}: {
  module: Module;
  levels: LevelEntry[];
  current: Level;
  completed: readonly string[];
  unlockAll: boolean;
}) {
  return (
    <nav
      aria-label={`${t("Stages")}`}
      className="flex max-w-full items-center gap-1 overflow-x-auto rounded-full bg-card p-1 text-sm shadow-sm ring-1 ring-black/8 dark:ring-white/10"
    >
      {levels.map((entry) => {
        const active = entry.level === current;
        if (!active && !isUnlocked(module, entry.level, completed, unlockAll)) {
          return (
            <span
              key={entry.level}
              aria-disabled
              aria-label={lockedLabel(entry)}
              className="flex items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold whitespace-nowrap text-muted-foreground opacity-60"
            >
              <LockIcon className="size-3.5" />
              {entry.level} · {entry.label}
            </span>
          );
        }
        return (
          <Link
            key={entry.level}
            to={entry.to}
            params={{ moduleId: module.id }}
            style={hueStyle(entry.hue)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              active ? "stage-chip" : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {entry.level} · {entry.label}
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * Phones: a floating tab bar at the bottom: Home, then one tab per stage.
 * The active tab grows into a coloured pill with its name, like the reference.
 */
export function BottomNav({
  module,
  levels,
  current,
  completed,
}: {
  module?: Module;
  levels: LevelEntry[];
  current: Level | "home";
  completed: readonly string[];
}) {
  const unlockAll = useProgress((state) => state.unlockAll);
  const tab =
    "flex h-9 min-w-8 shrink-0 items-center justify-center gap-1 rounded-full px-2 text-xs font-bold whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50";
  return (
    <nav
      aria-label={t("Main")}
      className="fixed inset-x-2.5 bottom-3 z-40 flex [scrollbar-width:none] items-center justify-between gap-0.5 overflow-x-auto rounded-full bg-card/95 p-1.5 shadow-[0_10px_30px_-10px_oklch(0.3_0.05_265/0.35)] ring-1 ring-black/8 backdrop-blur sm:hidden dark:ring-white/10 [&::-webkit-scrollbar]:hidden"
    >
      <Link
        to="/"
        aria-label={t("Home")}
        aria-current={current === "home" ? "page" : undefined}
        style={hueStyle(165)}
        className={cn(tab, current === "home" ? "stage-chip" : "text-muted-foreground")}
      >
        <HouseIcon className="size-5" />
        {current === "home" && <span>{t("Home")}</span>}
      </Link>
      {module &&
        levels.map((entry) => {
          const active = entry.level === current;
          const Icon = entry.icon;
          if (!active && !isUnlocked(module, entry.level, completed, unlockAll)) {
            return (
              <span
                key={entry.level}
                aria-disabled
                aria-label={lockedLabel(entry)}
                className={cn(tab, "text-muted-foreground opacity-50")}
              >
                <LockIcon className="size-4" />
              </span>
            );
          }
          return (
            <Link
              key={entry.level}
              to={entry.to}
              params={{ moduleId: module.id }}
              aria-label={`${t("Stage {n}", { n: entry.level })}: ${entry.label}`}
              aria-current={active ? "page" : undefined}
              style={hueStyle(entry.hue)}
              className={cn(tab, active ? "stage-chip" : "stage-ink")}
            >
              <Icon className="size-5" />
              {active && <span>{entry.label}</span>}
            </Link>
          );
        })}
    </nav>
  );
}
