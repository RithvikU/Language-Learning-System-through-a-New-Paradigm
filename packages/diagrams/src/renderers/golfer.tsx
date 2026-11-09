import type { DiagramSpecOfKind } from "@mh/core";
import {
  easeIn,
  easeOut,
  interpolateKeyframes,
  lerp,
  polyline,
  sample,
  segment,
  type Keyframe,
  type Point,
} from "../math/interpolate.ts";
import {
  GROUND_Y,
  bar,
  faceOnSkeleton,
  rotate,
  type FaceOnPose,
  type FaceOnSkeleton,
} from "../math/golfer.ts";
import { ArrowHead, Ball, DiagramSvg, Label } from "../svg/primitives.tsx";
import { c } from "../svg/theme.ts";
import type { DiagramRendererProps } from "../types.ts";
import { useLoop } from "../use-loop.ts";

type Spec = DiagramSpecOfKind<"golfer">;

export function GolferDiagram(props: DiagramRendererProps<Spec>) {
  switch (props.spec.motion) {
    case "swing":
      return <SwingDiagram {...props} />;
    case "address":
      return <AddressDiagram {...props} />;
    case "pivot":
      return <PivotDiagram {...props} />;
    case "align":
      return <AlignDiagram {...props} />;
  }
}

/* ------------------------------------------------------------------ */
/* Face-on figure                                                       */
/* ------------------------------------------------------------------ */

const ADDRESS_POSE: FaceOnPose = {
  arm: 0,
  hinge: 0,
  turn: 0,
  hip: 0,
  bend: 1,
  stance: 1,
  heel: 0,
};

function Figure({ k }: { k: FaceOnSkeleton }) {
  const limb = { stroke: c.ink, strokeWidth: 2.4 };
  return (
    <g>
      {/* ground under feet */}
      <line x1={k.footTrail.x - 8} y1={GROUND_Y} x2={k.footTrail.x + 1} y2={GROUND_Y} {...limb} />
      <line x1={k.footLead.x - 1} y1={GROUND_Y} x2={k.footLead.x + 8} y2={GROUND_Y} {...limb} />
      <polyline
        points={`${k.hips.x},${k.hips.y} ${k.kneeTrail.x},${k.kneeTrail.y} ${k.footTrail.x},${k.footTrail.y}`}
        {...limb}
      />
      <polyline
        points={`${k.hips.x},${k.hips.y} ${k.kneeLead.x},${k.kneeLead.y} ${k.footLead.x},${k.footLead.y}`}
        {...limb}
      />
      <line x1={k.hips.x - 7} y1={k.hips.y} x2={k.hips.x + 7} y2={k.hips.y} {...limb} />
      <line
        x1={k.hips.x}
        y1={k.hips.y}
        x2={k.neck.x}
        y2={k.neck.y}
        stroke={c.ink}
        strokeWidth={2.8}
      />
      <line x1={k.shoulderL.x} y1={k.shoulderL.y} x2={k.shoulderR.x} y2={k.shoulderR.y} {...limb} />
      <line
        x1={k.shoulderL.x}
        y1={k.shoulderL.y}
        x2={k.hands.x}
        y2={k.hands.y}
        stroke={c.ink}
        strokeWidth={2}
      />
      <line
        x1={k.shoulderR.x}
        y1={k.shoulderR.y}
        x2={k.hands.x}
        y2={k.hands.y}
        stroke={c.ink}
        strokeWidth={2}
      />
      <circle cx={k.head.x} cy={k.head.y} r={9} fill={c.skin} stroke={c.ink} strokeWidth={2} />
      <Club hands={k.hands} head={k.clubHead} />
      <circle cx={k.hands.x} cy={k.hands.y} r={2.6} fill={c.ink} />
    </g>
  );
}

function Club({ hands, head }: { hands: Point; head: Point }) {
  const dx = head.x - hands.x;
  const dy = head.y - hands.y;
  const len = Math.hypot(dx, dy) || 1;
  // Blade points toward the target side of the shaft.
  const nx = dy / len;
  const ny = -dx / len;
  const tip = { x: head.x + nx * -7, y: head.y + ny * -7 };
  return (
    <g>
      <line x1={hands.x} y1={hands.y} x2={head.x} y2={head.y} stroke={c.ink} strokeWidth={1.5} />
      <line x1={head.x} y1={head.y} x2={tip.x} y2={tip.y} stroke={c.ink} strokeWidth={3.6} />
    </g>
  );
}

