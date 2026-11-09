import type { DiagramSpecOfKind } from "@mh/core";
import { useId } from "react";
import { ballOnShot, clubHead, shotEnd, type ShotShape } from "../math/ball-flight.ts";
import {
  easeIn,
  easeOut,
  interpolateKeyframes,
  lerp,
  polyline,
  sample,
  segment,
  type Point,
} from "../math/interpolate.ts";
import { Ball, DiagramSvg, Flag, Label, TeePeg, Tree } from "../svg/primitives.tsx";
import { c } from "../svg/theme.ts";
import type { DiagramRendererProps } from "../types.ts";
import { useLoop } from "../use-loop.ts";

type Spec = DiagramSpecOfKind<"ball-flight-side">;

const GROUND = 160;
const LEFT = 16;
const WIDTH = 288;
const HEIGHT = 128;
const BALL_R = 4.2;
const TEE_LIFT = 6;

const X = (x: number) => LEFT + x * WIDTH;
const Y = (h: number) => GROUND - h * HEIGHT;

// Timeline (normalised): club swings, strikes at IMPACT, ball travels, rests.
const IMPACT = 0.17;
const BALL_DONE = 0.86;
const DROP_DONE = 0.93;

const clubSwing = [
  { at: 0, pose: { a: 0 } },
  { at: 0.04, pose: { a: 0 } },
  { at: 0.1, pose: { a: -1 }, ease: easeOut },
  { at: IMPACT, pose: { a: 0 }, ease: easeIn },
  { at: 0.25, pose: { a: 1.05 }, ease: easeOut },
];

interface ClubGeometry {
  pivot: Point;
  length: number;
  amplitude: number;
  /** Where the club first meets the ground (for fat contact). */
  contactX: number;
}

function clubGeometry(spec: Spec, ballX: number): ClubGeometry {
  if (spec.club === "putter") {
    const length = 70;
    return {
      pivot: { x: ballX - 8, y: GROUND - 2 - length },
      length,
      amplitude: 26,
      contactX: ballX,
    };
  }
  const length = 60;
  const lowest =
    spec.contact === "miss" ? GROUND - 14 : spec.contact === "fat" ? GROUND + 6 : GROUND - 1;
  const pivotX = spec.contact === "fat" ? ballX - 24 : ballX - 9;
  return {
    pivot: { x: pivotX, y: lowest - length },
    length,
    amplitude: 95,
    contactX: pivotX + 2,
  };
}

/** Ball centre in scene px for shot progress `s`. */
function ballPoint(spec: Spec, shot: ShotShape, s: number): Point {
  const p = ballOnShot(spec.start, shot, s);
  const lift = spec.lie === "tee" ? TEE_LIFT * (1 - Math.min(1, s * 6)) : 0;
  return { x: X(p.x), y: Y(p.h) - BALL_R - lift };
}

const CLODS = [
  { vx: 26, vy: -46, r: 1.8 },
  { vx: 40, vy: -34, r: 1.4 },
  { vx: 14, vy: -52, r: 1.6 },
  { vx: 52, vy: -24, r: 1.2 },
  { vx: 6, vy: -38, r: 1.3 },
  { vx: 33, vy: -58, r: 1.1 },
];

