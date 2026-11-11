import { Dialog, DialogContent, DialogTitle } from "@mh/ui/components/dialog";
import { cn } from "@mh/ui/lib/utils";
import { useState } from "react";
import { SequenceNav } from "../sequence-nav.tsx";
import { TermCard } from "../term-card.tsx";
import type { PresentationModeProps } from "../types.ts";
import { useArrowKeys } from "../use-arrow-keys.ts";

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Word grid — a numbered grid of the words alone; clicking a word pops out its
 * clip. Nothing plays until the learner picks a word.
 */
export function WordsMode({ items, controller }: PresentationModeProps) {
  const [open, setOpen] = useState(false);
  useArrowKeys(controller, open);

  const { index } = controller.sequence;
  const current = items[index]!;

  return (
    <>
      <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {items.map((item, i) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => {
                controller.goTo(i);
                setOpen(true);
              }}
              className={cn(
                "flex w-full items-baseline gap-3 rounded-xl border bg-card px-4 py-4 text-left transition-[box-shadow,border-color,translate] duration-200 ease-out outline-none sm:py-5",
                "hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50",
                i === index && "border-primary/60",
              )}
            >
              <span className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
                {pad(i + 1)}
              </span>
              <span className="min-w-0 text-lg font-semibold tracking-tight sm:text-2xl">
                {item.lemma}
              </span>
            </button>
          </li>
        ))}
      </ol>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[calc(100svh-2rem)] gap-6 overflow-y-auto p-5 sm:max-w-2xl sm:p-6">
          <DialogTitle className="sr-only">{current.lemma}</DialogTitle>
          <TermCard
            key={current.id}
            item={current}
            size="lg"
            position={{ number: index + 1, total: items.length }}
          />
          <SequenceNav controller={controller} />
        </DialogContent>
      </Dialog>
    </>
  );
}