function Ground() {
  return (
    <g>
      <rect x={0} y={GROUND_Y} width={320} height={22} fill={c.turf} />
      <line x1={0} y1={GROUND_Y} x2={320} y2={GROUND_Y} stroke={c.turfEdge} strokeWidth={1.6} />
    </g>
  );
}

const SWING: Keyframe<FaceOnPose>[] = [
  { at: 0, pose: ADDRESS_POSE },
  { at: 0.06, pose: ADDRESS_POSE },
  { at: 0.34, pose: { ...ADDRESS_POSE, arm: 118, hinge: 84, turn: 1, hip: -3 } },
  { at: 0.4, pose: { ...ADDRESS_POSE, arm: 113, hinge: 86, turn: 0.95, hip: 2 } },
  { at: 0.48, pose: { ...ADDRESS_POSE, arm: -4, hinge: -2, turn: 0.3, hip: 7 }, ease: easeIn },
  {
    at: 0.6,
    pose: { ...ADDRESS_POSE, arm: -118, hinge: -55, turn: 0.9, hip: 11, heel: 0.8, bend: 0.7 },
    ease: easeOut,
  },
  {
    at: 0.72,
    pose: { ...ADDRESS_POSE, arm: -168, hinge: -88, turn: 1, hip: 13, heel: 1, bend: 0.4 },
  },
];
const IMPACT = 0.48;

function SwingDiagram({ playing, label }: DiagramRendererProps<Spec>) {
  const t = useLoop(playing, { duration: 3.2, pause: 1, still: 0.6 });
  const k = faceOnSkeleton(interpolateKeyframes(SWING, t));
  const impactHead = faceOnSkeleton(interpolateKeyframes(SWING, IMPACT)).clubHead;
  const ball0 = { x: impactHead.x + 4, y: GROUND_Y - 4.2 };

  const flight = (u: number): Point => ({
    x: ball0.x + 200 * u,
    y: ball0.y - 150 * u + 70 * u * u,
  });
  const u = segment(t, IMPACT, 0.66);
  const ball = flight(u);
  const headAt = (time: number) => faceOnSkeleton(interpolateKeyframes(SWING, time)).clubHead;
  const arcEnd = Math.min(t, 0.72);
  // Only the downswing and follow-through: the backswing retraces the same arc.
  const arcStart = 0.34;

  return (
    <DiagramSvg label={label}>
      <Ground />
      {/* club-head path so far */}
      {arcEnd > arcStart + 0.01 && (
        <path
          d={polyline(sample(headAt, arcStart, arcEnd, 60))}
          stroke={c.trail}
          strokeWidth={1.3}
          strokeDasharray="2 3"
          opacity={0.75}
        />
      )}
      {u > 0 && <path d={polyline(sample(flight, 0, u, 30))} stroke={c.trail} strokeWidth={1.8} />}
      <Figure k={k} />
      {ball.x < 330 && <Ball x={ball.x} y={ball.y} />}
      <Label x={20} y={22} anchor="start">
        backswing
      </Label>
      <ArrowHead x={14} y={30} dx={-1} dy={0} color={c.faint} size={5} />
      <Label x={300} y={22} anchor="end">
        follow-through
      </Label>
      <ArrowHead x={306} y={30} dx={1} dy={0} color={c.faint} size={5} />
      <Label x={300} y={194} anchor="end">
        target →
      </Label>
    </DiagramSvg>
  );
}

const ADDRESS: Keyframe<FaceOnPose>[] = [
  { at: 0, pose: { arm: 6, hinge: -38, turn: 0, hip: 0, bend: 0, stance: 0, heel: 0 } },
  { at: 0.12, pose: { arm: 6, hinge: -38, turn: 0, hip: 0, bend: 0, stance: 0, heel: 0 } },
  { at: 0.38, pose: { arm: 4, hinge: -30, turn: 0, hip: 0, bend: 0.25, stance: 1, heel: 0 } },
  { at: 0.66, pose: ADDRESS_POSE },
];

