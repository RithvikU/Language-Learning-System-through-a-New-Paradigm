import { shuffle, type Random } from "./quiz.ts";
import type { GameChoice, GameSceneState, GameStep } from "./schema/game.ts";

/**
 * Level 7 — sequential milkshake-making game, pure logic.
 *
 * Each step presents shuffled command choices; picking a wrong command triggers
 * its mishap animation and counts as a mistake. On the third mistake, the
 * milkshake run resets to the start with freshly shuffled choices.
 */

export const MISTAKE_LIMIT = 3;

export const tooManyMistakes = (mistakes: number) => mistakes >= MISTAKE_LIMIT;

export interface DealtGameStep {
  id: string;
  number: number;
  itemId: string;
  prompt: string;
  scene: GameSceneState;
  choices: GameChoice[];
}

/** Builds a run of steps with each step's command choices shuffled. */
export function buildGameSteps(
  steps: readonly GameStep[],
  random: Random = Math.random,
): DealtGameStep[] {
  return steps.map((step, index) => ({
    id: step.id,
    number: index + 1,
    itemId: step.itemId,
    prompt: step.prompt,
    scene: step.scene,
    choices: shuffle(step.choices, random),
  }));
}

/** Which visual scene the kitchen counter should show before `stepIndex` is solved. */
export function sceneBeforeStep(
  steps: readonly Pick<DealtGameStep, "scene">[],
  stepIndex: number,
): GameSceneState {
  if (stepIndex <= 0) return "start";
  return steps[Math.min(stepIndex - 1, steps.length - 1)]?.scene ?? "start";
}
