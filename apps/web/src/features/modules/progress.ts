import { create } from "zustand";
import { cheer, promptStageComplete } from "@/features/celebrate/cheer.ts";
import { createJSONStorage, persist } from "zustand/middleware";
import { track } from "@/app/analytics.ts";

/**
 * The learner's progress through the stages, kept in this browser only (like
 * the activity log):
 *   - `last`: the last stage page opened, for "Pick up where you left off".
 *   - `completed`: stages finished, as "kitchen:3". A stage unlocks only when
 *     the stage before it is finished.
 *   - `rightAnswers`: right answers across all stages, for the badges.
 *   - `points`: earned per right answer by how many tries it took (POINTS),
 *     plus a bonus for each stage finished.
 *
 * What "finished" means for each stage:
 *   1 Learn      every word seen
 *   2 Translate  the whole round answered (< 3 mistakes)
 *   3 Match      every group matched (< 3 mistakes per group)
 *   4 Sequence   every group's verbs chosen and steps in order
 *   5 Phrases    every group done
 *   6 Speak      both partner rounds completed
 *   7 Make It    the milkshake sequence completed
 */
interface ProgressState {
  last?: { moduleId: string; level: number };
  completed: string[];
  rightAnswers: number;
  points: number;
  /** Prototype helper so testers can jump to any stage without playing 1..N first. */
  unlockAll: boolean;
  visit: (moduleId: string, level: number) => void;
  complete: (moduleId: string, level: number) => void;
  addRight: (points: number) => void;
  addPoints: (points: number) => void;
  toggleUnlockAll: () => void;
}

/**
 * Points: a right answer is worth more the fewer tries it took; wrong answers
 * cost nothing, they only lower what the right one earns. Finishing a stage
 * adds a bonus.
 */
export const POINTS = { firstTry: 10, secondTry: 5, later: 2, stage: 25 };

export const pointsFor = (attempt: number) =>
  attempt <= 1 ? POINTS.firstTry : attempt === 2 ? POINTS.secondTry : POINTS.later;

export const stageKey = (moduleId: string, level: number) => `${moduleId}:${level}`;

export const useProgress = create<ProgressState>()(
  persist(
    (set) => ({
      completed: [],
      rightAnswers: 0,
      points: 0,
      unlockAll: false,
      addRight: (points) =>
        set((state) => ({ rightAnswers: state.rightAnswers + 1, points: state.points + points })),
      addPoints: (points) => set((state) => ({ points: state.points + points })),
      visit: (moduleId, level) => set({ last: { moduleId, level } }),
      complete: (moduleId, level) =>
        set((state) => {
          const key = stageKey(moduleId, level);
          return state.completed.includes(key) ? state : { completed: [...state.completed, key] };
        }),
      toggleUnlockAll: () => set((state) => ({ unlockAll: !state.unlockAll })),
    }),
    {
      name: "mh.progress",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: ({ last, completed, rightAnswers, points, unlockAll }) => ({
        last,
        completed,
        rightAnswers,
        points,
        unlockAll,
      }),
    },
  ),
);

/**
 * Records stage completion (and awards stage bonus points the first time),
 * returning the bonus points earned on this completion (`0` if already earned).
 */
export function recordStageComplete(moduleId: string, level: number): number {
  const state = useProgress.getState();
  const firstTime = !state.completed.includes(stageKey(moduleId, level));
  track("stage_completed", { moduleId, stage: level, firstTime });
  if (!firstTime) return 0;
  state.complete(moduleId, level);
  state.addPoints(POINTS.stage);
  return POINTS.stage;
}

/**
 * Marks this stage finished and opens the "Move onto next stage? Yes / No"
 * completion modal.
 */
export function completeStage(moduleId: string, level: number) {
  const bonus = recordStageComplete(moduleId, level);
  promptStageComplete(moduleId, level, bonus);
}

/**
 * For the stage views: a right answer on the given try (1 = first try).
 * Adds its points; the mascot cheers with what was earned.
 */
export function cheerRight(attempt = 1) {
  const points = pointsFor(attempt);
  useProgress.getState().addRight(points);
  cheer(undefined, `+${points}`);
}
