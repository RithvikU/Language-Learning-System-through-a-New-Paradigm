import { t } from "@/app/i18n.ts";
import {
  type ActivityLog,
  type BrokenRuleHint,
  type Module,
  ordering,
  type StepCard,
  type StepPart,
} from "@mh/core";
import { Button } from "@mh/ui/components/button";
import { Progress } from "@mh/ui/components/progress";
import { cn } from "@mh/ui/lib/utils";
import {
  ArrowDownIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  CheckIcon,
  ListOrderedIcon,
  RotateCcwIcon,
  XIcon,
} from "lucide-react";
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
}

const blankKey = (cardId: string, blank: number) => `${cardId}:${blank}`;

/**
 * Level 4 — across two parts covering all 21 verbs:
 *   1. Choose the verbs: each step shows its sentence with a blank and three
 *      choices underneath. Three wrong picks reshuffle the verb choices.
 *   2. Put them in a logical order: tap steps on the left to add them to the
 *      numbered order on the right, and adjust any step in place with ↑/↓ or
 *      tap-to-swap. Checking validates genuine prerequisite pairs (e.g.
 *      Defrost before Scrape, Unscrew before Add) rather than one arbitrary
 *      sequence, highlights any out-of-order pair, and never wipes the learner's
 *      placed steps or sends them back to part 1.
 */
