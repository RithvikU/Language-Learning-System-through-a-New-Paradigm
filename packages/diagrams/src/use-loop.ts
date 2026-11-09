import { animate, useMotionValue, useMotionValueEvent } from "motion/react";
import { useEffect, useState } from "react";

export interface LoopOptions {
  /** Seconds for one pass from t = 0 to t = 1. */
  duration: number;
  /** Seconds to hold the final frame before looping. */
  pause?: number;
  /** Frame shown while not playing. */
  still: number;
}

/**
 * Normalised animation time for a looping diagram. While `playing`, it runs
 * 0 → 1 over `duration`, holds for `pause`, and repeats; otherwise it is
 * fixed at `still`. Renderers derive all geometry from this one number with
 * pure functions, so every frame (including the still) is deterministic.
 */
export function useLoop(playing: boolean, { duration, pause = 1, still }: LoopOptions): number {
  const progress = useMotionValue(0);
  const [t, setT] = useState(0);
  useMotionValueEvent(progress, "change", setT);

  useEffect(() => {
    if (!playing) return undefined;
    progress.jump(0);
    const controls = animate(progress, 1, {
      duration,
      ease: "linear",
      repeat: Infinity,
      repeatType: "loop",
      repeatDelay: pause,
    });
    return () => controls.stop();
  }, [playing, duration, pause, progress]);

  return playing ? t : still;
}
