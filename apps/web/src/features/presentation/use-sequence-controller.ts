import { sequence as seq, type Sequence } from "@mh/core";
import { useMemo, useState } from "react";
import type { SequenceController } from "./types.ts";

/**
 * Owns the shared cursor for a presentation. `initialIndex` comes from the URL
 * so a refresh or shared link lands on the same item; `onIndexChange` lets the
 * caller write the position back.
 */
export function useSequenceController(
  length: number,
  initialIndex: number,
  onIndexChange: (index: number) => void,
): SequenceController {
  const [sequence, setSequence] = useState<Sequence>(() =>
    seq.createSequence(length, initialIndex),
  );

  return useMemo(() => {
    const apply = (nextSequence: Sequence) => {
      if (nextSequence === sequence) return;
      setSequence(nextSequence);
      if (nextSequence.index !== sequence.index) onIndexChange(nextSequence.index);
    };
    return {
      sequence,
      goTo: (index) => apply(seq.goTo(sequence, index)),
      next: () => apply(seq.next(sequence)),
      previous: () => apply(seq.previous(sequence)),
      restart: () => apply(seq.createSequence(length, 0)),
    };
  }, [sequence, length, onIndexChange]);
}
