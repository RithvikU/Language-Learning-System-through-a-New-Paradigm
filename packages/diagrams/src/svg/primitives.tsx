import type { ReactNode } from "react";
import { DIAGRAM_CLASS, DIAGRAM_CSS, c } from "./theme.ts";

export const VIEW_W = 320;
export const VIEW_H = 200;

/** Root SVG every renderer draws into: 320×200 user units, scales to its box. */
export function DiagramSvg({ label, children }: { label: string; children: ReactNode }) {
  return (
    <svg
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      role="img"
      aria-label={label}
      className={`${DIAGRAM_CLASS} size-full`}
      style={{ display: "block", width: "100%", height: "100%" }}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <title>{label}</title>
      <style>{DIAGRAM_CSS}</style>
      {children}
    </svg>
  );
}

export function Ball({
  x,
  y,
  r = 4.2,
  opacity = 1,
}: {
  x: number;
  y: number;
  r?: number;
  opacity?: number;
}) {
  return (
    <circle
      cx={x}
      cy={y}
      r={r}
      fill={c.ball}
      stroke={c.ballEdge}
      strokeWidth={Math.max(1, r * 0.28)}
      opacity={opacity}
    />
  );
}

/** Flagstick planted in a cup at (x, groundY). */
export function Flag({ x, groundY, height = 46 }: { x: number; groundY: number; height?: number }) {
  return (
    <g>
      <path d={`M${x - 4} ${groundY} h8 v4 h-8 z`} fill={c.ink} opacity={0.75} />
      <line x1={x} y1={groundY + 3} x2={x} y2={groundY - height} stroke={c.ink} strokeWidth={1.4} />
      <path
        d={`M${x} ${groundY - height} l15 4.5 l-15 4.5 z`}
        fill={c.flag}
        stroke={c.flag}
        strokeWidth={1}
      />
    </g>
  );
}

/** A schematic tree: trunk plus a canopy whose underside sits at `canopyBottom`. */
export function Tree({
  x,
  groundY,
  canopyBottom,
}: {
  x: number;
  groundY: number;
  canopyBottom: number;
}) {
  const r = 30;
  const cy = canopyBottom - r * 0.72;
  return (
    <g>
      <line x1={x} y1={groundY} x2={x} y2={cy} stroke={c.soilEdge} strokeWidth={5} />
      <line
        x1={x}
        y1={canopyBottom + 2}
        x2={x + 22}
        y2={canopyBottom - 8}
        stroke={c.soilEdge}
        strokeWidth={2.2}
      />
      <ellipse
        cx={x}
        cy={cy}
        rx={r * 1.25}
        ry={r}
        fill={c.canopy}
        stroke={c.turfEdge}
        strokeWidth={1.4}
      />
      <ellipse
        cx={x + 24}
        cy={cy + 8}
        rx={16}
        ry={13}
        fill={c.canopy}
        stroke={c.turfEdge}
        strokeWidth={1.4}
      />
    </g>
  );
}

/** Small tee peg whose top (where the ball sits) is at (x, topY). */
export function TeePeg({ x, topY, scale = 1 }: { x: number; topY: number; scale?: number }) {
  const s = scale;
  return (
    <path
      d={`M${x - 3.2 * s} ${topY} Q${x} ${topY + 2.6 * s} ${x + 3.2 * s} ${topY} L${x + 1.1 * s} ${topY + 4 * s} L${x + 0.8 * s} ${topY + 13 * s} L${x} ${topY + 15.5 * s} L${x - 0.8 * s} ${topY + 13 * s} L${x - 1.1 * s} ${topY + 4 * s} Z`}
      fill={c.soil}
      stroke={c.soilEdge}
      strokeWidth={1}
    />
  );
}

export function Label({
  x,
  y,
  children,
  anchor = "middle",
  tone = "faint",
  weight,
  opacity = 1,
}: {
  x: number;
  y: number;
  children: ReactNode;
  anchor?: "start" | "middle" | "end";
  tone?: "faint" | "ink" | "miss" | "trail";
  weight?: number;
  opacity?: number;
}) {
  return (
    <text
      x={x}
      y={y}
      textAnchor={anchor}
      style={{ fill: c[tone], fontWeight: weight }}
      opacity={opacity}
    >
      {children}
    </text>
  );
}

/** A simple arrow head pointing along (dx, dy) with its tip at (x, y). */
export function ArrowHead({
  x,
  y,
  dx,
  dy,
  size = 5,
  color,
  opacity = 1,
}: {
  x: number;
  y: number;
  dx: number;
  dy: number;
  size?: number;
  color: string;
  opacity?: number;
}) {
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const bx = x - ux * size;
  const by = y - uy * size;
  const px = -uy * size * 0.55;
  const py = ux * size * 0.55;
  return (
    <path
      d={`M${x} ${y} L${bx + px} ${by + py} L${bx - px} ${by - py} Z`}
      fill={color}
      opacity={opacity}
    />
  );
}
