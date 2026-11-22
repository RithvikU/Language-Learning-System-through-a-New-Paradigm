import type { LexicalItem } from "./schema/lexicon.ts";

/**
 * Stage 2 — the choice quiz.
 *
 * The learner sees a word in their own language and picks its translation
 * from a few options. Pure logic only; the UI and logging live elsewhere.
 */

/** Returns a number in [0, 1). Injected so tests can be deterministic. */
export type Random = () => number;

/** Three wrong answers in a round restart the round reshuffled, matching Stages 4 and 5. */
export const MISTAKE_LIMIT = 3;

export const tooManyMistakes = (mistakes: number) => mistakes >= MISTAKE_LIMIT;

export interface QuizOption {
  /** The item this option is the translation of. */
  itemId: string;
  text: string;
  romanization?: string;
}

export interface QuizQuestion {
  itemId: string;
  /** What the learner is asked about, e.g. "unscrew". */
  prompt: string;
  /** Options in display order; exactly one has `itemId === question.itemId`. */
  options: QuizOption[];
}

export interface QuizSettings {
  /** Options per question, the right one included. Default 3. */
  optionCount?: number;
  /** Shuffle the question order. Default true. */
  shuffleQuestions?: boolean;
  /** Ask about only this many words (picked after shuffling). Default: all of them. */
  questionCount?: number;
  random?: Random;
}

/** Fisher–Yates shuffle into a new array. */
export function shuffle<T>(values: readonly T[], random: Random = Math.random): T[] {
  const out = [...values];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

const toOption = (item: LexicalItem): QuizOption => ({
  itemId: item.id,
  text: item.translation!.text,
  ...(item.translation!.romanization ? { romanization: item.translation!.romanization } : {}),
});

/**
 * One question per item that has a translation. Wrong options are other items
 * of the same list, picked at random, never sharing the right answer's text.
 */
export function buildQuiz(
  items: readonly LexicalItem[],
  settings: QuizSettings = {},
): QuizQuestion[] {
  const {
    optionCount = 3,
    shuffleQuestions = true,
    questionCount = Number.POSITIVE_INFINITY,
    random = Math.random,
  } = settings;
  if (!Number.isInteger(optionCount) || optionCount < 2) {
    throw new RangeError(`optionCount must be an integer ≥ 2, got ${optionCount}`);
  }

  const quizzable = items.filter((item) => item.translation);
  if (quizzable.length < optionCount) {
    throw new RangeError(
      `need at least ${optionCount} translated items for ${optionCount} options, got ${quizzable.length}`,
    );
  }

  const ordered = (shuffleQuestions ? shuffle(quizzable, random) : quizzable).slice(
    0,
    Math.max(1, questionCount),
  );
  // Wrong options still come from the whole list, not just the words asked about.
  return ordered.map((item) => {
    // Every option on screen must read differently, or the question is unfair.
    const seen = new Set([item.translation!.text]);
    const wrong: LexicalItem[] = [];
    for (const other of shuffle(quizzable, random)) {
      if (wrong.length === optionCount - 1) break;
      if (seen.has(other.translation!.text)) continue;
      seen.add(other.translation!.text);
      wrong.push(other);
    }
    if (wrong.length < optionCount - 1) {
      throw new RangeError(`not enough distinct translations to quiz "${item.id}"`);
    }
    return {
      itemId: item.id,
      prompt: item.lemma,
      options: shuffle([item, ...wrong], random).map(toOption),
    };
  });
}

/** What happened on one question: every option tried, in order. */
export interface QuestionOutcome {
  itemId: string;
  /** Option item ids the learner clicked, ending with the right one. */
  attempts: string[];
}

export interface QuizScore {
  total: number;
  /** Answered right on the first try. */
  firstTry: number;
  /** Item ids that needed more than one try, in the order they came up. */
  missed: string[];
}

export function scoreQuiz(outcomes: readonly QuestionOutcome[]): QuizScore {
  const missed = outcomes.filter((o) => o.attempts.length > 1).map((o) => o.itemId);
  return { total: outcomes.length, firstTry: outcomes.length - missed.length, missed };
}
