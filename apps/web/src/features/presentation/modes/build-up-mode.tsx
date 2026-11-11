import { Button } from "@mh/ui/components/button";
import { cn } from "@mh/ui/lib/utils";
import { RotateCcwIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { SequenceNav } from "../sequence-nav.tsx";
import { TermCard } from "../term-card.tsx";
import type { PresentationModeProps } from "../types.ts";
import { useArrowKeys } from "../use-arrow-keys.ts";

/**
 * Taste 3 — cumulative. Each step adds one item; everything revealed so far
 * stays on screen, so the set builds up in front of the learner. Earlier
 * items can be revisited without losing what has been revealed.
 */
export function BuildUpMode({ items, controller }: PresentationModeProps) {
  useArrowKeys(controller);
  const { index, revealed, length } = controller.sequence;
  const item = items[index]!;
  const atFrontier = index === revealed - 1;
  const allRevealed = revealed === length;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="flex min-w-0 flex-col gap-8">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={item.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
          >
            <TermCard
              item={item}
              size="lg"
              layout="split"
              position={{ number: index + 1, total: length }}
            />
          </motion.div>
        </AnimatePresence>
        <SequenceNav controller={controller} nextLabel={atFrontier ? "Add next" : "Next"} />
      </div>

      <aside aria-label="Revealed so far" className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between">
          <h3 className="text-sm font-medium">Revealed so far</h3>
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {revealed} / {length}
          </span>
        </div>
        <ol className="flex flex-col gap-1.5">
          <AnimatePresence initial={false}>
            {items.slice(0, revealed).map((entry, i) => (
              <motion.li
                key={entry.id}
                layout
                initial={{ opacity: 0, y: 8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
              >
                <button
                  type="button"
                  onClick={() => controller.goTo(i)}
                  aria-current={i === index ? "true" : undefined}
                  className={cn(
                    "flex w-full items-baseline gap-3 rounded-lg border px-3 py-2 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    i === index
                      ? "border-primary/50 bg-module-soft text-foreground"
                      : "border-transparent hover:bg-muted",
                  )}
                >
                  <span className="w-5 shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
                    {i + 1}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-medium">{entry.lemma}</span>
                    {entry.definition && (
                      <span className="block truncate text-xs text-muted-foreground">
                        {entry.definition}
                      </span>
                    )}
                  </span>
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ol>
        {allRevealed ? (
          <Button variant="outline" onClick={controller.restart} className="self-start">
            <RotateCcwIcon data-icon="inline-start" />
            Start over
          </Button>
        ) : (
          <p className="px-3 text-xs text-muted-foreground">{length - revealed} more to come</p>
        )}
      </aside>
    </div>
  );
}
