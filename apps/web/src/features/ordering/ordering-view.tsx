import { type ActivityLog, type Module, type StepCard, type StepPart, ordering } from "@mh/core";
import { Button } from "@mh/ui/components/button";
import { Progress } from "@mh/ui/components/progress";
import { cn } from "@mh/ui/lib/utils";
import { ArrowRightIcon, CheckIcon, ListOrderedIcon, RotateCcwIcon, Undo2Icon } from "lucide-react";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { newId } from "@/app/activity-log.ts";
import { Instruction } from "@/components/instruction.tsx";
import { cheerRight, completeStage } from "@/features/modules/progress.ts";

/** How long a wrong verb stays red. */
const WRONG_FLASH_MS = 700;

type Phase = "verbs" | "order" | "done";

interface SetResult {
  setId: string;
  verbFirstTry: number;
  verbTotal: number;
  orderChecks: number;
  orderTries: number;
}

const blankKey = (cardId: string, blank: number) => `${cardId}:${blank}`;

/**
 * Level 4 — for each group of steps (one per set):
 *   1. Choose the verbs: every step shows its sentence with a blank and the
 *      choices underneath. Wrong picks flash red and are crossed out; the
 *      third wrong pick starts the verbs again, cards and choices reshuffled.
 *   2. Put them in order: tap steps on the left to add them to the numbered
 *      order on the right; tap a placed step to take it back, then check.
 *      A check that isn't all right is a mistake: it only says how many steps
 *      are out of place, never which ones. The third wrong check starts the
 *      order again with the steps reshuffled; the verbs stay done.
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
  /** Wrong verbs in this try at the group's verbs. */
  const [verbMistakes, setVerbMistakes] = useState(0);
  /** 1 for the first try at the verbs, 2 after one restart, … */
  const [verbTry, setVerbTry] = useState(1);
  /** Shown after the verbs start again, until the next pick. */
  const [verbsRestarted, setVerbsRestarted] = useState(false);
  /** The slot (1-based) each placed card is in. */
  const [numbers, setNumbers] = useState<Record<string, number>>({});
  /** Checks of this group's order, across restarts. */
  const [orderChecks, setOrderChecks] = useState(0);
  /** Wrong checks in this try at the order. */
  const [failedChecks, setFailedChecks] = useState(0);
  /** 1 for the first try at the order, 2 after one restart, … */
  const [orderTry, setOrderTry] = useState(1);
  /** What the last check said, shown until the learner moves a step. */
  const [orderNote, setOrderNote] = useState<
    { kind: "wrong"; wrong: number } | { kind: "restart" } | null
  >(null);
  /** The steps' order in the Steps list after a failed check reshuffles them. */
  const [dealt, setDealt] = useState<StepCard[] | null>(null);
  const [results, setResults] = useState<SetResult[]>([]);
  const shownAt = useRef(0);

  const round = rounds[index];
  const finished = index >= rounds.length;

  // Putting every group in order finishes Stage 4 and opens the next stage.
  useEffect(() => {
    if (finished) completeStage(module.id, 4);
  }, [finished, module.id]);
  const blankTotal = round ? round.cards.reduce((sum, card) => sum + card.blankCount, 0) : 0;
  const allVerbs = round ? solved.size === blankTotal : false;
  const allPlaced = round ? Object.keys(numbers).length === round.cards.length : false;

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
    const mistakes = correct ? verbMistakes : verbMistakes + 1;
    setVerbsRestarted(false);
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
      mistakes,
      msSinceShown: Date.now() - shownAt.current,
    });
    if (correct) {
      cheerRight(attempt);
      setSolved((prev) => new Set(prev).add(key));
      return;
    }
    if (ordering.tooManyMistakes(mistakes)) {
      // Third wrong verb: start the verbs again with cards and choices reshuffled.
      activity.record({
        type: "order_restart",
        moduleId: module.id,
        sessionOrderId,
        setId: round.setId,
        part: "verbs",
        mistakes,
        tryNumber: verbTry,
      });
      setTried({});
      setSolved(new Set());
      setFlash(null);
      setVerbMistakes(0);
      setVerbTry((n) => n + 1);
      setVerbsRestarted(true);
      setRounds((prev) => prev.map((r, i) => (i === index ? ordering.redeal(r) : r)));
      return;
    }
    setVerbMistakes(mistakes);
    setTried((prev) => ({ ...prev, [key]: [...(prev[key] ?? []), choice] }));
    setFlash({ key, choice });
  };

  /** Moves a step into the first empty slot, or takes it back out. */
  const toggleCard = (cardId: string) => {
    if (!round || phase !== "order") return;
    setOrderNote(null);
    setNumbers((prev) => {
      if (prev[cardId]) {
        const { [cardId]: _removed, ...rest } = prev;
        return rest;
      }
      const used = new Set(Object.values(prev));
      let next = 1;
      while (used.has(next)) next++;
      return { ...prev, [cardId]: next };
    });
  };

  /**
   * Checks the order. All in place: the group is done. Otherwise it's a
   * mistake: say how many are out of place (not which), and on the third
   * wrong check start the order again, reshuffled.
   */
  const check = () => {
    if (!round || !allPlaced) return;
    const order = Object.entries(numbers)
      .sort(([, a], [, b]) => a - b)
      .map(([id]) => id);
    const result = ordering.checkOrder(round, order);
    const correctCount = Object.values(result).filter(Boolean).length;
    const passed = ordering.allInPlace(result);
    const attempt = orderChecks + 1;
    const now = Date.now();
    setOrderChecks(attempt);
    activity.record({
      type: "order_check",
      moduleId: module.id,
      sessionOrderId,
      setId: round.setId,
      attempt,
      order,
      correctCount,
      total: round.cards.length,
      passed,
      msSinceShown: now - shownAt.current,
    });

    if (!passed) {
      const failed = failedChecks + 1;
      if (ordering.tooManyMistakes(failed)) {
        activity.record({
          type: "order_restart",
          moduleId: module.id,
          sessionOrderId,
          setId: round.setId,
          part: "order",
          mistakes: failed,
          tryNumber: orderTry,
        });
        setNumbers({});
        setDealt(ordering.redeal(round).cards);
        setFailedChecks(0);
        setOrderTry((n) => n + 1);
        setOrderNote({ kind: "restart" });
      } else {
        setFailedChecks(failed);
        setOrderNote({ kind: "wrong", wrong: round.cards.length - correctCount });
      }
      return;
    }

    // The order counts as one answer: right on the first check, or after wrong ones.
    cheerRight(failedChecks + 1);
    const verbFirstTry = round.cards.reduce(
      (sum, card) =>
        sum +
        Array.from({ length: card.blankCount }, (_, b) => b).filter(
          (b) => !tried[blankKey(card.id, b)]?.length,
        ).length,
      0,
    );
    setResults((prev) => [
      ...prev,
      {
        setId: round.setId,
        verbFirstTry,
        verbTotal: blankTotal,
        orderChecks: attempt,
        orderTries: orderTry,
      },
    ]);
    setOrderNote(null);
    setPhase("done");
    activity.record({
      type: "order_finished",
      moduleId: module.id,
      sessionOrderId,
      setId: round.setId,
      verbFirstTry,
      verbTotal: blankTotal,
      verbTries: verbTry,
      orderChecks: attempt,
      orderTries: orderTry,
      durationMs: now - shownAt.current,
    });
  };

  const resetSet = () => {
    setPhase("verbs");
    setTried({});
    setSolved(new Set());
    setVerbMistakes(0);
    setVerbTry(1);
    setVerbsRestarted(false);
    setNumbers({});
    setOrderChecks(0);
    setFailedChecks(0);
    setOrderTry(1);
    setOrderNote(null);
    setDealt(null);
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
        <p className="text-sm text-muted-foreground">All groups done</p>
        <p className="text-3xl font-semibold">All in order!</p>
        <ul className="flex w-full flex-col divide-y rounded-2xl border bg-card px-4 text-left">
          {results.map((r, i) => (
            <li key={r.setId} className="flex flex-wrap items-baseline justify-between gap-2 py-3">
              <span className="font-medium">Group {i + 1}</span>
              <span className="text-sm text-muted-foreground tabular-nums">
                verbs {r.verbFirstTry}/{r.verbTotal} first try · order in {r.orderChecks}{" "}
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
      : phase === "order"
        ? 50 + (Object.keys(numbers).length / round.cards.length) * 50
        : 100;
  const mistakes = phase === "verbs" ? verbMistakes : failedChecks;
  const pool = (dealt ?? round.cards).filter((card) => !numbers[card.id]);
  const bySlot = new Map(
    round.cards.filter((card) => numbers[card.id]).map((card) => [numbers[card.id]!, card]),
  );

  return (
    <section className="mx-auto flex max-w-5xl flex-col gap-5">
      {/* Where the learner is: round, part, and progress through both parts. */}
      <div className="flex flex-col gap-3 rounded-2xl border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="flex items-center gap-4 text-sm">
            <span className="font-medium">
              Group {index + 1} of {rounds.length}
            </span>
            {phase !== "done" && (
              <span
                className="flex items-center gap-2 text-muted-foreground"
                aria-label={`${mistakes} of ${ordering.MISTAKE_LIMIT} mistakes; the last one restarts the ${phase === "verbs" ? "verbs" : "order"}`}
              >
                Mistakes
                <span className="flex gap-1">
                  {Array.from({ length: ordering.MISTAKE_LIMIT }, (_, i) => (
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
            )}
          </span>
          <ol className="flex flex-wrap gap-2 text-sm" aria-label="Parts">
            {(["verbs", "order"] as const).map((step, i) => {
              const current = phase === step || (phase === "done" && step === "order");
              const complete = step === "verbs" && phase !== "verbs";
              return (
                <li
                  key={step}
                  aria-current={current ? "step" : undefined}
                  className={cn(
                    "flex items-center gap-1.5 rounded-full px-3 py-1",
                    current && "bg-primary text-primary-foreground",
                    complete && "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
                    !current && !complete && "bg-muted text-muted-foreground",
                  )}
                >
                  {complete ? <CheckIcon className="size-3.5" /> : <span>{i + 1}.</span>}
                  {step === "verbs" ? "Choose the verbs" : "Put them in order"}
                </li>
              );
            })}
          </ol>
        </div>
        <div className="flex items-center gap-3">
          <Progress value={progress} className="flex-1" aria-label="Progress in this group" />
          {phase !== "done" && (
            <span className="text-sm font-medium whitespace-nowrap tabular-nums">
              {phase === "verbs"
                ? `${solved.size}/${blankTotal} verbs`
                : `${Object.keys(numbers).length}/${round.cards.length} steps`}
            </span>
          )}
        </div>
      </div>

      {/* What to do, in its own box (Michael, 11/18: "a jumble of text"). */}
      <Instruction
        alert={(phase === "verbs" && verbsRestarted) || (phase === "order" && orderNote !== null)}
      >
        {phase === "verbs" &&
          (verbsRestarted
            ? `That was ${ordering.MISTAKE_LIMIT} wrong verbs, so the verbs started again.`
            : `Choose the right verb for each step. ${ordering.MISTAKE_LIMIT} wrong and you start again.`)}
        {phase === "order" &&
          (orderNote?.kind === "restart"
            ? `That was ${ordering.MISTAKE_LIMIT} wrong checks, so the order started again with the steps shuffled.`
            : orderNote?.kind === "wrong"
              ? `${orderNote.wrong} ${orderNote.wrong === 1 ? "step is" : "steps are"} in the wrong place. Move some and check again.`
              : `Tap the steps in the order you'd do them. Tap a placed step to take it back. ${ordering.MISTAKE_LIMIT} wrong checks and the order starts again.`)}
        {phase === "done" && "All in order!"}
      </Instruction>

      {phase === "verbs" && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {round.cards.map((card) => (
            <li key={card.id}>
              <VerbCard
                card={card}
                solved={solved}
                tried={tried}
                flash={flash}
                onPick={(blank, choice, answer) => pickVerb(card, blank, choice, answer)}
              />
            </li>
          ))}
        </ul>
      )}

      {phase === "order" && (
        <div className="grid items-start gap-5 md:grid-cols-2">
          <Panel title="Steps" note={`${pool.length} left`}>
            {pool.length === 0 ? (
              <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">
                Every step is placed. Check your order when you're ready.
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {pool.map((card) => (
                  <li key={card.id}>
                    <button
                      type="button"
                      onClick={() => toggleCard(card.id)}
                      className="flex min-h-12 w-full items-center gap-3 rounded-xl border bg-card px-3 py-2 text-left transition-[border-color,translate] outline-none hover:-translate-y-0.5 hover:border-primary/50 focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      <span className="flex-1">{ordering.stepText(card)}</span>
                      <ArrowRightIcon className="size-4 shrink-0 text-muted-foreground" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Your order" note={`${bySlot.size}/${round.cards.length}`}>
            <ol className="flex flex-col gap-2">
              {round.cards.map((_, i) => {
                const slot = i + 1;
                const card = bySlot.get(slot);
                if (!card) {
                  return (
                    <li
                      key={slot}
                      className="flex min-h-12 items-center gap-3 rounded-xl border border-dashed px-3 py-2 text-sm text-muted-foreground"
                    >
                      <SlotNumber value={slot} state="empty" />
                      Step {slot}
                    </li>
                  );
                }
                return (
                  <li key={slot}>
                    <button
                      type="button"
                      onClick={() => toggleCard(card.id)}
                      aria-label={`Step ${slot}: ${ordering.stepText(card)}, tap to take back`}
                      className="group flex min-h-12 w-full items-center gap-3 rounded-xl border border-primary/50 bg-primary/5 px-3 py-2 text-left transition-colors outline-none hover:bg-primary/10 focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      <SlotNumber value={slot} state="set" />
                      <span className="flex-1">{ordering.stepText(card)}</span>
                      <Undo2Icon className="size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                    </button>
                  </li>
                );
              })}
            </ol>
          </Panel>
        </div>
      )}

      {phase === "done" && (
        <Panel title="In order">
          <ol className="flex flex-col gap-2">
            {[...round.cards]
              .sort((a, b) => a.position - b.position)
              .map((card) => (
                <li
                  key={card.id}
                  className="flex min-h-12 items-center gap-3 rounded-xl border border-emerald-500/60 bg-emerald-500/10 px-3 py-2"
                >
                  <SlotNumber value={card.position} state="right" />
                  <span>{ordering.stepText(card)}</span>
                </li>
              ))}
          </ol>
        </Panel>
      )}

      <div className="flex min-h-10 flex-wrap items-center justify-center gap-4">
        {phase === "verbs" && (
          <Button onClick={() => setPhase("order")} disabled={!allVerbs}>
            <ListOrderedIcon data-icon="inline-start" />
            Now put them in order
          </Button>
        )}
        {phase === "order" && (
          <>
            {/* After a wrong check, move a step before checking again. */}
            <Button onClick={check} disabled={!allPlaced || orderNote?.kind === "wrong"}>
              Check order
            </Button>
          </>
        )}
        {phase === "done" && (
          <Button onClick={nextSet}>
            {index + 1 < rounds.length ? "Next group" : "See results"}
            <ArrowRightIcon data-icon="inline-end" />
          </Button>
        )}
      </div>
    </section>
  );
}

type Blank = Extract<StepPart, { kind: "blank" }>;

/** One step in part 1: the sentence with its blank(s), and the choices for the next blank below. */
function VerbCard({
  card,
  solved,
  tried,
  flash,
  onPick,
}: {
  card: StepCard;
  solved: Set<string>;
  tried: Record<string, string[]>;
  flash: { key: string; choice: string } | null;
  onPick: (blank: number, choice: string, answer: string) => void;
}) {
  const blanks = card.parts.flatMap((part, p) => (part.kind === "blank" ? [{ part, p }] : []));
  const active = blanks.findIndex((_, b) => !solved.has(blankKey(card.id, b)));
  const done = active === -1;
  const current: Blank | undefined = done ? undefined : blanks[active]!.part;
  const solvedCount = blanks.filter((_, b) => solved.has(blankKey(card.id, b))).length;
  const multi = blanks.length > 1;

  return (
    <div
      className={cn(
        "flex h-full flex-col justify-between gap-3 rounded-xl border p-4 transition-colors",
        done ? "border-emerald-500/60 bg-emerald-500/5" : "border-module-soft bg-module-soft/40",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="flex flex-1 flex-wrap items-baseline gap-x-1.5 text-lg leading-relaxed">
          {card.parts.map((part, p) => {
            if (part.kind === "text") return <Fragment key={p}>{part.text.trim()}</Fragment>;
            const b = blanks.findIndex((x) => x.p === p);
            if (solved.has(blankKey(card.id, b))) {
              return (
                <span key={p} className="font-semibold text-emerald-700 dark:text-emerald-400">
                  {part.answer}
                </span>
              );
            }
            return (
              <span
                key={p}
                aria-label="blank"
                className={cn(
                  "inline-block w-16 translate-y-0.5 border-b-2",
                  b === active ? "border-primary" : "border-muted-foreground/40",
                )}
              />
            );
          })}
        </p>
        {/* Steps with two blanks say so up front, and count the answers found. */}
        {multi && (
          <span
            className={cn(
              "mt-1 shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium tabular-nums",
              done
                ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                : "border-primary/40 bg-primary/10 text-primary",
            )}
          >
            {solvedCount}/{blanks.length} answers
          </span>
        )}
        {done && !multi && <CheckIcon className="mt-2 size-4 shrink-0 text-emerald-500" />}
      </div>

      {current && (
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label={multi ? `Choose verb ${active + 1} of ${blanks.length}` : "Choose a verb"}
        >
          {current.choices.map((choice) => {
            const key = blankKey(card.id, active);
            const wrong = tried[key]?.includes(choice);
            const flashing = flash?.key === key && flash.choice === choice;
            return (
              <button
                key={choice}
                type="button"
                disabled={wrong}
                onClick={() => onPick(active, choice, current.answer)}
                className={cn(
                  "min-w-20 flex-1 rounded-lg border bg-card px-3 py-1.5 text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  !wrong && "hover:border-foreground/25 hover:bg-muted",
                  wrong && "border-destructive/40 text-muted-foreground line-through opacity-60",
                  flashing && "animate-shake bg-destructive/15",
                )}
              >
                {choice}
              </button>
            );
          })}
        </div>
      )}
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

/** The step number at the start of a slot. */
function SlotNumber({ value, state }: { value: number; state: "empty" | "set" | "right" }) {
  return (
    <span
      className={cn(
        "flex size-7 shrink-0 items-center justify-center rounded-full border font-mono text-sm tabular-nums",
        state === "empty" && "border-dashed border-muted-foreground/50",
        state === "set" && "border-primary bg-primary text-primary-foreground",
        state === "right" && "border-emerald-500 bg-emerald-500 text-white",
      )}
    >
      {value}
    </span>
  );
}
