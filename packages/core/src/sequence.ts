/**
 * Pure navigation over an ordered list of items.
 *
 * Every presentation mode ("taste") shares one cursor, so switching modes
 * keeps the learner's place. `revealed` tracks how far they have got, which
 * is what the cumulative mode displays.
 */
export interface Sequence {
  readonly length: number;
  /** Currently focused position, 0-based. */
  readonly index: number;
  /** How many items have been shown so far (always > index). */
  readonly revealed: number;
}

const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), Math.max(max, 0));

export function createSequence(length: number, index = 0): Sequence {
  if (!Number.isInteger(length) || length < 0) {
    throw new RangeError(`invalid sequence length: ${length}`);
  }
  const at = clamp(Math.trunc(index), length - 1);
  return { length, index: at, revealed: length === 0 ? 0 : at + 1 };
}

export function goTo(sequence: Sequence, index: number): Sequence {
  const at = clamp(Math.trunc(index), sequence.length - 1);
  if (at === sequence.index) return sequence;
  return { ...sequence, index: at, revealed: Math.max(sequence.revealed, at + 1) };
}

export const next = (sequence: Sequence) => goTo(sequence, sequence.index + 1);
export const previous = (sequence: Sequence) => goTo(sequence, sequence.index - 1);
export const first = (sequence: Sequence) => goTo(sequence, 0);
export const last = (sequence: Sequence) => goTo(sequence, sequence.length - 1);

export const isAtStart = (sequence: Sequence) => sequence.index === 0;
export const isAtEnd = (sequence: Sequence) => sequence.index >= sequence.length - 1;

/** 0–1 share of items revealed so far. */
export const progress = (sequence: Sequence) =>
  sequence.length === 0 ? 0 : sequence.revealed / sequence.length;
