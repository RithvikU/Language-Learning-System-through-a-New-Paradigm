import type { DiagramSpecOfKind } from "@mh/core";
import { curvedPathPoint } from "../math/curve.ts";
import { polyline, sample, segment, type Point } from "../math/interpolate.ts";
import { Ball, DiagramSvg, Label } from "../svg/primitives.tsx";
import { c } from "../svg/theme.ts";
import type { DiagramRendererProps } from "../types.ts";
import { useLoop } from "../use-loop.ts";

type Spec = DiagramSpecOfKind<"ball-flight-top">;

const START: Point = { x: 160, y: 180 };
const TARGET: Point = { x: 160, y: 30 };
const FULL = START.y - TARGET.y;

export function BallFlightTopDiagram({ spec, playing, label }: DiagramRendererProps<Spec>) {
  const t = useLoop(playing, { duration: 2.8, pause: 1, still: 1 });
  const length = spec.distance * FULL;
  const at = (s: number): Point => {
    const p = curvedPathPoint(spec.launch, spec.curve, length, s);
    return { x: START.x + p.x, y: START.y + p.y };
  };

  const u = segment(t, 0.08, 0.82);
  const s = 1 - (1 - u) ** 1.5;
  const ball = at(s);
  const mishit = spec.tone === "mishit";

  return (
    <DiagramSvg label={label}>
      {/* Fairway and green, seen from above */}
      <rect x={96} y={-10} width={128} height={230} rx={40} fill={c.turf} />
      <ellipse cx={TARGET.x} cy={TARGET.y + 2} rx={40} ry={18} fill={c.green} />
      <path
        d={`M${TARGET.x} ${TARGET.y + 2} v-16 l11 3.5 l-11 3.5`}
        fill={c.flag}
        stroke={c.ink}
        strokeWidth={1.2}
      />
      <circle cx={TARGET.x} cy={TARGET.y + 2} r={2.2} fill={c.ink} />

      {/* Target line */}
      <line
        x1={START.x}
        y1={START.y}
        x2={TARGET.x}
        y2={TARGET.y + 6}
        stroke={c.faint}
        strokeWidth={1.2}
        strokeDasharray="3 4"
        opacity={mishit && spec.intended ? 0.9 : 0.7}
      />
      <Label x={START.x - 6} y={START.y - 46} anchor="end">
        {spec.intended ? "intended" : "target line"}
      </Label>

      {/* Golfer's feet, left of the ball for a right-hander seen from behind */}
      <ellipse cx={136} cy={172} rx={3.2} ry={6} fill={c.faint} opacity={0.5} />
      <ellipse cx={136} cy={190} rx={3.2} ry={6} fill={c.faint} opacity={0.5} />

      {u > 0 && (
        <path
          d={polyline(sample(at, 0, s, 60))}
          stroke={mishit ? c.miss : c.trail}
          strokeWidth={1.9}
          opacity={0.9}
        />
      )}
      <Ball x={ball.x} y={ball.y} r={4.4} />

      <Label x={16} y={22} anchor="start" tone="faint">
        view from behind the ball
      </Label>
      {spec.caption && (
        <Label x={16} y={188} anchor="start" tone={mishit ? "miss" : "ink"} weight={500}>
          {spec.caption}
        </Label>
      )}
    </DiagramSvg>
  );
}
