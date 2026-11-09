import type { DiagramSpecOfKind } from "@mh/core";
import { easeOut, easeOutCubic, interpolateKeyframes, lerp, segment } from "../math/interpolate.ts";
import { ArrowHead, Ball, DiagramSvg, Label, TeePeg } from "../svg/primitives.tsx";
import { c } from "../svg/theme.ts";
import type { DiagramRendererProps } from "../types.ts";
import { useLoop } from "../use-loop.ts";

type Spec = DiagramSpecOfKind<"closeup">;

export function CloseupDiagram(props: DiagramRendererProps<Spec>) {
  switch (props.spec.subject) {
    case "grip":
      return <GripDiagram {...props} />;
    case "waggle":
      return <WaggleDiagram {...props} />;
    case "tee-up":
      return <TeeUpDiagram {...props} />;
  }
}

/* ------------------------------------------------------------------ */

const SHAFT_Y = 104;

function Hand({
  x,
  y,
  closed,
  opacity,
  thumbSide,
}: {
  x: number;
  y: number;
  closed: number;
  opacity: number;
  thumbSide: "top" | "bottom";
}) {
  const w = 40;
  const h = 34;
  const thumbY = thumbSide === "top" ? y - h / 2 + 2 : y + h / 2 - 2;
  return (
    <g opacity={opacity}>
      <rect
        x={x - w / 2}
        y={y - h / 2}
        width={w}
        height={h}
        rx={12}
        fill={c.skin}
        stroke={c.ink}
        strokeWidth={1.8}
      />
      {/* fingers wrap around the handle */}
      <g opacity={closed}>
        {[-11, -3.5, 4, 11.5].map((dx) => (
          <line
            key={dx}
            x1={x + dx}
            y1={y - 4}
            x2={x + dx}
            y2={y + h / 2 - 3}
            stroke={c.ink}
            strokeWidth={1.1}
            opacity={0.7}
          />
        ))}
      </g>
      <ellipse
        cx={x + 10}
        cy={thumbY}
        rx={12}
        ry={5}
        fill={c.skin}
        stroke={c.ink}
        strokeWidth={1.5}
      />
    </g>
  );
}

function GripDiagram({ playing, label }: DiagramRendererProps<Spec>) {
  const t = useLoop(playing, { duration: 3.2, pause: 1.2, still: 1 });
  const leadIn = easeOutCubic(segment(t, 0.08, 0.36));
  const trailIn = easeOutCubic(segment(t, 0.4, 0.66));
  const leadX = 70;
  const trailX = 104;
  const overlap = segment(t, 0.7, 0.8);

  return (
    <DiagramSvg label={label}>
      {/* handle and shaft */}
      <line x1={22} y1={SHAFT_Y} x2={330} y2={SHAFT_Y} stroke={c.faint} strokeWidth={3} />
      <rect x={18} y={SHAFT_Y - 6} width={136} height={12} rx={5} fill={c.ink} opacity={0.85} />
      <Label x={300} y={SHAFT_Y - 10} anchor="end">
        shaft →
      </Label>

      <Hand
        x={leadX}
        y={lerp(SHAFT_Y - 52, SHAFT_Y, leadIn)}
        closed={segment(t, 0.3, 0.38)}
        opacity={0.35 + 0.65 * leadIn}
        thumbSide="top"
      />
      <Hand
        x={trailX}
        y={lerp(SHAFT_Y + 52, SHAFT_Y, trailIn)}
        closed={segment(t, 0.6, 0.68)}
        opacity={0.35 + 0.65 * trailIn}
        thumbSide="bottom"
      />
      {/* trail pinky resting over the lead index finger */}
      <ellipse
        cx={trailX - 22}
        cy={SHAFT_Y + 2}
        rx={6}
        ry={3.6}
        fill={c.skin}
        stroke={c.ink}
        strokeWidth={1.4}
        opacity={trailIn}
      />

      <g opacity={segment(t, 0.3, 0.4)}>
        <Label x={leadX} y={SHAFT_Y - 30} tone="ink" weight={500}>
          lead hand
        </Label>
      </g>
      <g opacity={segment(t, 0.62, 0.72)}>
        <Label x={trailX} y={SHAFT_Y + 40} tone="ink" weight={500}>
          trail hand
        </Label>
      </g>
      <g opacity={overlap}>
        <circle cx={trailX - 21} cy={SHAFT_Y + 2} r={11} stroke={c.flag} strokeWidth={1.4} />
        <line x1={trailX - 13} y1={SHAFT_Y - 6} x2={160} y2={56} stroke={c.flag} strokeWidth={1} />
        <Label x={164} y={52} anchor="start" tone="ink">
          fingers overlap / interlock
        </Label>
      </g>
      <Label x={16} y={188} anchor="start">
        close-up of the hands on the handle
      </Label>
    </DiagramSvg>
  );
}

/* ------------------------------------------------------------------ */

const WAGGLE_PIVOT = { x: 96, y: -110 };
const WAGGLE_GROUND = 160;

