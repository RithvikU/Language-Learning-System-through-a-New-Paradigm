import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { SequenceDots, SequenceNav } from "../sequence-nav.tsx";
import { TermCard } from "../term-card.tsx";
import type { PresentationModeProps } from "../types.ts";
import { useArrowKeys } from "../use-arrow-keys.ts";

const slide = {
  enter: (direction: number) => ({ opacity: 0, x: direction * 48 }),
  center: { opacity: 1, x: 0 },
  exit: (direction: number) => ({ opacity: 0, x: direction * -48 }),
};

/** Taste 1 — one item fills the screen; the learner steps through them. */
export function FocusMode({ items, controller }: PresentationModeProps) {
  useArrowKeys(controller);
  const { index } = controller.sequence;
  const item = items[index]!;

  // Slide in from the side the learner is moving towards.
  const [previousIndex, setPreviousIndex] = useState(index);
  const [direction, setDirection] = useState(1);
  if (index !== previousIndex) {
    setDirection(index > previousIndex ? 1 : -1);
    setPreviousIndex(index);
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8">
      <div className="relative">
        <AnimatePresence mode="wait" initial={false} custom={direction}>
          <motion.div
            key={item.id}
            custom={direction}
            variants={slide}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
          >
            <TermCard
              item={item}
              size="lg"
              layout="split"
              position={{ number: index + 1, total: items.length }}
            />
          </motion.div>
        </AnimatePresence>
      </div>

      <SequenceNav controller={controller}>
        <SequenceDots items={items} controller={controller} className="hidden md:flex" />
      </SequenceNav>
      <SequenceDots items={items} controller={controller} className="md:hidden" />
    </div>
  );
}
