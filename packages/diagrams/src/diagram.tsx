import type { DiagramSpec } from "@mh/core";
import { useReducedMotion } from "motion/react";
import { renderDiagram } from "./registry.ts";

export interface DiagramProps {
  spec: DiagramSpec | undefined;
  /** Defaults to true. Ignored (treated as false) when the user prefers reduced motion. */
  playing?: boolean;
  /** Accessible description, typically the lemma ("Diagram: swing"). */
  label: string;
  className?: string;
}

/** Fixed aspect ratio shared by every diagram kind, so layouts can reserve space. */
export const DIAGRAM_ASPECT_RATIO = 16 / 10;

/**
 * Renders the moving diagram for a spec, or a neutral placeholder when the
 * item has no diagram yet or its kind has no registered renderer.
 */
export function Diagram({ spec, playing = true, label, className }: DiagramProps) {
  const reducedMotion = useReducedMotion() ?? false;
  const content = spec ? renderDiagram({ spec, playing: playing && !reducedMotion, label }) : null;

  return (
    <div
      className={className}
      style={{ aspectRatio: DIAGRAM_ASPECT_RATIO, position: "relative", width: "100%" }}
    >
      {content ?? (
        <DiagramPlaceholder
          label={label}
          reason={spec ? `no renderer for "${spec.kind}"` : undefined}
        />
      )}
    </div>
  );
}

function DiagramPlaceholder({ label, reason }: { label: string; reason: string | undefined }) {
  return (
    <svg
      viewBox="0 0 320 200"
      role="img"
      aria-label={`${label} (diagram coming soon)`}
      className="size-full text-muted-foreground"
      style={{ display: "block", width: "100%", height: "100%" }}
    >
      <title>{reason ?? "Diagram coming soon"}</title>
      <rect
        x="4"
        y="4"
        width="312"
        height="192"
        rx="14"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.35"
        strokeDasharray="6 6"
      />
      <text x="160" y="104" textAnchor="middle" fontSize="13" fill="currentColor" fillOpacity="0.7">
        Diagram coming soon
      </text>
    </svg>
  );
}
