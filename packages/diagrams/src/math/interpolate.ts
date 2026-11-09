/** Small, pure animation helpers. Time `t` is always normalised to 0–1. */

export type Easing = (t: number) => number;

export const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Progress (0–1) of `t` within the window [from, to]. */
export const segment = (t: number, from: number, to: number) =>
  to <= from ? (t >= to ? 1 : 0) : clamp01((t - from) / (to - from));

export const linear: Easing = (t) => t;
export const easeIn: Easing = (t) => t * t;
export const easeOut: Easing = (t) => 1 - (1 - t) * (1 - t);
export const easeOutCubic: Easing = (t) => 1 - (1 - t) ** 3;
export const easeInOut: Easing = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

export interface Keyframe<P extends Record<string, number>> {
  at: number;
  pose: P;
  /** Easing used while travelling *into* this keyframe. */
  ease?: Easing;
}

/**
 * Interpolates a numeric pose between keyframes (which must be sorted by
 * `at`). Before the first / after the last keyframe the pose is held.
 */
export function interpolateKeyframes<P extends Record<string, number>>(
  frames: readonly Keyframe<P>[],
  t: number,
): P {
  const firstFrame = frames[0];
  if (!firstFrame) throw new Error("interpolateKeyframes needs at least one keyframe");
  if (t <= firstFrame.at) return firstFrame.pose;

  for (let i = 1; i < frames.length; i++) {
    const to = frames[i]!;
    if (t <= to.at) {
      const from = frames[i - 1]!;
      const k = (to.ease ?? easeInOut)(segment(t, from.at, to.at));
      const pose = {} as Record<string, number>;
      for (const key of Object.keys(to.pose)) {
        pose[key] = lerp(from.pose[key] ?? 0, to.pose[key] ?? 0, k);
      }
      return pose as P;
    }
  }
  return frames[frames.length - 1]!.pose;
}

export interface Point {
  x: number;
  y: number;
}

/** SVG path data through the given points. */
export function polyline(points: readonly Point[]): string {
  return points
    .map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
    .join(" ");
}

/** Samples `fn` over [from, to] (inclusive) into `steps + 1` points. */
export function sample(fn: (s: number) => Point, from: number, to: number, steps = 48): Point[] {
  if (to <= from) return [fn(from)];
  const points: Point[] = [];
  for (let i = 0; i <= steps; i++) points.push(fn(lerp(from, to, i / steps)));
  return points;
}

export const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
