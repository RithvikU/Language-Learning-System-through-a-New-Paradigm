import type { LexicalItem, Module, Sequence } from "@mh/core";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** Navigation shared by every mode, so switching modes keeps the learner's place. */
export interface SequenceController {
  sequence: Sequence;
  goTo: (index: number) => void;
  next: () => void;
  previous: () => void;
  /** Back to the first item and forget what was revealed. */
  restart: () => void;
}

export interface PresentationModeProps {
  module: Module;
  items: readonly LexicalItem[];
  controller: SequenceController;
}

/**
 * A "taste": one way of presenting a list of items. Register new ones in
 * `modes/registry.ts`; the switcher and persistence pick them up automatically.
 */
export interface PresentationMode {
  id: string;
  label: string;
  description: string;
  icon: LucideIcon;
  render: (props: PresentationModeProps) => ReactNode;
}