/** The time now; read in event handlers only. */
const clock = () => Date.now();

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
  /** Wrong verbs in this try at the part's verbs. */
  const [verbMistakes, setVerbMistakes] = useState(0);
  /** 1 for the first try at the verbs, 2 after one restart, … */
  const [verbTry, setVerbTry] = useState(1);
  /** Shown after the verbs start again, until the next pick. */
  const [verbsRestarted, setVerbsRestarted] = useState(false);
  /** The slot (1-based) each placed card is in. */
  const [numbers, setNumbers] = useState<Record<string, number>>({});
  /** Selected slot (1-based) in "Your order" for one-tap swapping. */
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  /** Checks of this part's order. */
  const [orderChecks, setOrderChecks] = useState(0);
  /** Per-card validation result from the last check, cleared on edit. */
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean> | null>(null);
  const [brokenHint, setBrokenHint] = useState<BrokenRuleHint | null>(null);
  const [results, setResults] = useState<SetResult[]>([]);
  const shownAt = useRef(0);

  const round = rounds[index];
  const finished = index >= rounds.length;
  const moduleVerbCount = module.items.length;

  // Finishing both parts completes Stage 4 and opens the next stage.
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

  const clearOrderCheckFeedback = () => {
    setCheckedMap(null);
    setBrokenHint(null);
  };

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

  /** Places an unplaced step into the first empty slot (or the selected empty slot). */
  const placeCard = (cardId: string) => {
    if (!round || phase !== "order") return;
    clearOrderCheckFeedback();
    setNumbers((prev) => {
      if (prev[cardId]) return prev;
      const used = new Set(Object.values(prev));
      if (selectedSlot !== null && !used.has(selectedSlot)) {
        setSelectedSlot(null);
        return { ...prev, [cardId]: selectedSlot };
      }
      let next = 1;
      while (used.has(next)) next++;
      return { ...prev, [cardId]: next };
    });
  };

  /** Removes a single placed card back to the Steps pool without disturbing others. */
  const removeCard = (cardId: string) => {
    if (!round || phase !== "order") return;
    clearOrderCheckFeedback();
    setSelectedSlot(null);
    setNumbers((prev) => {
      const { [cardId]: _removed, ...rest } = prev;
      return rest;
    });
  };

  /** Swaps two 1-based slots in place. */
  const swapSlots = (slotA: number, slotB: number) => {
    if (!round || slotA === slotB || slotA < 1 || slotB > round.cards.length) return;
    clearOrderCheckFeedback();
    setSelectedSlot(null);
    setNumbers((prev) => {
      const next = { ...prev };
      const cardA = Object.keys(prev).find((id) => prev[id] === slotA);
      const cardB = Object.keys(prev).find((id) => prev[id] === slotB);
      if (cardA) next[cardA] = slotB;
      if (cardB) next[cardB] = slotA;
      return next;
    });
  };

  const handleSlotTap = (slot: number) => {
    if (selectedSlot === null) {
      setSelectedSlot(slot);
      return;
    }
    if (selectedSlot === slot) {
      setSelectedSlot(null);
      return;
    }
    swapSlots(selectedSlot, slot);
  };

  /**
   * Validates logical step precedence. Valid steps turn green and stay right
   * where they are; any out-of-order pair is highlighted with a clear hint so
   * the learner can swap it in place without starting over.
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
    const now = clock();
    setOrderChecks(attempt);
    setSelectedSlot(null);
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
      setCheckedMap(result);
      setBrokenHint(ordering.firstBrokenRule(round, order));
      return;
    }

    cheerRight(attempt);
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
      },
    ]);
    clearOrderCheckFeedback();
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
      orderTries: 1,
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
    setSelectedSlot(null);
    setOrderChecks(0);
    clearOrderCheckFeedback();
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
        <p className="text-sm text-muted-foreground">{t("Both parts complete")}</p>
        <p className="text-3xl font-semibold">
          {t("All {n} verbs in sequence!", { n: moduleVerbCount })}
        </p>
        <ul className="flex w-full flex-col divide-y rounded-2xl border bg-card px-4 text-left">
          {results.map((r, i) => (
            <li key={r.setId} className="flex flex-wrap items-baseline justify-between gap-2 py-3">
              <span className="font-medium">
                {t("Part {n}", { n: i + 1 })}
                {rounds[i]?.label ? ` · ${rounds[i]!.label}` : ""}
              </span>
              <span className="text-sm text-muted-foreground tabular-nums">
                {t("verbs {a}/{b} first try · order in {n} checks", {
                  a: r.verbFirstTry,
                  b: r.verbTotal,
                  n: r.orderChecks,
                })}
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

  const progress =
    phase === "verbs"
      ? (solved.size / blankTotal) * 50
      : phase === "order"
        ? 50 + (Object.keys(numbers).length / round.cards.length) * 50
        : 100;
  const pool = round.cards.filter((card) => !numbers[card.id]);
  const bySlot = new Map(
    round.cards.filter((card) => numbers[card.id]).map((card) => [numbers[card.id]!, card]),
  );

  const wrongCount = checkedMap ? Object.values(checkedMap).filter((ok) => !ok).length : 0;

  return (
    <section className="mx-auto flex max-w-5xl flex-col gap-5">
      {/* Prominent 2-part header so learners see all 21 verbs are split across Part 1 and Part 2. */}
      <div className="flex flex-col gap-3 rounded-2xl border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {rounds.map((r, i) => {
              const isCurrent = i === index;
              const isDone = i < index;
              return (
                <span
                  key={r.setId}
                  className={cn(
                    "flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold",
                    isCurrent && "border-primary bg-module-soft text-module-foreground",
                    isDone &&
                      "border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
                    !isCurrent && !isDone && "border-border bg-muted/60 text-muted-foreground",
                  )}
                >
                  {isDone && <CheckIcon className="size-3.5" />}
                  {t("Part {a} of {b}", { a: i + 1, b: rounds.length })}
                  {r.label ? ` · ${r.label}` : ""} {t("({n} steps)", { n: r.cards.length })}
                </span>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {phase === "verbs" && (
              <span
                className="flex items-center gap-2 text-sm text-muted-foreground"
                aria-label={t("{a} of {b} mistakes; the last one restarts the verbs", {
                  a: verbMistakes,
                  b: ordering.MISTAKE_LIMIT,
                })}
              >
                {t("Mistakes")}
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
            <ol className="flex flex-wrap gap-2 text-sm" aria-label={t("Steps in this part")}>
              {(["verbs", "order"] as const).map((step, i) => {
                const current = phase === step || (phase === "done" && step === "order");
                const complete = step === "verbs" && phase !== "verbs";
                return (
                  <li
                    key={step}
                    aria-current={current ? "step" : undefined}
                    className={cn(
                      "flex items-center gap-1.5 rounded-full px-3 py-1 font-medium",
                      current && "bg-primary text-primary-foreground",
                      complete && "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
                      !current && !complete && "bg-muted text-muted-foreground",
                    )}
                  >
                    {complete ? <CheckIcon className="size-3.5" /> : <span>{i + 1}.</span>}
                    {step === "verbs" ? t("Choose the verbs") : t("Put them in order")}
                  </li>
                );
              })}
            </ol>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Progress value={progress} className="flex-1" aria-label={t("Progress in this part")} />
          {phase !== "done" && (
            <span className="text-sm font-medium whitespace-nowrap tabular-nums">
              {phase === "verbs"
                ? t("{a}/{b} verbs", { a: solved.size, b: blankTotal })
                : t("{a}/{b} steps", { a: Object.keys(numbers).length, b: round.cards.length })}
            </span>
          )}
        </div>
      </div>

      <Instruction
        alert={(phase === "verbs" && verbsRestarted) || (phase === "order" && checkedMap !== null)}
      >
        {phase === "verbs" &&
          (verbsRestarted
            ? t("That was {n} wrong verbs, so the verbs started again.", {
                n: ordering.MISTAKE_LIMIT,
              })
            : t(
                "Choose the right verb for each step — Part {a} of {b} (all {n} verbs are covered across both parts).",
                { a: index + 1, b: rounds.length, n: moduleVerbCount },
              ))}
        {phase === "order" &&
          (brokenHint
            ? t(
                "Almost there! “{a}” should come before “{b}”. Swap or move it with ↑/↓ and check again.",
                { a: brokenHint.beforeText, b: brokenHint.afterText },
              )
            : checkedMap !== null
              ? t(
                  wrongCount === 1
                    ? "1 step needs adjusting — move the highlighted step and check again."
                    : "{n} steps need adjusting — move the highlighted steps and check again.",
                  { n: wrongCount },
                )
              : t(
                  "Tap steps on the left to place them in a sensible order. Use ↑/↓ or tap two placed steps to swap them anytime.",
                ))}
        {phase === "done" && t("Great sequence — every step makes sense!")}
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
          <Panel title={t("Steps")} note={t("{n} left", { n: pool.length })}>
            {pool.length === 0 ? (
              <p className="rounded-xl border border-dashed bg-card/60 p-4 text-center text-sm text-muted-foreground">
                {t(
                  "Every step is placed. Adjust with ↑/↓ or tap two steps to swap, then check your order.",
                )}
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {pool.map((card) => (
                  <li key={card.id}>
                    <button
                      type="button"
                      onClick={() => placeCard(card.id)}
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

          <Panel title={t("Your order")} note={`${bySlot.size}/${round.cards.length}`}>
            <ol className="flex flex-col gap-2">
              {round.cards.map((_, i) => {
                const slot = i + 1;
                const card = bySlot.get(slot);
                const isSelected = selectedSlot === slot;
                if (!card) {
                  return (
                    <li key={slot}>
                      <button
                        type="button"
                        onClick={() => handleSlotTap(slot)}
                        className={cn(
                          "flex min-h-12 w-full items-center gap-3 rounded-xl border border-dashed px-3 py-2 text-left text-sm text-muted-foreground transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                          isSelected
                            ? "border-primary bg-primary/10 text-foreground"
                            : "bg-card/40 hover:border-primary/40",
                        )}
                      >
                        <SlotNumber value={slot} state="empty" />
                        Step {slot}
                      </button>
                    </li>
                  );
                }

                const checkState = checkedMap ? (checkedMap[card.id] ? "right" : "wrong") : "set";
                return (
                  <li
                    key={slot}
                    className={cn(
                      "flex min-h-12 items-center gap-2 rounded-xl border px-2.5 py-1.5 transition-colors",
                      isSelected && "border-primary bg-primary/15 ring-2 ring-primary/30",
                      !isSelected && checkState === "set" && "border-primary/45 bg-card",
                      !isSelected &&
                        checkState === "right" &&
                        "border-emerald-500/60 bg-emerald-500/12",
                      !isSelected &&
                        checkState === "wrong" &&
                        "border-destructive/70 bg-destructive/10",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => handleSlotTap(slot)}
                      aria-pressed={isSelected}
                      aria-label={t("Step {n}: {text} — tap to select and swap", {
                        n: slot,
                        text: ordering.stepText(card),
                      })}
                      className="flex min-w-0 flex-1 items-center gap-2.5 py-0.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                    >
                      <SlotNumber value={slot} state={checkState} />
                      <span className="flex-1 text-sm font-medium sm:text-base">
                        {ordering.stepText(card)}
                      </span>
                    </button>

                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        disabled={slot === 1}
                        onClick={() => swapSlots(slot, slot - 1)}
                        aria-label={t("Move step {n} up", { n: slot })}
                        className="flex size-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30"
                      >
                        <ArrowUpIcon className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={slot === round.cards.length}
                        onClick={() => swapSlots(slot, slot + 1)}
                        aria-label={t("Move step {n} down", { n: slot })}
                        className="flex size-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30"
                      >
                        <ArrowDownIcon className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeCard(card.id)}
                        aria-label={t("Remove step {n}", { n: slot })}
                        className="flex size-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/15 hover:text-destructive"
                      >
                        <XIcon className="size-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>
          </Panel>
        </div>
      )}

      {phase === "done" && (
        <Panel title={t("Your completed sequence")}>
          <ol className="flex flex-col gap-2">
            {Object.entries(numbers)
              .sort(([, a], [, b]) => a - b)
              .map(([id, slot]) => {
                const card = round.cards.find((c) => c.id === id)!;
                return (
                  <li
                    key={card.id}
                    className="flex min-h-12 items-center gap-3 rounded-xl border border-emerald-500/60 bg-emerald-500/12 px-3 py-2"
                  >
                    <SlotNumber value={slot} state="right" />
                    <span>{ordering.stepText(card)}</span>
                  </li>
                );
              })}
          </ol>
        </Panel>
      )}

      <div className="flex min-h-10 flex-wrap items-center justify-center gap-4">
        {phase === "verbs" && (
          <Button size="lg" onClick={() => setPhase("order")} disabled={!allVerbs}>
            <ListOrderedIcon data-icon="inline-start" />
            {t("Now put them in order")}
          </Button>
        )}
        {phase === "order" && (
          <Button size="lg" onClick={check} disabled={!allPlaced || checkedMap !== null}>
            {t("Check order")}
          </Button>
        )}
        {phase === "done" && (
          <Button size="lg" onClick={nextSet}>
            {index + 1 < rounds.length ? t("Continue to Part 2") : t("Finish Stage 4")}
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
        done ? "border-emerald-500/60 bg-emerald-500/8" : "border-module-soft bg-module-soft/40",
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
                aria-label={t("blank")}
                className={cn(
                  "inline-block w-16 translate-y-0.5 border-b-2",
                  b === active ? "border-primary" : "border-muted-foreground/40",
                )}
              />
            );
          })}
        </p>
        {multi && (
          <span
            className={cn(
              "mt-1 shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium tabular-nums",
              done
                ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                : "border-primary/40 bg-primary/10 text-primary",
            )}
          >
            {t("{a}/{b} answers", { a: solvedCount, b: blanks.length })}
          </span>
        )}
        {done && !multi && <CheckIcon className="mt-2 size-4 shrink-0 text-emerald-500" />}
      </div>

      {current && (
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label={
            multi
              ? t("Choose verb {a} of {b}", { a: active + 1, b: blanks.length })
              : t("Choose a verb")
          }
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
                  "min-w-20 flex-1 rounded-lg border bg-card px-3 py-1.5 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  !wrong && "hover:border-primary/50 hover:bg-muted",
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
    <section className="flex flex-col gap-3 rounded-2xl border border-module-soft bg-module-soft/35 p-4">
      <header className="flex items-baseline justify-between">
        <h2 className="font-semibold">{title}</h2>
        {note && <span className="text-sm text-muted-foreground tabular-nums">{note}</span>}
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
        "flex size-7 shrink-0 items-center justify-center rounded-full border font-mono text-sm font-bold tabular-nums",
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
