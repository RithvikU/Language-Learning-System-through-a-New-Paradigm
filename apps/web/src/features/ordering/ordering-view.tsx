import { type ActivityLog, type Module, type StepCard, type StepPart, ordering } from "@mh/core";
import { Button } from "@mh/ui/components/button";
import { Progress } from "@mh/ui/components/progress";
import { cn } from "@mh/ui/lib/utils";
import {
  ArrowRightIcon,
  CheckIcon,
  ListOrderedIcon,
  RotateCcwIcon,
  Undo2Icon,
  XIcon,
} from "lucide-react";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { newId } from "@/app/activity-log.ts";

/** How long a wrong verb stays red. */
const WRONG_FLASH_MS = 700;

type Phase = "verbs" | "order" | "done";

interface SetResult {
  setId: string;
  verbFirstTry: number;
  verbTotal: number;
  orderCorrect: number;
  orderTotal: number;
  orderTries: number;
}

const blankKey = (cardId: string, blank: number) => `${cardId}:${blank}`;

/**
 * Level 4 — for each group of steps (one per set):
 *   1. Choose the verbs: every step shows its sentence with a blank and the
 *      choices underneath. Wrong picks flash red and are crossed out; the
 *      third wrong pick starts the verbs again, cards and choices reshuffled.
 *   2. Put them in order: tap steps on the left to add them to the numbered
 *      order on the right; tap a placed step to take it back. Then check:
 *      - three or more steps wrong: every step goes back, reshuffled, and the
 *        order starts again. Nothing shows which steps were right, so learners
 *        can't keep the right ones and guess the rest.
 *      - fewer than three wrong: the group is scored, each step is marked right
 *        or wrong, and the right order is shown.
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
  /** After the one check: whether each card was in its right place. */
  const [checked, setChecked] = useState<Record<string, boolean> | null>(null);
  /** Checks made on this group's order so far. */
  const [tries, setTries] = useState(0);
  /** Steps wrong at the last failed check, shown until the learner moves a step. */
  const [failedWrong, setFailedWrong] = useState(0);
  /** The steps' order in the Steps list after a failed check reshuffles them. */
  const [dealt, setDealt] = useState<StepCard[] | null>(null);
  const [results, setResults] = useState<SetResult[]>([]);
  const shownAt = useRef(0);

  const round = rounds[index];
  const finished = index >= rounds.length;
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
        mistakes,
        verbTry,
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
    setFailedWrong(0);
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
   * Checks the order. More than three wrong: start the order again, reshuffled.
   * Otherwise: score it, mark each step, and show the right order.
   */
  const check = () => {
    if (!round || !allPlaced) return;
    const order = Object.entries(numbers)
      .sort(([, a], [, b]) => a - b)
      .map(([id]) => id);
    const result = ordering.checkOrder(round, order);
    const orderCorrect = Object.values(result).filter(Boolean).length;
    const orderTotal = round.cards.length;
    const passed = ordering.passes(result);
    const attempt = tries + 1;
    const now = Date.now();
    setTries(attempt);
    activity.record({
      type: "order_check",
      moduleId: module.id,
      sessionOrderId,
      setId: round.setId,
      attempt,
      order,
      correctCount: orderCorrect,
      total: orderTotal,
      passed,
      msSinceShown: now - shownAt.current,
    });
    if (!passed) {
      setNumbers({});
      setDealt(ordering.redeal(round).cards);
      setFailedWrong(orderTotal - orderCorrect);
      return;
    }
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
        orderCorrect,
        orderTotal,
        orderTries: attempt,
      },
    ]);
    setChecked(result);
    setPhase("done");
    activity.record({
      type: "order_finished",
      moduleId: module.id,
      sessionOrderId,
      setId: round.setId,
      verbFirstTry,
      verbTotal: blankTotal,
      orderCorrect,
      orderTotal,
      orderTries: attempt,
      verbTries: verbTry,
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
    setChecked(null);
    setTries(0);
    setFailedWrong(0);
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
        <p className="text-3xl font-semibold tabular-nums">
          {results.reduce((sum, r) => sum + r.orderCorrect, 0)} of{" "}
          {results.reduce((sum, r) => sum + r.orderTotal, 0)} steps in the right place
        </p>
        <ul className="flex w-full flex-col divide-y rounded-2xl border bg-card px-4 text-left">
          {results.map((r, i) => (
            <li key={r.setId} className="flex flex-wrap items-baseline justify-between gap-2 py-3">
              <span className="font-medium">Group {i + 1}</span>
              <span className="text-sm text-muted-foreground tabular-nums">
                verbs {r.verbFirstTry}/{r.verbTotal} first try · order {r.orderCorrect}/
                {r.orderTotal} · {r.orderTries} {r.orderTries === 1 ? "try" : "tries"}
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
  const orderCorrect = checked ? Object.values(checked).filter(Boolean).length : 0;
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
            <span className="font-medium">Group {index + 1}</span>
            {phase === "verbs" && (
              <span
                className="flex items-center gap-2 text-muted-foreground"
                aria-label={`${verbMistakes} of ${ordering.MISTAKE_LIMIT} mistakes; the last one restarts the verbs`}
              >
                Mistakes
                <span className="flex gap-1">
                  {Array.from({ length: ordering.MISTAKE_LIMIT }, (_, i) => (
                    <span
                      key={i}
                      className={cn(
                        "size-2.5 rounded-full border",
                        i < verbMistakes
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
        <Progress value={progress} aria-label="Progress in this group" />
        <p
          className={cn(
            "text-sm",
            phase === "verbs" && verbsRestarted ? "text-destructive" : "text-muted-foreground",
          )}
          aria-live="polite"
        >
          {phase === "verbs" &&
            (verbsRestarted
              ? `That was ${ordering.MISTAKE_LIMIT} wrong verbs, so the verbs started again.`
              : `Choose the right verb for each step · ${solved.size} of ${blankTotal} done · ${ordering.MISTAKE_LIMIT} wrong and you start again`)}
          {phase === "order" &&
            `Tap the steps in the order you'd do them. Tap a placed step to take it back. If ${ordering.MISTAKE_LIMIT} or more are in the wrong place, you start the order again.`}
          {phase === "done" &&
            `${orderCorrect} of ${round.cards.length} steps in the right place. Compare your order with the right one.`}
        </p>
      </div>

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

      {phase === "done" && checked && (
        <div className="grid items-start gap-5 md:grid-cols-2">
          <Panel title="Your order" note={`${orderCorrect}/${round.cards.length} right`}>
            <ol className="flex flex-col gap-2">
              {[...bySlot.entries()]
                .sort(([a], [b]) => a - b)
                .map(([slot, card]) => {
                  const right = checked[card.id];
                  return (
                    <li
                      key={slot}
                      aria-label={`Step ${slot}: ${ordering.stepText(card)}, ${right ? "right place" : `belongs at step ${card.position}`}`}
                      className={cn(
                        "flex min-h-12 items-center gap-3 rounded-xl border px-3 py-2",
                        right
                          ? "border-emerald-500/60 bg-emerald-500/10"
                          : "border-destructive/50 bg-destructive/10",
                      )}
                    >
                      <SlotNumber value={slot} state={right ? "right" : "wrong"} />
                      <span className="flex-1">{ordering.stepText(card)}</span>
                      {right ? (
                        <CheckIcon className="size-4 shrink-0 text-emerald-500" />
                      ) : (
                        <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                          <XIcon className="size-4 text-destructive" />
                          step {card.position}
                        </span>
                      )}
                    </li>
                  );
                })}
            </ol>
          </Panel>
          <Panel title="Right order">
            <ol className="flex flex-col gap-2">
              {[...round.cards]
                .sort((a, b) => a.position - b.position)
                .map((card) => (
                  <li
                    key={card.id}
                    className="flex min-h-12 items-center gap-3 rounded-xl border bg-card px-3 py-2"
                  >
                    <SlotNumber value={card.position} state="set" />
                    <span>{ordering.stepText(card)}</span>
                  </li>
                ))}
            </ol>
          </Panel>
        </div>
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
            {failedWrong > 0 && (
              <span className="text-sm text-destructive" aria-live="polite">
                {failedWrong} steps were in the wrong place, so the order starts again.
              </span>
            )}
            <Button onClick={check} disabled={!allPlaced}>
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
        "flex h-full flex-col justify-between gap-3 rounded-xl border bg-card p-4 transition-colors",
        done && "border-emerald-500/60 bg-emerald-500/5",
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
                  "min-w-20 flex-1 rounded-lg border px-3 py-1.5 text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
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
    <section className="flex flex-col gap-3 rounded-2xl border bg-muted/30 p-4">
      <header className="flex items-baseline justify-between">
        <h2 className="font-semibold">{title}</h2>
        {note && (
          <span className="font-mono text-xs text-muted-foreground tabular-nums">{note}</span>
        )}
      </header>
      {children}
    </section>
  );
}

/** The step number at the start of a slot. */
function SlotNumber({
  value,
  state,
}: {
  value: number;
  state: "empty" | "set" | "right" | "wrong";
}) {
  return (
    <span
      className={cn(
        "flex size-7 shrink-0 items-center justify-center rounded-full border font-mono text-sm tabular-nums",
        state === "empty" && "border-dashed border-muted-foreground/50",
        state === "set" && "border-primary bg-primary text-primary-foreground",
        state === "right" && "border-emerald-500 bg-emerald-500 text-white",
        state === "wrong" && "border-destructive bg-destructive text-white",
      )}
    >
      {value}
    </span>
  );
}
