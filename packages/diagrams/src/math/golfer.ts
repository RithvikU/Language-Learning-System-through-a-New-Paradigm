import { lerp, toRadians, type Point } from "./interpolate.ts";

/**
 * Face-on golfer (a right-hander facing the viewer, so the target is to the
 * screen's right). All angles in degrees.
 */
export type FaceOnPose = {
  /** Arms' angle from hanging straight down; positive = back (screen left). */
  arm: number;
  /** Wrist hinge: extra club angle relative to the arms. */
  hinge: number;
  /** Shoulder turn, 0 = square to the viewer, 1 = fully turned. */
  turn: number;
  /** Sideways hip shift in px; positive = toward the target. */
  hip: number;
  /** Posture: 0 = standing tall, 1 = athletic address posture. */
  bend: number;
  /** Stance width: 0 = feet together, 1 = shoulder width. */
  stance: number;
  /** Trail heel lift, 0–1 (rises in the finish). */
  heel: number;
};

export interface FaceOnSkeleton {
  head: Point;
  neck: Point;
  shoulderL: Point;
  shoulderR: Point;
  hips: Point;
  kneeTrail: Point;
  kneeLead: Point;
  footTrail: Point;
  footLead: Point;
  hands: Point;
  clubHead: Point;
}

export const GROUND_Y = 178;
const ARM = 46;
const CLUB = 44;

/** Direction for an angle measured from straight down, positive toward screen-left. */
const down = (deg: number): Point => {
  const a = toRadians(deg);
  return { x: -Math.sin(a), y: Math.cos(a) };
};

export function faceOnSkeleton(pose: FaceOnPose, centerX = 160): FaceOnSkeleton {
  const hipY = lerp(120, 128, pose.bend);
  const neckY = lerp(74, 84, pose.bend);
  const hips = { x: centerX + pose.hip, y: hipY };
  const neck = { x: centerX + pose.hip * 0.35, y: neckY };
  const half = 15 * (1 - 0.45 * pose.turn);
  const shoulderL = { x: neck.x - half, y: neckY + 2 };
  const shoulderR = { x: neck.x + half, y: neckY + 2 };
  const head = { x: centerX + pose.hip * 0.15, y: neckY - 13 };

  const spread = lerp(5, 18, pose.stance);
  const footTrail = { x: centerX - spread, y: GROUND_Y - pose.heel * 4 };
  const footLead = { x: centerX + spread, y: GROUND_Y };
  const flex = 4 * pose.bend;
  const kneeTrail = {
    x: lerp(hips.x - 6, footTrail.x, 0.5) + flex,
    y: lerp(hipY, footTrail.y, 0.5),
  };
  const kneeLead = {
    x: lerp(hips.x + 6, footLead.x, 0.5) - flex * 0.5,
    y: lerp(hipY, footLead.y, 0.5),
  };

  const shoulderMid = { x: neck.x, y: neckY + 4 };
  const armDir = down(pose.arm);
  const hands = { x: shoulderMid.x + armDir.x * ARM, y: shoulderMid.y + armDir.y * ARM };
  const clubDir = down(pose.arm + pose.hinge);
  // While standing tall the hands are higher, so the club would hang short of
  // the ground; that is intended (club not yet soled).
  const clubHead = { x: hands.x + clubDir.x * CLUB, y: hands.y + clubDir.y * CLUB };

  return {
    head,
    neck,
    shoulderL,
    shoulderR,
    hips,
    kneeTrail,
    kneeLead,
    footTrail,
    footLead,
    hands,
    clubHead,
  };
}

/** Rotates `p` about `origin` by `deg` (positive = clockwise on screen). */
export function rotate(p: Point, origin: Point, deg: number): Point {
  const a = toRadians(deg);
  const dx = p.x - origin.x;
  const dy = p.y - origin.y;
  return {
    x: origin.x + dx * Math.cos(a) - dy * Math.sin(a),
    y: origin.y + dx * Math.sin(a) + dy * Math.cos(a),
  };
}

/** A segment of `length` centred on `center`, vertical at 0°, rotated clockwise by `deg`. */
export function bar(center: Point, length: number, deg: number): [Point, Point] {
  const top = { x: center.x, y: center.y - length / 2 };
  const bottom = { x: center.x, y: center.y + length / 2 };
  return [rotate(top, center, deg), rotate(bottom, center, deg)];
}
