import type { DiagramKind, DiagramSpec, DiagramSpecOfKind } from "@mh/core";
import { createElement, type ReactElement } from "react";
import type { DiagramRenderer, DiagramRendererProps } from "./types.ts";

/**
 * kind → renderer. Content refers to diagrams only by `kind`, so adding a new
 * kind of diagram means adding its schema in `@mh/core`, writing a renderer,
 * and registering it (see `renderers/index.ts`).
 */
const renderers = new Map<string, DiagramRenderer<never>>();
/** Kinds that play even when the user prefers reduced motion. */
const playsWithReducedMotion = new Set<string>();

export interface RegisterDiagramOptions {
  /**
   * Keep playing when the user prefers reduced motion. For real clips the
   * learner chose to watch, where the motion is the content, not decoration.
   */
  playsWithReducedMotion?: boolean;
}

export function registerDiagram<K extends DiagramKind>(
  kind: K,
  renderer: DiagramRenderer<DiagramSpecOfKind<K>>,
  options: RegisterDiagramOptions = {},
): void {
  renderers.set(kind, renderer as DiagramRenderer<never>);
  if (options.playsWithReducedMotion) playsWithReducedMotion.add(kind);
  else playsWithReducedMotion.delete(kind);
}

export function diagramPlaysWithReducedMotion(kind: string): boolean {
  return playsWithReducedMotion.has(kind);
}

export function hasDiagramRenderer(kind: string): boolean {
  return renderers.has(kind);
}

export function registeredDiagramKinds(): string[] {
  return [...renderers.keys()];
}

/** Creates the element for `spec`, or returns null if its kind is not registered. */
export function renderDiagram(props: DiagramRendererProps<DiagramSpec>): ReactElement | null {
  const renderer = renderers.get(props.spec.kind) as DiagramRenderer<DiagramSpec> | undefined;
  return renderer ? createElement(renderer, props) : null;
}
