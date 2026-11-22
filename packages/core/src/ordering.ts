import { shuffle, type Random } from "./quiz.ts";
import {
  parseStep,
  type OrderingRule,
  type OrderingSet,
  type StepPart,
} from "./schema/ordering.ts";

/**
 * Level 4 — pick the verbs, then put the steps in order. Pure logic only.
 *
 * Each card is one step. `position` is its 1-based index in the set's list.
 * When `rules` are provided on the set, any logical ordering that satisfies
 * every `[beforePos, afterPos]` prerequisite passes; otherwise `checkOrder`
 * falls back to exact `position === i + 1`.
 */

export const MISTAKE_LIMIT = 3;

/** True once wrong verb picks reach the limit. */
export const tooManyMistakes = (mistakes: number) => mistakes >= MISTAKE_LIMIT;

export interface StepCard {
  /** Stable within a set: "X-3" is the third step of set X. */
  id: string;
  /** Canonical 1-based index within the set. */
  position: number;
  parts: StepPart[];
  /** How many blanks this card has. */
  blankCount: number;
}

export interface OrderingRound {
  setId: string;
  label?: string;
  /** Cards in the order they are shown, never already in canonical order. */
  cards: StepCard[];
  /** Optional `[beforePos, afterPos]` precedence constraints (1-based). */
  rules?: OrderingRule[];
}

export interface BrokenRuleHint {
  beforeId: string;
  afterId: string;
  beforeText: string;
  afterText: string;
}

function toCards(set: OrderingSet): StepCard[] {
  return set.steps.map((line, i) => {
    const parts = parseStep(line);
    return {
      id: `${set.id}-${i + 1}`,
      position: i + 1,
      parts,
      blankCount: parts.filter((part) => part.kind === "blank").length,
    };
  });
}

/** Shuffles each blank's choices, so the right one isn't always in the same spot. */
function shuffleChoices(card: StepCard, random: Random): StepCard {
  return {
    ...card,
    parts: card.parts.map((part) =>
      part.kind === "blank" ? { ...part, choices: shuffle(part.choices, random) } : part,
    ),
  };
}

/** Shuffles so the cards are never dealt already in canonical order. */
function deal(cards: readonly StepCard[], random: Random): StepCard[] {
  const fresh = cards.map((card) => shuffleChoices(card, random));
  for (let tries = 0; tries < 20; tries++) {
    const out = shuffle(fresh, random);
    if (out.some((card, i) => card.position !== i + 1)) return out;
  }
  return [...fresh.slice(1), fresh[0]!];
}

/** One round per set, in the sets' order, with the cards freshly shuffled. */
export function buildOrderingRounds(
  sets: readonly OrderingSet[],
  random: Random = Math.random,
): OrderingRound[] {
  return sets.map((set) => ({
    setId: set.id,
    ...(set.label ? { label: set.label } : {}),
    cards: deal(toCards(set), random),
    ...(set.rules ? { rules: set.rules } : {}),
  }));
}

/** The step as one sentence with the right verbs filled in. */
export function stepText(card: StepCard): string {
  return card.parts.map((part) => (part.kind === "text" ? part.text : part.answer)).join("");
}

/**
 * Checks the learner's order: `order[i]` is the id of the card they numbered
 * `i + 1`. When `round.rules` is present, a card is marked `false` iff it
 * participates in at least one violated `[beforePos, afterPos]` constraint.
 */
export function checkOrder(
  round: OrderingRound,
  order: readonly string[],
): Record<string, boolean> {
  const byId = new Map(round.cards.map((card) => [card.id, card]));
  if (!round.rules || round.rules.length === 0) {
    return Object.fromEntries(order.map((id, i) => [id, byId.get(id)?.position === i + 1]));
  }

  const slotByPos = new Map<number, number>();
  order.forEach((id, slotIndex) => {
    const card = byId.get(id);
    if (card) slotByPos.set(card.position, slotIndex);
  });

  const brokenPositions = new Set<number>();
  for (const [beforePos, afterPos] of round.rules) {
    const beforeSlot = slotByPos.get(beforePos);
    const afterSlot = slotByPos.get(afterPos);
    if (beforeSlot === undefined || afterSlot === undefined || beforeSlot > afterSlot) {
      brokenPositions.add(beforePos);
      brokenPositions.add(afterPos);
    }
  }

  return Object.fromEntries(
    order.map((id) => {
      const card = byId.get(id);
      return [id, card != null && !brokenPositions.has(card.position)];
    }),
  );
}

/** Returns the first violated precedence rule in the learner's order, if any. */
export function firstBrokenRule(
  round: OrderingRound,
  order: readonly string[],
): BrokenRuleHint | null {
  if (!round.rules || round.rules.length === 0) return null;
  const byPos = new Map(round.cards.map((card) => [card.position, card]));
  const byId = new Map(round.cards.map((card) => [card.id, card]));
  const slotByPos = new Map<number, number>();
  order.forEach((id, slotIndex) => {
    const card = byId.get(id);
    if (card) slotByPos.set(card.position, slotIndex);
  });

  for (const [beforePos, afterPos] of round.rules) {
    const beforeSlot = slotByPos.get(beforePos);
    const afterSlot = slotByPos.get(afterPos);
    if (beforeSlot !== undefined && afterSlot !== undefined && beforeSlot > afterSlot) {
      const beforeCard = byPos.get(beforePos)!;
      const afterCard = byPos.get(afterPos)!;
      return {
        beforeId: beforeCard.id,
        afterId: afterCard.id,
        beforeText: stepText(beforeCard),
        afterText: stepText(afterCard),
      };
    }
  }
  return null;
}

/** The same round with its cards and choices shuffled again, for a fresh try. */
export function redeal(round: OrderingRound, random: Random = Math.random): OrderingRound {
  return { ...round, cards: deal(round.cards, random) };
}

/** Whether a checked order has every step in its place. */
export function allInPlace(result: Record<string, boolean>): boolean {
  return Object.values(result).every(Boolean);
}
