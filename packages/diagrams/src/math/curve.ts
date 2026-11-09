import { clamp01, toRadians, type Point } from "./interpolate.ts";

/**
 * A top-down ball path with constant curvature: the heading changes linearly
 * from `launch` to `launch + curve` degrees (0 = straight at the target,
 * positive = to the right). Returns an offset from the ball's start, with
 * forward as negative y (up the screen), after travelling `s` of `length`.
 */
export function curvedPathPoint(
  launchDeg: number,
  curveDeg: number,
  length: number,
  s: number,
): Point {
  const t = clamp01(s);
  const a = toRadians(launchDeg);
  const c = toRadians(curveDeg);

  // Closed form of ∫₀ᵗ (sin, cos)(a + c·u) du, with a straight-line fallback.
  let side: number;
  let forward: number;
  if (Math.abs(c) < 1e-6) {
    side = Math.sin(a) * t;
    forward = Math.cos(a) * t;
  } else {
    side = (Math.cos(a) - Math.cos(a + c * t)) / c;
    forward = (Math.sin(a + c * t) - Math.sin(a)) / c;
  }
  return { x: side * length, y: -forward * length };
}