function AddressDiagram({ playing, label }: DiagramRendererProps<Spec>) {
  const t = useLoop(playing, { duration: 3, pause: 1.1, still: 1 });
  const k = faceOnSkeleton(interpolateKeyframes(ADDRESS, t));
  const rest = faceOnSkeleton(ADDRESS_POSE).clubHead;
  const ball = { x: rest.x + 11, y: GROUND_Y - 4.2 };
  const note = segment(t, 0.68, 0.78);

  return (
    <DiagramSvg label={label}>
      <Ground />
      <Figure k={k} />
      <Ball x={ball.x} y={ball.y} />
      <g opacity={note}>
        <path
          d={`M${rest.x - 52} ${GROUND_Y - 30} Q ${rest.x - 22} ${GROUND_Y - 30} ${rest.x - 6} ${GROUND_Y - 6}`}
          stroke={c.faint}
          strokeWidth={1}
        />
        <ArrowHead x={rest.x - 5} y={GROUND_Y - 5} dx={0.6} dy={1} color={c.faint} size={4.5} />
        <Label x={rest.x - 56} y={GROUND_Y - 34} anchor="end">
          clubhead rests
        </Label>
        <Label x={rest.x - 56} y={GROUND_Y - 23} anchor="end">
          behind the ball
        </Label>
        <Label x={232} y={110} anchor="start">
          knees flexed,
        </Label>
        <Label x={232} y={121} anchor="start">
          body set up
        </Label>
      </g>
    </DiagramSvg>
  );
}

/* ------------------------------------------------------------------ */
/* Top-down views (from behind the ball, target up)                     */
/* ------------------------------------------------------------------ */

interface PivotPose extends Record<string, number> {
  shoulders: number;
  hips: number;
  /** Share of weight on the lead (target-side) foot. */
  weight: number;
}

const PIVOT: Keyframe<PivotPose>[] = [
  { at: 0, pose: { shoulders: 0, hips: 0, weight: 0.5 } },
  { at: 0.08, pose: { shoulders: 0, hips: 0, weight: 0.5 } },
  { at: 0.38, pose: { shoulders: 88, hips: 42, weight: 0.2 } },
  { at: 0.46, pose: { shoulders: 84, hips: 38, weight: 0.3 } },
  { at: 0.74, pose: { shoulders: -96, hips: -58, weight: 0.92 } },
];

function TargetMarker({ x }: { x: number }) {
  return (
    <g>
      <line
        x1={x}
        y1={196}
        x2={x}
        y2={26}
        stroke={c.faint}
        strokeWidth={1.1}
        strokeDasharray="3 4"
      />
      <ArrowHead x={x} y={14} dx={0} dy={-1} color={c.faint} size={6} />
      <Label x={x + 8} y={20} anchor="start">
        target
      </Label>
    </g>
  );
}

function PivotDiagram({ playing, label }: DiagramRendererProps<Spec>) {
  const t = useLoop(playing, { duration: 3.4, pause: 1, still: 0.38 });
  const pose = interpolateKeyframes(PIVOT, t);
  const g = { x: 150, y: 104 };
  const lead = { x: g.x + 6, y: g.y - 30 };
  const trail = { x: g.x + 6, y: g.y + 30 };
  const [s1, s2] = bar(g, 92, pose.shoulders);
  const [h1, h2] = bar(g, 58, pose.hips);
  const [gs1, gs2] = bar(g, 92, 0);
  const weightDot = {
    x: lerp(trail.x, lead.x, pose.weight),
    y: lerp(trail.y, lead.y, pose.weight),
  };

  return (
    <DiagramSvg label={label}>
      <TargetMarker x={214} />
      <Ball x={214} y={104} r={4.4} />
      {/* feet, shaded by how much weight they carry */}
      <ellipse
        cx={lead.x}
        cy={lead.y}
        rx={12}
        ry={6.5}
        fill={c.trail}
        opacity={0.15 + 0.7 * pose.weight}
      />
      <ellipse
        cx={trail.x}
        cy={trail.y}
        rx={12}
        ry={6.5}
        fill={c.trail}
        opacity={0.15 + 0.7 * (1 - pose.weight)}
      />
      <ellipse cx={lead.x} cy={lead.y} rx={12} ry={6.5} stroke={c.turfEdge} strokeWidth={1} />
      <ellipse cx={trail.x} cy={trail.y} rx={12} ry={6.5} stroke={c.turfEdge} strokeWidth={1} />
      {/* address reference */}
      <line
        x1={gs1.x}
        y1={gs1.y}
        x2={gs2.x}
        y2={gs2.y}
        stroke={c.faint}
        strokeWidth={1}
        strokeDasharray="2 3"
        opacity={0.6}
      />
      <line x1={h1.x} y1={h1.y} x2={h2.x} y2={h2.y} stroke={c.trail} strokeWidth={5} />
      <line x1={s1.x} y1={s1.y} x2={s2.x} y2={s2.y} stroke={c.ink} strokeWidth={5} />
      <circle cx={g.x} cy={g.y} r={11} fill={c.skin} stroke={c.ink} strokeWidth={1.8} />
      <circle cx={weightDot.x} cy={weightDot.y} r={3} fill={c.flag} />

      <Label x={20} y={60} anchor="start" tone="ink" weight={500}>
        shoulders
      </Label>
      <line x1={20} y1={66} x2={52} y2={66} stroke={c.ink} strokeWidth={4} />
      <Label x={20} y={84} anchor="start" tone="trail" weight={500}>
        hips
      </Label>
      <line x1={20} y1={90} x2={52} y2={90} stroke={c.trail} strokeWidth={4} />
      <circle cx={24} cy={110} r={3} fill={c.flag} />
      <Label x={32} y={113} anchor="start">
        weight
      </Label>
      <Label x={16} y={188} anchor="start">
        seen from above
      </Label>
    </DiagramSvg>
  );
}

