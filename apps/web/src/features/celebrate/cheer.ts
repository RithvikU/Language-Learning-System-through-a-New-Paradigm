import { t } from "@/app/i18n.ts";
import { create } from "zustand";

/**
 * The mascot's cue: a small speech-bubble cheer for a right answer, plus a
 * modal stage-completion prompt ("Move onto next stage? Yes / No").
 */
export interface Cheer {
  /** Changes every time, so the same cheer twice still replays. */
  id: number;
  text: string;
}

export interface StagePrompt {
  id: number;
  moduleId: string;
  level: number;
  bonusPoints: number;
}

const RIGHT_WORDS = () => ["Nice!", "Great!", "You got it!", "Yes!", "Well done!"].map((w) => t(w));

/** How long a right-answer speech bubble stays on screen. */
const RIGHT_SHOW_MS = 1400;

export const useCheer = create<{
  current: Cheer | null;
  stagePrompt: StagePrompt | null;
}>(() => ({
  current: null,
  stagePrompt: null,
}));

let next = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

/** Shows a quick in-banner cheer, then clears it. */
export function cheer(text?: string, prefix?: string) {
  next += 1;
  const id = next;
  const options = RIGHT_WORDS();
  const said = text ?? options[id % options.length]!;
  const words = prefix ? `${prefix} ${said}` : said;
  useCheer.setState({ current: { id, text: words } });
  clearTimeout(timer);
  timer = setTimeout(() => useCheer.setState({ current: null }), RIGHT_SHOW_MS);
}

/** Opens the "Move onto next stage? Yes / No" modal for the given stage. */
export function promptStageComplete(moduleId: string, level: number, bonusPoints = 0) {
  next += 1;
  useCheer.setState({
    stagePrompt: { id: next, moduleId, level, bonusPoints },
  });
}

export function dismissStagePrompt() {
  useCheer.setState({ stagePrompt: null });
}
