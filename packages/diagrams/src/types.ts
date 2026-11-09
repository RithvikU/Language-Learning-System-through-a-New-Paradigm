import type { DiagramSpec } from "@mh/core";
import type { ComponentType } from "react";

/** Props every diagram renderer receives. */
export interface DiagramRendererProps<S extends DiagramSpec = DiagramSpec> {
  spec: S;
  /** Whether the animation runs. When false, show a meaningful still frame. */
  playing: boolean;
  /** Accessible description of what the diagram shows. */
  label: string;
}

export type DiagramRenderer<S extends DiagramSpec = DiagramSpec> = ComponentType<
  DiagramRendererProps<S>
>;
