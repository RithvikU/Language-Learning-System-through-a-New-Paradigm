import { t } from "@/app/i18n.ts";
import { type ActivityLog, type Module, type PhraseRow, phrasal } from "@mh/core";
import { Button } from "@mh/ui/components/button";
import { Progress } from "@mh/ui/components/progress";
import { cn } from "@mh/ui/lib/utils";
import { ArrowRightIcon, CheckIcon, RotateCcwIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { newId } from "@/app/activity-log.ts";
import { Instruction } from "@/components/instruction.tsx";
import { cheerRight, completeStage } from "@/features/modules/progress.ts";

/** How long a wrong pick shakes. */
const SHAKE_MS = 600;

interface GroupResult {
  groupId: string;
  mistakes: number;
  tries: number;
}

/**
 * Level 5 — for each group of verbs:
 *   1. choose each verb's preposition ("put" → "in"), then
 *   2. tap a verb and the object it goes with ("put in" → "the ice cream").
 * Every wrong preposition or wrong match is a mistake. The third one in a
 * group starts the group again right away, reshuffled, so guessing through it
 * doesn't work. Every pick is logged.
 */
export function PhrasalView({ module, activity }: { module: Module; activity: ActivityLog }) {
  const build = useCallback(
    () => phrasal.buildPhrasalRounds(module.phrasal?.groups ?? [], module.items),
    [module.phrasal, module.items],
  );

  const [sessionPhraseId, setSessionPhraseId] = useState(newId);
  const [rounds, setRounds] = useState(build);
  const [index, setIndex] = useState(0);
  /** 1 for the first try at this group, 2 after one restart, … */
  const [tryNumber, setTryNumber] = useState(1);
  const [mistakes, setMistakes] = useState(0);
  /** Verbs whose preposition has been chosen. */
  const [solved, setSolved] = useState<Set<string>>(new Set());
  /** Wrong prepositions tried, per verb. */
  const [tried, setTried] = useState<Record<string, string[]>>({});
  /** Wrong objects tried, per verb, for the points a right match earns. */
  const [objectMisses, setObjectMisses] = useState<Record<string, number>>({});
  /** Verbs matched with their object. */
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<string | null>(null);
  const [shake, setShake] = useState<string | null>(null);
  const [restarted, setRestarted] = useState(false);
  const [results, setResults] = useState<GroupResult[]>([]);
  const shownAt = useRef(0);
  const groupStartedAt = useRef(0);

  const round = rounds[index];
  const finished = index >= rounds.length;

  // Finishing every group finishes Stage 5.
  useEffect(() => {
    if (finished) completeStage(module.id, 5);
  }, [finished, module.id]);
  const done = round ? matched.size === round.rows.length : false;

  // A group appears (or starts again): start its clock and log it.
  useEffect(() => {
    if (!round) return;
    shownAt.current = Date.now();
    if (tryNumber === 1) groupStartedAt.current = shownAt.current;
    activity.record({
      type: "phrase_started",
      moduleId: module.id,
      sessionPhraseId,
      groupId: round.groupId,
      itemCount: round.rows.length,
      tryNumber,
    });
    // tryNumber only changes together with round, so this runs once per try.
  }, [activity, module.id, round, sessionPhraseId, tryNumber]);

  useEffect(() => {
    if (!shake) return;
    const timer = setTimeout(() => setShake(null), SHAKE_MS);
    return () => clearTimeout(timer);
  }, [shake]);

  const clearGroup = () => {
    setMistakes(0);
    setSolved(new Set());
    setTried({});
    setObjectMisses({});
    setMatched(new Set());
    setSelected(null);
    setShake(null);
  };

  /** Counts a mistake; past the limit, the group starts again reshuffled. */
  const mistake = (shakeKey: string): boolean => {
    if (!round) return false;
    const count = mistakes + 1;
    if (!phrasal.tooManyMistakes(count)) {
      setMistakes(count);
      setShake(shakeKey);
      return false;
    }
    activity.record({
      type: "phrase_restart",
      moduleId: module.id,
      sessionPhraseId,
      groupId: round.groupId,
      mistakes: count,
      tryNumber,
    });
    clearGroup();
    setRestarted(true);
    setTryNumber((n) => n + 1);
    setRounds((prev) => prev.map((r, i) => (i === index ? phrasal.redealPhrasal(r) : r)));
    return true;
  };

  const pickParticle = (row: PhraseRow, choice: string) => {
    if (!round || !row.particle || solved.has(row.itemId)) return;
    if (tried[row.itemId]?.includes(choice)) return;
    setRestarted(false);
    const correct = choice === row.particle.answer;
    activity.record({
      type: "phrase_particle",
      moduleId: module.id,
      sessionPhraseId,
      groupId: round.groupId,
      itemId: row.itemId,
      chosen: choice,
      correct,
      mistakes: correct ? mistakes : mistakes + 1,
      msSinceShown: Date.now() - shownAt.current,
    });
    if (correct) {
      cheerRight((tried[row.itemId]?.length ?? 0) + 1);
      setSolved((prev) => new Set(prev).add(row.itemId));
      setSelected(row.itemId);
      return;
    }
    if (!mistake(`${row.itemId}:${choice}`)) {
      setTried((prev) => ({ ...prev, [row.itemId]: [...(prev[row.itemId] ?? []), choice] }));
    }
  };

  const pickObject = (objectItemId: string) => {
    if (!round || !selected) return;
    setRestarted(false);
    const correct = objectItemId === selected;
    activity.record({
      type: "phrase_match",
      moduleId: module.id,
      sessionPhraseId,
      groupId: round.groupId,
      itemId: selected,
      objectItemId,
      correct,
      mistakes: correct ? mistakes : mistakes + 1,
      msSinceShown: Date.now() - shownAt.current,
    });
    if (!correct) {
      if (!mistake(`object:${objectItemId}`)) {
        setObjectMisses((prev) => ({ ...prev, [selected]: (prev[selected] ?? 0) + 1 }));
      }
      return;
    }
    cheerRight((objectMisses[selected] ?? 0) + 1);
    const next = new Set(matched).add(selected);
    setMatched(next);
    setSelected(null);
    if (next.size === round.rows.length) {
      setResults((prev) => [...prev, { groupId: round.groupId, mistakes, tries: tryNumber }]);
      activity.record({
        type: "phrase_finished",
        moduleId: module.id,
        sessionPhraseId,
        groupId: round.groupId,
        mistakes,
        tries: tryNumber,
        durationMs: Date.now() - groupStartedAt.current,
      });
    }
  };

  const nextGroup = () => {
    clearGroup();
    setRestarted(false);
    setTryNumber(1);
    setIndex((i) => i + 1);
  };

  const restart = () => {
    clearGroup();
    setRestarted(false);
    setTryNumber(1);
    setSessionPhraseId(newId());
    setRounds(build());
    setResults([]);
    setIndex(0);
  };

  if (finished) {
    const verbs = rounds.reduce((sum, r) => sum + r.rows.length, 0);
    return (
      <section className="mx-auto flex max-w-xl flex-col items-center gap-6 py-10 text-center">
        <p className="text-sm text-muted-foreground">{t("All groups done")}</p>
        <p className="text-3xl font-semibold tabular-nums">
          {t("All {n} verbs matched!", { n: verbs })}
        </p>
        <ul className="flex w-full flex-col divide-y rounded-2xl border bg-card px-4 text-left">
          {results.map((r, i) => (
            <li
              key={r.groupId}
              className="flex flex-wrap items-baseline justify-between gap-2 py-3"
            >
              <span className="font-medium">{t("Group {n}", { n: i + 1 })}</span>
              <span className="text-sm text-muted-foreground tabular-nums">
                {t("{a} mistakes · {b} tries", { a: r.mistakes, b: r.tries })}
              </span>
            </li>
          ))}
        </ul>
        <Button size="lg" onClick={restart}>
          <RotateCcwIcon data-icon="inline-start" />
          {t("Start over")}
        </Button>
      </section>
    );
  }

  if (!round) return null;

  const objects = round.objects.filter((object) => !matched.has(object.itemId));
  const steps = round.rows.length * 2;
  const progress =
    ((solved.size + round.rows.filter((r) => !r.particle).length + matched.size) / steps) * 100;

  return (
    <section className="mx-auto flex max-w-5xl flex-col gap-5">
      <div className="flex flex-col gap-3 rounded-2xl border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm font-medium">
            {t("Group {a} of {b}", { a: index + 1, b: rounds.length })}
          </span>
          <span
            className="flex items-center gap-2 text-sm text-muted-foreground"
            aria-label={t("{a} of {b} mistakes; the last one restarts the group", {
              a: mistakes,
              b: phrasal.MISTAKE_LIMIT,
            })}
          >
            {t("Mistakes")}
            <span className="flex gap-1">
              {Array.from({ length: phrasal.MISTAKE_LIMIT }, (_, i) => (
                <span
                  key={i}
                  className={cn(
                    "size-2.5 rounded-full border",
                    i < mistakes
                      ? "border-destructive bg-destructive"
                      : "border-muted-foreground/40",
                  )}
                />
              ))}
            </span>
          </span>
        </div>
        <Progress value={progress} aria-label={t("Progress in this group")} />
      </div>

      {/* What to do, in its own box, as on Stage 4 (Michael, 11/18). */}
      <Instruction alert={restarted && !done}>
        {done
          ? t("Every verb is matched.")
          : restarted
            ? t("That was {n} mistakes, so this group started again.", { n: phrasal.MISTAKE_LIMIT })
            : t(
                module.targetLanguage === "zh"
                  ? "Choose the word that completes each verb (放 + 进), then tap a verb and the object it goes with. {n} mistakes and the group starts again."
                  : "Choose each verb's preposition, then tap a verb and the object it goes with. {n} mistakes and the group starts again.",
                { n: phrasal.MISTAKE_LIMIT },
              )}
      </Instruction>

      <div className="grid items-start gap-5 md:grid-cols-2">
        <Panel title={t("Verbs")} note={`${matched.size}/${round.rows.length}`}>
          <ul className="flex flex-col gap-2">
            {round.rows.map((row) => (
              <li key={row.itemId}>
                <VerbRow
                  row={row}
                  ready={!row.particle || solved.has(row.itemId)}
                  matchedObject={
                    matched.has(row.itemId)
                      ? round.objects.find((o) => o.itemId === row.itemId)?.text
                      : undefined
                  }
                  selected={selected === row.itemId}
                  tried={tried[row.itemId] ?? []}
                  shake={shake}
                  onSelect={() => {
                    setRestarted(false);
                    setSelected((prev) => (prev === row.itemId ? null : row.itemId));
                  }}
                  onPick={(choice) => pickParticle(row, choice)}
                />
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title={t("Objects")} note={t("{n} left", { n: objects.length })}>
          {objects.length === 0 ? (
            <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">
              {t("All matched.")}
            </p>
          ) : (
            <>
              <p className="text-sm font-medium text-module-foreground">
                {selected
                  ? t("Which one goes with “{verb}”?", {
                      verb: phrasal.phraseText(round.rows.find((r) => r.itemId === selected)!),
                    })
                  : t("Tap a verb first.")}
              </p>
              <ul className="flex flex-col gap-2">
                {objects.map((object) => (
                  <li key={object.itemId}>
                    <button
                      type="button"
                      disabled={!selected}
                      onClick={() => pickObject(object.itemId)}
                      className={cn(
                        "flex min-h-12 w-full items-center rounded-xl border bg-card px-3 py-2 text-left transition-[border-color,background-color] outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                        selected && "hover:border-primary/60 hover:bg-primary/5",
                        shake === `object:${object.itemId}` &&
                          "animate-shake border-destructive bg-destructive/10",
                      )}
                    >
                      {object.text}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>
      </div>

      <div className="flex min-h-10 justify-center">
        {done && (
          <Button onClick={nextGroup}>
            {index + 1 < rounds.length ? t("Next group") : t("See results")}
            <ArrowRightIcon data-icon="inline-end" />
          </Button>
        )}
      </div>
    </section>
  );
}

/** One verb: its preposition choices first, then tappable for matching, then matched. */
function VerbRow({
  row,
  ready,
  matchedObject,
  selected,
  tried,
  shake,
  onSelect,
  onPick,
}: {
  row: PhraseRow;
  ready: boolean;
  matchedObject: string | undefined;
  selected: boolean;
  tried: string[];
  shake: string | null;
  onSelect: () => void;
  onPick: (choice: string) => void;
}) {
  if (matchedObject) {
    return (
      <div className="flex min-h-12 items-center gap-3 rounded-xl border border-emerald-500/60 bg-emerald-500/10 px-3 py-2">
        <span className="flex-1">
          <span className="font-semibold">{phrasal.phraseText(row)}</span> {matchedObject}
        </span>
        <CheckIcon className="size-4 shrink-0 text-emerald-500" />
      </div>
    );
  }

  if (ready) {
    return (
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        className={cn(
          "flex min-h-12 w-full items-center gap-2 rounded-xl border px-3 py-2 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
          selected
            ? "border-primary bg-primary text-primary-foreground"
            : "border-primary/50 bg-primary/5 hover:bg-primary/10",
        )}
      >
        <span className="font-semibold">{phrasal.phraseText(row)}</span>
        <span
          aria-hidden
          className={cn(
            "inline-block w-16 translate-y-1 border-b-2",
            selected ? "border-primary-foreground/70" : "border-muted-foreground/40",
          )}
        />
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-2 rounded-xl border bg-card p-3">
      <p className="flex items-baseline gap-2">
        <span className="font-semibold">{row.verb}</span>
        <span
          aria-label={t("blank")}
          className="inline-block w-12 translate-y-0.5 border-b-2 border-primary"
        />
      </p>
      <div
        className="flex flex-wrap gap-2"
        role="group"
        aria-label={t("Choices for {verb}", { verb: row.verb })}
      >
        {row.particle!.choices.map((choice) => {
          const wrong = tried.includes(choice);
          return (
            <button
              key={choice}
              type="button"
              disabled={wrong}
              onClick={() => onPick(choice)}
              className={cn(
                "min-w-16 flex-1 rounded-lg border bg-card px-3 py-1.5 text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                !wrong && "hover:border-primary/60 hover:bg-primary/10",
                wrong && "border-destructive/40 text-muted-foreground line-through opacity-60",
                shake === `${row.itemId}:${choice}` && "animate-shake bg-destructive/15",
              )}
            >
              {choice}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Panel({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-module-soft bg-module-soft/40 p-4">
      <header className="flex items-baseline justify-between">
        <h2 className="font-semibold">{title}</h2>
        {note && <span className="text-sm text-muted-foreground tabular-nums">{note}</span>}
      </header>
      {children}
    </section>
  );
}
