import { create } from "zustand";

/**
 * The mascot's cue: a small cheer for a right answer, a bigger one for a
 * finished stage. Not saved; the mascot (mascot.tsx) shows the latest one.
 */
export type CheerKind = "right" | "stage";

export interface Cheer {
  /** Changes every time, so the same cheer twice still replays. */
  id: number;
  kind: CheerKind;
  text: string;
}

const RIGHT_WORDS = ["Nice!", "Great!", "You got it!", "Yes!", "Well done!"];

/** How long each cheer stays on screen. */
const SHOW_MS = { right: 1400, stage: 2800 };

export const useCheer = create<{ current: Cheer | null }>(() => ({ current: null }));

let next = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

/** Shows a cheer, then clears it; a new cheer replaces the one on screen. */
export function cheer(kind: CheerKind, text?: string, prefix?: string) {
  next += 1;
  const id = next;
  const said = text ?? RIGHT_WORDS[id % RIGHT_WORDS.length]!;
  const words = prefix ? `${prefix} ${said}` : said;
  useCheer.setState({ current: { id, kind, text: words } });
  clearTimeout(timer);
  timer = setTimeout(() => useCheer.setState({ current: null }), SHOW_MS[kind]);
}
