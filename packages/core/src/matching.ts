import { shuffle, type Random } from "./quiz.ts";
import type { MatchGroup } from "./schema/matching.ts";
import type { LexicalItem } from "./schema/lexicon.ts";

/**
 * Level 3 — matching. Pure logic only; the screen lives in the web app.
 *
 * Each round is one group: its words in their listed order on the left, its
 * phrases shuffled on the right. A word matches the phrase with the same
 * `itemId`, so checking an answer is a comparison of two ids.
 */

export interface MatchCard {
  /** The word this card belongs to. */
  itemId: string;
  text: string;
}

/** Three wrong pairs in a group restart the group reshuffled, matching Stages 4 and 5. */
export const MISTAKE_LIMIT = 3;

export const tooManyMistakes = (mistakes: number) => mistakes >= MISTAKE_LIMIT;

export interface MatchRound {
  groupId: string;
  /** Left column: the words, in the group's order. */
  words: MatchCard[];
  /** Right column: the phrases, shuffled. */
  phrases: MatchCard[];
}

/**
 * Shuffles a column of phrases so it never lines up exactly with the words
 * (that would make the round trivial). Groups of one can't be helped.
 */
function shufflePhrases(cards: readonly MatchCard[], random: Random): MatchCard[] {
  if (cards.length < 2) return [...cards];
  for (let tries = 0; tries < 20; tries++) {
    const out = shuffle(cards, random);
    if (out.some((card, i) => card.itemId !== cards[i]!.itemId)) return out;
  }
  // Practically unreachable; rotate by one as a guaranteed fallback.
  return [...cards.slice(1), cards[0]!];
}

/** One round per group, in the groups' order, with freshly shuffled phrases. */
export function buildRounds(
  groups: readonly MatchGroup[],
  items: readonly LexicalItem[],
  random: Random = Math.random,
): MatchRound[] {
  const lemma = new Map(items.map((item) => [item.id, item.lemma]));
  return groups.map((group) => {
    const words = group.pairs.map((pair) => ({
      itemId: pair.itemId,
      text: lemma.get(pair.itemId) ?? pair.itemId,
    }));
    // The thing acted on is shown in the learner's own language when there is a translation.
    const phrases = group.pairs.map((pair) => ({
      itemId: pair.itemId,
      text: pair.translation ?? pair.phrase,
    }));
    return { groupId: group.id, words, phrases: shufflePhrases(phrases, random) };
  });
}

/** Reshuffles a group's phrases for a fresh try after too many mistakes. */
export function redealRound(round: MatchRound, random: Random = Math.random): MatchRound {
  const basePhrases = round.words.map((word) => {
    const found = round.phrases.find((p) => p.itemId === word.itemId);
    return found ?? word;
  });
  return { ...round, phrases: shufflePhrases(basePhrases, random) };
}

/** True when the phrase picked belongs to the word picked. */
export const isMatch = (wordItemId: string, phraseItemId: string) => wordItemId === phraseItemId;

/** Wrong tries per word in one round, to work out the score. */
export type MissCounts = Readonly<Record<string, number>>;

export interface RoundScore {
  total: number;
  /** Words matched without a wrong try first. */
  firstTry: number;
}

export function scoreRound(round: MatchRound, misses: MissCounts): RoundScore {
  const firstTry = round.words.filter((word) => !misses[word.itemId]).length;
  return { total: round.words.length, firstTry };
}
