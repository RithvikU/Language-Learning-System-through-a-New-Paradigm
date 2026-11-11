import type { DiagramSpecOfKind } from "@mh/core";
import { useEffect, useRef } from "react";
import type { DiagramRendererProps } from "../types.ts";

type Spec = DiagramSpecOfKind<"video">;

/**
 * Plays a muted looping clip while `playing`; pauses otherwise. Clips with
 * audio get controls, since browsers only allow sound after a user action.
 */
export function VideoDiagram({ spec, playing, label }: DiagramRendererProps<Spec>) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (playing) {
      // Autoplay can be refused (e.g. power saving); the poster stays visible then.
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  }, [playing]);

  return (
    <video
      ref={ref}
      src={spec.src}
      poster={spec.poster}
      aria-label={label}
      muted
      controls={spec.audio}
      loop
      playsInline
      preload="metadata"
      className="size-full rounded-lg object-cover"
    />
  );
}