export function BallFlightSideDiagram({ spec, playing, label }: DiagramRendererProps<Spec>) {
  const clipId = useId();
  const t = useLoop(playing, { duration: 3.4, pause: 1, still: 1 });

  const startX = X(spec.start);
  const club = clubGeometry(spec, startX);
  const moves = spec.contact !== "miss" && shotEnd(0, spec.shot) > 0;
  const mishit = spec.tone === "mishit";

  // Ball
  const s = moves ? segment(t, IMPACT, BALL_DONE) : 0;
  let ball = ballPoint(spec, spec.shot, s);
  if (spec.holed && spec.pin !== undefined) {
    const drop = segment(t, BALL_DONE, DROP_DONE);
    if (drop > 0) {
      ball = { x: lerp(ball.x, X(spec.pin), drop), y: ball.y + easeIn(drop) * (BALL_R + 1) };
    }
  }
  const trail = s > 0 ? polyline(sample((u) => ballPoint(spec, spec.shot, u), 0, s, 64)) : "";

  // Club
  const swing = interpolateKeyframes(clubSwing, t).a * club.amplitude;
  const clubOpacity = 1 - segment(t, 0.26, 0.34);
  const head = clubHead(club.pivot, club.length, swing);
  const showArc = spec.contact !== "clean";
  const arc = showArc
    ? polyline(
        sample(
          (a) => clubHead(club.pivot, club.length, a),
          -club.amplitude,
          club.amplitude * 1.05,
          40,
        ),
      )
    : "";

  // Turf thrown up by a fat strike
  const clodT = segment(t, IMPACT - 0.02, 0.5);
  const intended = spec.intended;

  return (
    <DiagramSvg label={label}>
      <defs>
        <clipPath id={clipId}>
          <rect x={0} y={0} width={320} height={GROUND + 0.5} />
        </clipPath>
      </defs>

      {/* Ground, green, cup */}
      <rect x={0} y={GROUND} width={320} height={40} fill={c.turf} />
      {spec.green && (
        <rect
          x={X(spec.green.from)}
          y={GROUND}
          width={X(spec.green.to) - X(spec.green.from)}
          height={7}
          rx={2}
          fill={c.green}
        />
      )}
      <line x1={0} y1={GROUND} x2={320} y2={GROUND} stroke={c.turfEdge} strokeWidth={1.6} />
      {spec.green && (
        <Label x={(X(spec.green.from) + X(spec.green.to)) / 2} y={GROUND + 20}>
          green
        </Label>
      )}

      {spec.obstacle?.type === "tree" && (
        <Tree x={X(spec.obstacle.at)} groundY={GROUND} canopyBottom={GROUND - 44} />
      )}
      {spec.pin !== undefined && <Flag x={X(spec.pin)} groundY={GROUND} />}
      {spec.lie === "tee" && <TeePeg x={startX} topY={GROUND - TEE_LIFT} scale={0.8} />}

      {/* Intended shot, for comparison */}
      {intended && (
        <g>
          <path
            d={polyline(sample((u) => ballPoint(spec, intended, u), 0, 1, 64))}
            stroke={c.faint}
            strokeWidth={1.3}
            strokeDasharray="3 4"
            opacity={0.8}
          />
          <Label x={X(spec.start + intended.carry * 0.58)} y={Y(intended.apex) - BALL_R - 6}>
            intended
          </Label>
        </g>
      )}

      {/* Path of the club head, when contact is the point */}
      {showArc && (
        <path d={arc} stroke={c.miss} strokeWidth={1.1} strokeDasharray="2 3" opacity={0.55} />
      )}

      {/* Divot and clods for a fat strike */}
      {spec.contact === "fat" && t >= IMPACT - 0.02 && (
        <g>
          <path
            d={`M${club.contactX - 2} ${GROUND} q 9 7 18 0`}
            fill={c.soil}
            stroke={c.soilEdge}
            strokeWidth={1}
          />
          {CLODS.map((clod, i) => {
            const u = clodT;
            const x = club.contactX + 8 + clod.vx * u;
            const y = Math.min(GROUND - clod.r, GROUND - 2 + clod.vy * u + 70 * u * u);
            return <circle key={i} cx={x} cy={y} r={clod.r} fill={c.soilEdge} />;
          })}
        </g>
      )}

      {/* Actual ball path */}
      {trail && (
        <path d={trail} stroke={mishit ? c.miss : c.trail} strokeWidth={1.8} opacity={0.9} />
      )}

      {/* Club */}
      {clubOpacity > 0 && (
        <g clipPath={`url(#${clipId})`} opacity={clubOpacity}>
          <line
            x1={lerp(club.pivot.x, head.x, 0.35)}
            y1={lerp(club.pivot.y, head.y, 0.35)}
            x2={head.x}
            y2={head.y}
            stroke={c.ink}
            strokeWidth={1.6}
          />
          <g transform={`rotate(${-swing} ${head.x} ${head.y})`}>
            {spec.club === "putter" ? (
              <rect x={head.x - 2} y={head.y - 4} width={9} height={4} rx={1.2} fill={c.ink} />
            ) : (
              <path
                d={`M${head.x - 1.5} ${head.y - 6} L${head.x + 8} ${head.y - 2.5} L${head.x + 8} ${head.y} L${head.x - 1.5} ${head.y} Z`}
                fill={c.ink}
              />
            )}
          </g>
        </g>
      )}

      <Ball x={ball.x} y={ball.y} r={BALL_R} />

      {spec.caption && (
        <Label x={LEFT} y={GROUND + 32} anchor="start" tone={mishit ? "miss" : "faint"}>
          {spec.caption}
        </Label>
      )}
    </DiagramSvg>
  );
}
