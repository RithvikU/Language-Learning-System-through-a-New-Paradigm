import { type ActivityLog, type Module, type StepCard, ordering } from "@mh/core";
import { Button } from "@mh/ui/components/button";
import { Progress } from "@mh/ui/components/progress";
import { cn } from "@mh/ui/lib/utils";
import { ArrowRightIcon, CheckIcon, ListOrderedIcon, RotateCcwIcon } from "lucide-react";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { newId } from "@/app/activity-log.ts";

/** How long a wrong verb stays red. */
const WRONG_FLASH_MS = 700;

type Phase = "verbs" | "order" | "done";

interface SetResult {
  setId: string;
  verbFirstTry: number;
  verbTotal: number;
  orderChecks: number;
}

const blankKey = (cardId: string, blank: number) => `${cardId}:${blank}`;

/**
 * Level 4 — for each set (X, then Y):
 *   1. pick the right verb for every blank (wrong picks flash red; retry),
 *   2. tap the steps in order to number them 1–10, then Check: steps in the
 *      right place lock in green, the rest are cleared to number again.
 * Every verb try and every check is logged.
 */
export function OrderingView({ module, activity }: { module: Module; activity: ActivityLog }) {
  const build = useCallback(
    () => ordering.buildOrderingRounds(module.ordering?.sets ?? []),
    [module.ordering],
  );

  const [sessionOrderId, setSessionOrderId] = useState(newId);
  const [rounds, setRounds] = useState(build);
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>("verbs");
  /** Wrong choices tried, per blank. */
  const [tried, setTried] = useState<Record<string, string[]>>({});
  /** Blanks answered correctly. */
  const [solved, setSolved] = useState<Set<string>>(new Set());
  const [flash, setFlash] = useState<{ key: string; choice: string } | null>(null);
  /** The number the learner gave each card. */
  const [numbers, setNumbers] = useState<Record<string, number>>({});
  /** Cards confirmed in the right place by a check. */
  const [locked, setLocked] = useState<Set<string>>(new Set());
  const [checks, setChecks] = useState(0);
  const [lastWrong, setLastWrong] = useState(0);
  const [results, setResults] = useState<SetResult[]>([]);
  const shownAt = useRef(0);

  const round = rounds[index];
  const finished = index >= rounds.length;
  const blankTotal = round ? round.cards.reduce((sum, card) => sum + card.blankCount, 0) : 0;
  const allVerbs = round ? solved.size === blankTotal : false;
  const allNumbered = round ? Object.keys(numbers).length === round.cards.length : false;

  // A new set appears: start its clock and log it.
  useEffect(() => {
    if (!round) return;
    shownAt.current = Date.now();
    activity.record({
      type: "order_started",
      moduleId: module.id,
      sessionOrderId,
      setId: round.setId,
      stepCount: round.cards.length,
    });
  }, [activity, module.id, round, sessionOrderId]);

  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(null), WRONG_FLASH_MS);
    return () => clearTimeout(timer);
  }, [flash]);

  const pickVerb = (card: StepCard, blank: number, choice: string, answer: string) => {
    if (!round) return;
    const key = blankKey(card.id, blank);
    if (solved.has(key) || tried[key]?.includes(choice)) return;
    const correct = choice === answer;
    const attempt = (tried[key]?.length ?? 0) + 1;
    activity.record({
      type: "order_verb",
      moduleId: module.id,
      sessionOrderId,
      setId: round.setId,
      stepId: card.id,
      blank,
      chosen: choice,
      correct,
      attempt,
      msSinceShown: Date.now() - shownAt.current,
    });
    if (correct) {
      setSolved((prev) => new Set(prev).add(key));
    } else {
      setTried((prev) => ({ ...prev, [key]: [...(prev[key] ?? []), choice] }));
      setFlash({ key, choice });
    }
  };

  const tapCard = (cardId: string) => {
    if (!round || locked.has(cardId)) return;
    setLastWrong(0);
    setNumbers((prev) => {
      if (prev[cardId]) {
        const { [cardId]: _removed, ...rest } = prev;
        return rest;
      }
      // The smallest number not yet used, so gaps left by a check fill first.
      const used = new Set(Object.values(prev));
      let next = 1;
      while (used.has(next)) next++;
      return { ...prev, [cardId]: next };
    });
  };

  const check = () => {
    if (!round) return;
    const order = Object.entries(numbers)
      .sort(([, a], [, b]) => a - b)
      .map(([id]) => id);
    const result = ordering.checkOrder(round, order);
    const right = Object.keys(result).filter((id) => result[id]);
    const attempt = checks + 1;
    setChecks(attempt);
    activity.record({
      type: "order_check",
      moduleId: module.id,
      sessionOrderId,
      setId: round.setId,
      attempt,
      order,
      correctCount: right.length,
      total: round.cards.length,
      msSinceShown: Date.now() - shownAt.current,
    });
    setLocked(new Set(right));
    // Keep the right numbers; clear the rest so they can be numbered again.
    setNumbers(Object.fromEntries(right.map((id) => [id, numbers[id]!])));
    setLastWrong(round.cards.length - right.length);

    if (right.length === round.cards.length) {
      const verbFirstTry = round.cards.reduce(
        (sum, card) =>
          sum +
          Array.from({ length: card.blankCount }, (_, b) => b).filter(
            (b) => !tried[blankKey(card.id, b)]?.length,
          ).length,
        0,
      );
      const setResult = {
        setId: round.setId,
        verbFirstTry,
        verbTotal: blankTotal,
        orderChecks: attempt,
      };
      setResults((prev) => [...prev, setResult]);
      setPhase("done");
      activity.record({
        type: "order_finished",
        moduleId: module.id,
        sessionOrderId,
        setId: round.setId,
        verbFirstTry,
        verbTotal: blankTotal,
        orderChecks: attempt,
        durationMs: Date.now() - shownAt.current,
      });
    }
  };

  const resetSet = () => {
    setPhase("verbs");
    setTried({});
    setSolved(new Set());
    setNumbers({});
    setLocked(new Set());
    setChecks(0);
    setLastWrong(0);
  };

  const nextSet = () => {
    resetSet();
    setIndex((i) => i + 1);
  };

  const restart = () => {
    resetSet();
    setSessionOrderId(newId());
    setRounds(build());
    setResults([]);
    setIndex(0);
  };

  if (finished) {
    return (
      <section className="mx-auto flex max-w-xl flex-col items-center gap-6 py-10 text-center">
        <p className="text-sm text-muted-foreground">Both sets done</p>
        <p className="text-3xl font-semibold">{module.ordering?.title ?? "All in order!"}</p>
        <ul className="flex w-full flex-col divide-y rounded-2xl border bg-card px-4 text-left">
          {results.map((r) => (
            <li key={r.setId} className="flex flex-wrap justify-between gap-2 py-3">
              <span className="font-medium">Set {r.setId}</span>
              <span className="text-sm text-muted-foreground tabular-nums">
                verbs {r.verbFirstTry}/{r.verbTotal} first try · order right after {r.orderChecks}{" "}
                {r.orderChecks === 1 ? "check" : "checks"}
              </span>
            </li>
          ))}
        </ul>
        <Button size="lg" onClick={restart}>
          <RotateCcwIcon data-icon="inline-start" />
          Start over
        </Button>
      </section>
    );
  }

  if (!round) return null;

  const progress =
    phase === "verbs"
      ? (solved.size / blankTotal) * 50
      : 50 + (locked.size / round.cards.length) * 50;

  return (
    <section className="mx-auto flex max-w-3xl flex-col gap-5">
      <div className="flex items-center gap-3">
        <span className="text-sm font-medium whitespace-nowrap">
          Set {round.setId}
          <span className="text-muted-foreground">
            {" "}
            · {index + 1} of {rounds.length}
          </span>
        </span>
        <Progress value={progress} className="flex-1" aria-label="Progress in this set" />
      </div>

      <ol className="flex justify-center gap-2 text-sm" aria-label="Steps">
        {(["verbs", "order"] as const).map((step, i) => {
          const active = phase === step || (phase === "done" && step === "order");
          return (
            <li
              key={step}
              className={cn(
                "rounded-full px-3 py-1",
                active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
              )}
            >
              {i + 1}. {step === "verbs" ? "Choose the verbs" : "Put them in order"}
            </li>
          );
        })}
      </ol>

      <p className="text-center text-sm text-muted-foreground">
        {phase === "verbs"
          ? "Pick the right verb in each step."
          : phase === "order"
            ? "Tap the steps in the order you'd do them. Tap a number again to undo it."
            : "All in order!"}
      </p>

      {phase === "done" ? (
        <ol className="flex flex-col gap-2">
          {[...round.cards]
            .sort((a, b) => a.position - b.position)
            .map((card) => (
              <li
                key={card.id}
                className="flex items-center gap-3 rounded-xl border border-emerald-500/60 bg-emerald-500/10 px-3 py-2"
              >
                <Number value={card.position} state="right" />
                <span>{ordering.stepText(card)}</span>
              </li>
            ))}
        </ol>
      ) : (
        <ul className="flex flex-col gap-2">
          {round.cards.map((card) => {
            const isLocked = locked.has(card.id);
            const number = numbers[card.id];
            return (
              <li key={card.id}>
                {phase === "verbs" ? (
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-2 rounded-xl border bg-card px-3 py-3">
                    {card.parts.map((part, p) => {
                      if (part.kind === "text") return <Fragment key={p}>{part.text}</Fragment>;
                      const blank = card.parts.slice(0, p).filter((x) => x.kind === "blank").length;
                      const key = blankKey(card.id, blank);
                      if (solved.has(key)) {
                        return (
                          <span
                            key={p}
                            className="rounded-md bg-emerald-500/15 px-1.5 font-semibold text-emerald-700 dark:text-emerald-400"
                          >
                            {part.answer}
                          </span>
                        );
                      }
                      return (
                        <span
                          key={p}
                          className="inline-flex gap-1"
                          role="group"
                          aria-label="Choose a verb"
                        >
                          {part.choices.map((choice) => {
                            const wrong = tried[key]?.includes(choice);
                            const flashing = flash?.key === key && flash.choice === choice;
                            return (
                              <button
                                key={choice}
                                type="button"
                                disabled={wrong}
                                onClick={() => pickVerb(card, blank, choice, part.answer)}
                                className={cn(
                                  "rounded-md border px-2 py-0.5 text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                                  !wrong && "hover:border-primary/60 hover:bg-primary/10",
                                  wrong &&
                                    "border-destructive/50 text-muted-foreground line-through opacity-60",
                                  flashing && "animate-shake bg-destructive/15",
                                )}
                              >
                                {choice}
                              </button>
                            );
                          })}
                        </span>
                      );
                    })}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => tapCard(card.id)}
                    disabled={isLocked}
                    aria-label={`${ordering.stepText(card)}${number ? `, numbered ${number}` : ""}`}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-xl border bg-card px-3 py-2 text-left transition-[border-color,background-color,translate] outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                      !isLocked && "hover:-translate-y-0.5 hover:border-primary/50",
                      isLocked && "border-emerald-500/60 bg-emerald-500/10",
                      !isLocked && number && "border-primary/60 bg-primary/5",
                    )}
                  >
                    <Number value={number} state={isLocked ? "right" : number ? "set" : "empty"} />
                    <span className="flex-1">{ordering.stepText(card)}</span>
                    {isLocked && <CheckIcon className="size-4 text-emerald-500" />}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex min-h-10 flex-wrap items-center justify-center gap-4">
        {phase === "verbs" && allVerbs && (
          <Button onClick={() => setPhase("order")}>
            <ListOrderedIcon data-icon="inline-start" />
            Now put them in order
          </Button>
        )}
        {phase === "order" && (
          <>
            {lastWrong > 0 && (
              <span className="text-sm text-muted-foreground" aria-live="polite">
                {lastWrong} {lastWrong === 1 ? "step is" : "steps are"} in the wrong place. Number{" "}
                {lastWrong === 1 ? "it" : "them"} again.
              </span>
            )}
            <Button onClick={check} disabled={!allNumbered}>
              Check order
            </Button>
          </>
        )}
        {phase === "done" && (
          <Button onClick={nextSet}>
            {index + 1 < rounds.length ? `Next: set ${rounds[index + 1]!.setId}` : "See results"}
            <ArrowRightIcon data-icon="inline-end" />
          </Button>
        )}
      </div>
    </section>
  );
}

/** The numbered blank at the start of a step, like the worksheet's "___". */
function Number({ value, state }: { value?: number; state: "empty" | "set" | "right" }) {
  return (
    <span
      className={cn(
        "flex size-7 shrink-0 items-center justify-center rounded-full border font-mono text-sm tabular-nums",
        state === "empty" && "border-dashed border-muted-foreground/50 text-transparent",
        state === "set" && "border-primary bg-primary text-primary-foreground",
        state === "right" && "border-emerald-500 bg-emerald-500 text-white",
      )}
    >
      {value ?? "·"}
    </span>
  );
}
