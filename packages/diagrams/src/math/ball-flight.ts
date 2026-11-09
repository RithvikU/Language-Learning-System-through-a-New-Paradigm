import { clamp01, easeOut, segment, toRadians, type Point } from "./interpolate.ts";

export interface ShotShape {
  carry: number;
  apex: number;
  roll: number;
}

/** Position along the ground (x, 0–1) and height above it (h, 0–1). */
export interface GroundPoint {
  x: number;
  h: number;
}

/**
 * Real ball flights peak late and come down steeper than they go up.
 * `sin(π·u^k)` peaks at u = 0.5^(1/k); k = 1.27 puts the apex at ~58 %.
 */
const FLIGHT_SKEW = 1.27;
export const flightHeight = (u: number) => Math.sin(Math.PI * clamp01(u) ** FLIGHT_SKEW);

/** How the ball's travel time splits between flying and rolling. */
export function shotTiming(shot: ShotShape): { flight: number; roll: number } {
  const flight = shot.carry > 0 ? 0.35 + 0.6 * shot.apex + 0.3 * shot.carry : 0;
  const roll = shot.roll > 0 ? 0.25 + 1.2 * shot.roll : 0;
  const total = flight + roll;
  return total === 0 ? { flight: 0, roll: 0 } : { flight: flight / total, roll: roll / total };
}

/**
 * Where the ball is at `s` (0 = struck, 1 = at rest) for a shot starting at
 * `start`. After landing there is a small hop, then a decelerating roll.
 */
export function ballOnShot(start: number, shot: ShotShape, s: number): GroundPoint {
  const timing = shotTiming(shot);
  const t = clamp01(s);

  if (timing.flight > 0 && t <= timing.flight) {
    const u = t / timing.flight;
    return { x: start + shot.carry * u, h: shot.apex * flightHeight(u) };
  }

  const landing = start + shot.carry;
  if (timing.roll === 0) return { x: landing, h: 0 };

  const v = segment(t, timing.flight, 1);
  const hop = shot.carry > 0 && shot.roll > 0.03 ? Math.min(0.03, shot.apex * 0.07) : 0;
  const h = v < 0.3 ? hop * Math.sin((Math.PI * v) / 0.3) : 0;
  return { x: landing + shot.roll * easeOut(v), h };
}

/** End position of a shot along the ground. */
export const shotEnd = (start: number, shot: ShotShape) => start + shot.carry + shot.roll;

/**
 * Side-view club as a pendulum about `pivot`. Angle 0 points straight down;
 * negative swings back (left), positive swings through (right).
 */
export function clubHead(pivot: Point, length: number, angleDeg: number): Point {
  const a = toRadians(angleDeg);
  return { x: pivot.x + Math.sin(a) * length, y: pivot.y + Math.cos(a) * length };
}