function AlignDiagram({ playing, label }: DiagramRendererProps<Spec>) {
  const t = useLoop(playing, { duration: 3, pause: 1.2, still: 1 });
  const aim = interpolateKeyframes(
    [
      { at: 0, pose: { a: 32 } },
      { at: 0.16, pose: { a: 32 } },
      { at: 0.62, pose: { a: 0 } },
    ],
    t,
  ).a;
  const aligned = segment(t, 0.64, 0.74);

  const ballX = 220;
  const ballY = 168;
  const g = { x: 160, y: 160 };
  const r = (p: Point) => rotate(p, g, aim);
  const lead = r({ x: g.x + 12, y: g.y - 20 });
  const trail = r({ x: g.x + 12, y: g.y + 20 });
  const lineA = r({ x: g.x + 20, y: g.y + 34 });
  const lineB = r({ x: g.x + 20, y: g.y - 146 });
  const [s1, s2] = bar(g, 50, aim);
  const face = { x: ballX, y: ballY + 9 };
  const [f1, f2] = bar(face, 15, aim + 90);
  const lineColor = aligned > 0.5 ? c.trail : c.miss;

  return (
    <DiagramSvg label={label}>
      <rect x={196} y={-10} width={50} height={230} fill={c.turf} opacity={0.6} />
      <line
        x1={ballX}
        y1={ballY}
        x2={ballX}
        y2={28}
        stroke={c.faint}
        strokeWidth={1.2}
        strokeDasharray="3 4"
      />
      <path
        d={`M${ballX} 30 v-16 l11 3.5 l-11 3.5`}
        fill={c.flag}
        stroke={c.ink}
        strokeWidth={1.2}
      />
      <Label x={ballX + 8} y={60} anchor="start">
        target line
      </Label>

      {/* body lines */}
      <line
        x1={lineA.x}
        y1={lineA.y}
        x2={lineB.x}
        y2={lineB.y}
        stroke={lineColor}
        strokeWidth={1.4}
        strokeDasharray="4 3"
      />
      <Label x={lineA.x - 8} y={lineA.y - 2} anchor="end" tone={aligned > 0.5 ? "trail" : "miss"}>
        feet line
      </Label>
      <ellipse
        cx={lead.x}
        cy={lead.y}
        rx={5}
        ry={9}
        transform={`rotate(${aim} ${lead.x} ${lead.y})`}
        fill={c.faint}
        opacity={0.7}
      />
      <ellipse
        cx={trail.x}
        cy={trail.y}
        rx={5}
        ry={9}
        transform={`rotate(${aim} ${trail.x} ${trail.y})`}
        fill={c.faint}
        opacity={0.7}
      />
      <line x1={s1.x} y1={s1.y} x2={s2.x} y2={s2.y} stroke={c.ink} strokeWidth={5} />
      <circle cx={g.x} cy={g.y} r={8} fill={c.skin} stroke={c.ink} strokeWidth={1.8} />

      {/* clubface behind the ball */}
      <line x1={f1.x} y1={f1.y} x2={f2.x} y2={f2.y} stroke={c.ink} strokeWidth={3} />
      <Ball x={ballX} y={ballY} r={4.4} />
      <Label x={ballX + 10} y={ballY + 18} anchor="start">
        clubface
      </Label>

      <g opacity={aligned}>
        <Label x={190} y={104} anchor="middle" tone="trail" weight={600}>
          parallel ✓
        </Label>
      </g>
      <Label x={16} y={20} anchor="start">
        seen from behind the ball
      </Label>
    </DiagramSvg>
  );
}
