import type { DiagramSpecOfKind } from "@mh/core";
import { useEffect, useState } from "react";
import type { DiagramRendererProps } from "../types.ts";

type Spec = DiagramSpecOfKind<"frames">;

/** Plays an image sequence in a loop; shows the first frame while paused. */
export function FramesDiagram({ spec, playing, label }: DiagramRendererProps<Spec>) {
  const { frames, interval } = spec;
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!playing) return undefined;
    const timer = setInterval(() => setIndex((i) => (i + 1) % frames.length), interval * 1000);
    return () => clearInterval(timer);
  }, [playing, frames.length, interval]);

  const shown = playing ? index % frames.length : 0;

  return (
    <div className="relative size-full overflow-hidden rounded-lg">
      {/* All frames stay mounted so they are loaded before they are needed. */}
      {frames.map((src, i) => (
        <img
          key={src}
          src={src}
          alt={i === shown ? `${label} (frame ${i + 1} of ${frames.length})` : ""}
          aria-hidden={i !== shown}
          draggable={false}
          className="absolute inset-0 size-full object-cover"
          style={{ visibility: i === shown ? "visible" : "hidden" }}
        />
      ))}
    </div>
  );
}
