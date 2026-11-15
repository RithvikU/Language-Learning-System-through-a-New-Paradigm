import { shuffle, type Random } from "./quiz.ts";
import { parseStep, type OrderingSet, type StepPart } from "./schema/ordering.ts";

/**
 * Level 4 — pick the verbs, then put the steps in order. Pure logic only.
 *
 * Each card is one step. `position` is where it belongs (1-based); the cards
 * are dealt shuffled, and the learner's order is checked against `position`.
 */

/**
 * Level 4's limit, as MH set it: the third wrong verb in a group starts the
 * verbs again, and an order with three or more steps in the wrong place starts
 * the order again. Both come back reshuffled.
 */
export const MISTAKE_LIMIT = 3;

/** True once the verb mistakes in a group reach the limit. */
export const tooManyMistakes = (mistakes: number) => mistakes >= MISTAKE_LIMIT;

export interface StepCard {
  /** Stable within a set: "X-3" is the third step of set X. */
  id: string;
  /** Where this step belongs, counting from 1. */
  position: number;
  parts: StepPart[];
  /** How many blanks this card has. */
  blankCount: number;
}

export interface OrderingRound {
  setId: string;
  /** Cards in the order they are shown, never already in the right order. */
  cards: StepCard[];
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

/** Shuffles so the cards are never dealt already in order. */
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
  return sets.map((set) => ({ setId: set.id, cards: deal(toCards(set), random) }));
}

/** The step as one sentence with the right verbs filled in. */
export function stepText(card: StepCard): string {
  return card.parts.map((part) => (part.kind === "text" ? part.text : part.answer)).join("");
}

/**
 * Checks the learner's order: `order[i]` is the id of the card they numbered
 * i + 1. Returns, for each card id, whether it is in its right place.
 */
export function checkOrder(
  round: OrderingRound,
  order: readonly string[],
): Record<string, boolean> {
  const byId = new Map(round.cards.map((card) => [card.id, card]));
  return Object.fromEntries(order.map((id, i) => [id, byId.get(id)?.position === i + 1]));
}

/** The same round with its cards and choices shuffled again, for a fresh try. */
export function redeal(round: OrderingRound, random: Random = Math.random): OrderingRound {
  return { ...round, cards: deal(round.cards, random) };
}

/** Whether a checked order passes: fewer than `MISTAKE_LIMIT` steps out of place. */
export function passes(result: Record<string, boolean>): boolean {
  return Object.values(result).filter((right) => !right).length < MISTAKE_LIMIT;
}
