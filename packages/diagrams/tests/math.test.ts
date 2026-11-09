import { describe, expect, test } from "vite-plus/test";
import { ballOnShot, shotEnd, shotTiming } from "../src/math/ball-flight.ts";
import { curvedPathPoint } from "../src/math/curve.ts";
import { interpolateKeyframes, segment } from "../src/math/interpolate.ts";

describe("ball flight", () => {
  const shot = { carry: 0.5, apex: 0.4, roll: 0.2 };

  test("starts at the start and ends at rest on the ground", () => {
    expect(ballOnShot(0.1, shot, 0)).toEqual({ x: 0.1, h: 0 });
    const end = ballOnShot(0.1, shot, 1);
    expect(end.x).toBeCloseTo(shotEnd(0.1, shot));
    expect(end.h).toBe(0);
  });

  test("peaks near the apex, after the midpoint of the carry", () => {
    const { flight } = shotTiming(shot);
    let best = { s: 0, h: 0 };
    for (let s = 0; s <= flight; s += 0.001) {
      const h = ballOnShot(0, shot, s).h;
      if (h > best.h) best = { s, h };
    }
    expect(best.h).toBeCloseTo(0.4, 2);
    expect(best.s / flight).toBeGreaterThan(0.5);
  });

  test("a putt only rolls", () => {
    const putt = { carry: 0, apex: 0, roll: 0.6 };
    expect(shotTiming(putt)).toEqual({ flight: 0, roll: 1 });
    expect(ballOnShot(0, putt, 0.5).h).toBe(0);
  });
});

describe("curved path", () => {
  test("straight shot goes straight up the screen", () => {
    const p = curvedPathPoint(0, 0, 100, 1);
    expect(p.x).toBeCloseTo(0);
    expect(p.y).toBeCloseTo(-100);
  });

  test("a draw starts right and finishes left of where it was heading", () => {
    const early = curvedPathPoint(11, -26, 100, 0.3);
    const end = curvedPathPoint(11, -26, 100, 1);
    expect(early.x).toBeGreaterThan(0);
    expect(end.x).toBeLessThan(early.x);
    expect(Math.abs(end.x)).toBeLessThan(10);
  });
});

describe("keyframes", () => {
  const frames = [
    { at: 0.2, pose: { a: 0 } },
    { at: 0.6, pose: { a: 10 } },
  ];
  test("holds outside the keyframe range and interpolates inside", () => {
    expect(interpolateKeyframes(frames, 0).a).toBe(0);
    expect(interpolateKeyframes(frames, 1).a).toBe(10);
    expect(interpolateKeyframes(frames, 0.4).a).toBeCloseTo(5);
  });
  test("segment clamps", () => {
    expect(segment(0.1, 0.2, 0.4)).toBe(0);
    expect(segment(0.3, 0.2, 0.4)).toBeCloseTo(0.5);
    expect(segment(0.9, 0.2, 0.4)).toBe(1);
  });
});