function ClubCloseup({ angle, opacity = 1 }: { angle: number; opacity?: number }) {
  return (
    <g transform={`rotate(${angle} ${WAGGLE_PIVOT.x} ${WAGGLE_PIVOT.y})`} opacity={opacity}>
      <line x1={140} y1={-10} x2={182} y2={148} stroke={c.ink} strokeWidth={2.2} />
      <path
        d={`M176 144 L200 149 Q206 151 205 156 L204 ${WAGGLE_GROUND - 0.5} L178 ${WAGGLE_GROUND - 0.5} Q174 152 176 144 Z`}
        fill={c.ink}
      />
    </g>
  );
}

function WaggleDiagram({ playing, label }: DiagramRendererProps<Spec>) {
  const t = useLoop(playing, { duration: 2.8, pause: 0.9, still: 1 });
  const angle = interpolateKeyframes(
    [
      { at: 0, pose: { a: 0 } },
      { at: 0.1, pose: { a: 0 } },
      { at: 0.24, pose: { a: 7 } },
      { at: 0.38, pose: { a: -1.2 } },
      { at: 0.52, pose: { a: 6 } },
      { at: 0.66, pose: { a: -1 } },
      { at: 0.76, pose: { a: 0 } },
    ],
    t,
  ).a;
  const settled = segment(t, 0.76, 0.84);

  return (
    <DiagramSvg label={label}>
      <rect x={0} y={WAGGLE_GROUND} width={320} height={40} fill={c.turf} />
      <line
        x1={0}
        y1={WAGGLE_GROUND}
        x2={320}
        y2={WAGGLE_GROUND}
        stroke={c.turfEdge}
        strokeWidth={1.6}
      />
      <g opacity={settled * 0.25}>
        <ClubCloseup angle={7} />
      </g>
      <ClubCloseup angle={angle} />
      <Ball x={226} y={WAGGLE_GROUND - 9} r={9} />

      <g opacity={0.35 + 0.65 * settled}>
        <path d="M150 132 Q 172 140 194 132" stroke={c.faint} strokeWidth={1.2} />
        <ArrowHead x={148} y={131} dx={-1} dy={-0.4} color={c.faint} size={5} />
        <ArrowHead x={196} y={131} dx={1} dy={-0.4} color={c.faint} size={5} />
        <Label x={144} y={150} anchor="end">
          small back-and-forth
        </Label>
      </g>
      <Label x={16} y={188} anchor="start">
        before the swing: loosens up, sets rhythm
      </Label>
    </DiagramSvg>
  );
}

/* ------------------------------------------------------------------ */

const TEE_GROUND = 128;
const TEE_SCALE = 3.4;
const TEE_TOP_REST = TEE_GROUND - 16;

function TeeUpDiagram({ playing, label }: DiagramRendererProps<Spec>) {
  const t = useLoop(playing, { duration: 3, pause: 1.1, still: 1 });
  const push = easeOut(segment(t, 0.06, 0.4));
  const teeTop = lerp(24, TEE_TOP_REST, push);
  const drop = segment(t, 0.5, 0.74);
  const ballR = 13;
  const restY = TEE_TOP_REST - ballR + 3;
  const ballY = lerp(-20, restY, easeOutCubic(drop));
  const x = 160;
  const pushing = push > 0 && push < 1;

  return (
    <DiagramSvg label={label}>
      {/* soil cross-section */}
      <rect x={0} y={TEE_GROUND} width={320} height={72} fill={c.soil} />
      <TeePeg x={x} topY={teeTop} scale={TEE_SCALE} />
      {/* soil in front of the buried part of the peg */}
      <rect x={0} y={TEE_GROUND} width={320} height={72} fill={c.soil} opacity={0.62} />
      <rect x={0} y={TEE_GROUND - 4} width={320} height={6} fill={c.turf} />
      <line
        x1={0}
        y1={TEE_GROUND - 4}
        x2={320}
        y2={TEE_GROUND - 4}
        stroke={c.turfEdge}
        strokeWidth={1.6}
      />

      {pushing && (
        <g>
          <line x1={x} y1={teeTop - 30} x2={x} y2={teeTop - 8} stroke={c.faint} strokeWidth={1.4} />
          <ArrowHead x={x} y={teeTop - 4} dx={0} dy={1} color={c.faint} size={6} />
        </g>
      )}
      {drop > 0 && <Ball x={x} y={ballY} r={ballR} />}

      <g opacity={segment(t, 0.36, 0.46)}>
        <line
          x1={x + 14}
          y1={TEE_GROUND + 14}
          x2={196}
          y2={TEE_GROUND + 30}
          stroke={c.faint}
          strokeWidth={1}
        />
        <Label x={200} y={TEE_GROUND + 33} anchor="start">
          tee pushed into ground
        </Label>
      </g>
      <g opacity={segment(t, 0.74, 0.84)}>
        <line
          x1={x + ballR + 2}
          y1={restY - 4}
          x2={196}
          y2={restY - 20}
          stroke={c.faint}
          strokeWidth={1}
        />
        <Label x={200} y={restY - 17} anchor="start">
          ball on top
        </Label>
      </g>
      <Label x={16} y={20} anchor="start">
        first shot of each hole only
      </Label>
    </DiagramSvg>
  );
}
