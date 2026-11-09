import { Dialog, DialogContent, DialogTitle } from "@mh/ui/components/dialog";
import { cn } from "@mh/ui/lib/utils";
import { useState } from "react";
import { SequenceNav } from "../sequence-nav.tsx";
import { TermCard } from "../term-card.tsx";
import type { PresentationModeProps } from "../types.ts";
import { useArrowKeys } from "../use-arrow-keys.ts";

/**
 * Taste 2 — every item at once, all diagrams playing (hover isn't available on
 * phones, so nothing waits for it); clicking opens the item large.
 */
export function OverviewMode({ items, controller }: PresentationModeProps) {
  const [open, setOpen] = useState(false);
  useArrowKeys(controller, open);

  const { index } = controller.sequence;
  const current = items[index]!;

  return (
    <>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {items.map((item, i) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => {
                controller.goTo(i);
                setOpen(true);
              }}
              className={cn(
                "group h-full w-full rounded-2xl border bg-card p-3 text-left transition-[box-shadow,border-color,translate] duration-200 ease-out outline-none",
                "hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50",
                i === index && "border-primary/60",
              )}
            >
              <TermCard item={item} size="sm" position={{ number: i + 1, total: items.length }} />
            </button>
          </li>
        ))}
      </ul>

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
