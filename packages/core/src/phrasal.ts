import { shuffle, type Random } from "./quiz.ts";
import type { LexicalItem } from "./schema/lexicon.ts";
import { parseParticle, type PhrasalGroup } from "./schema/phrasal.ts";

/**
 * Level 5 — choose the preposition, then match the object. Pure logic only.
 *
 * Each round is one group. Every mistake (a wrong preposition or a wrong
 * match) counts; the `MISTAKE_LIMIT`th mistake in a group and the learner starts
 * that group again, reshuffled, so guessing through it doesn't work.
 */

/** The mistake that restarts a group: the third. */
export const MISTAKE_LIMIT = 3;

export interface PhraseRow {
  itemId: string;
  verb: string;
  /** Choices in the order shown, and the right one. None: no preposition to choose. */
  particle?: { choices: string[]; answer: string };
}

export interface PhraseObject {
  /** The verb this object belongs to. */
  itemId: string;
  text: string;
}

export interface PhrasalRound {
  groupId: string;
  /** Left column, in the group's order. */
  rows: PhraseRow[];
  /** Right column, shuffled so it never lines up with the rows. */
  objects: PhraseObject[];
}

function shuffleObjects(
  objects: readonly PhraseObject[],
  rows: readonly PhraseRow[],
  random: Random,
) {
  for (let tries = 0; tries < 20; tries++) {
    const out = shuffle(objects, random);
    if (out.some((object, i) => object.itemId !== rows[i]!.itemId)) return out;
  }
  return [...objects.slice(1), objects[0]!];
}

function dealRound(groupId: string, rows: PhraseRow[], objects: PhraseObject[], random: Random) {
  const shuffledRows = rows.map((row) =>
    row.particle
      ? { ...row, particle: { ...row.particle, choices: shuffle(row.particle.choices, random) } }
      : row,
  );
  return { groupId, rows: shuffledRows, objects: shuffleObjects(objects, rows, random) };
}

/** One round per group, in the groups' order. */
export function buildPhrasalRounds(
  groups: readonly PhrasalGroup[],
  items: readonly LexicalItem[],
  random: Random = Math.random,
): PhrasalRound[] {
  const lemma = new Map(items.map((item) => [item.id, item.lemma]));
  return groups.map((group) => {
    const rows = group.items.map((entry) => ({
      itemId: entry.itemId,
      verb: entry.verb ?? lemma.get(entry.itemId) ?? entry.itemId,
      ...(entry.particle ? { particle: parseParticle(entry.particle) } : {}),
    }));
    const objects = group.items.map((entry) => ({ itemId: entry.itemId, text: entry.object }));
    return dealRound(group.id, rows, objects, random);
  });
}

/** The same group shuffled again, for a fresh start after too many mistakes. */
export function redealPhrasal(round: PhrasalRound, random: Random = Math.random): PhrasalRound {
  return dealRound(round.groupId, round.rows, round.objects, random);
}

/** "put in", or just "defrost" when there is no preposition. */
export function phraseText(row: PhraseRow): string {
  if (!row.particle) return row.verb;
  // Chinese writes a verb and its complement together (放进); English spaces them (put in).
  const gap = /[\u3400-\u9fff]$/.test(row.verb) ? "" : " ";
  return `${row.verb}${gap}${row.particle.answer}`;
}

/** True once a group reaches the mistake limit and must start again. */
export const tooManyMistakes = (mistakes: number) => mistakes >= MISTAKE_LIMIT;
