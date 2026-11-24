import { Dialog, DialogContent, DialogTitle } from "@mh/ui/components/dialog";
import { cn } from "@mh/ui/lib/utils";
import { useState } from "react";
import { completeStage } from "@/features/modules/progress.ts";
import { SequenceNav } from "../sequence-nav.tsx";
import { TermCard } from "../term-card.tsx";
import type { PresentationModeProps } from "../types.ts";
import { useArrowKeys } from "../use-arrow-keys.ts";

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Word grid — a numbered grid of the words alone; clicking a word pops out its
 * clip. Nothing plays until the learner picks a word.
 */
export function WordsMode({ module, items, controller }: PresentationModeProps) {
  const [open, setOpen] = useState(false);
  useArrowKeys(controller, open);

  const { index, revealed, length } = controller.sequence;
  const current = items[index]!;

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen && length > 0 && revealed >= length) {
      completeStage(module.id, 1);
    }
  };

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
                "flex w-full items-baseline gap-2.5 rounded-xl border bg-card px-4 py-4 text-left transition-[box-shadow,border-color,translate] duration-200 ease-out outline-none sm:py-5",
                "hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50",
                i === index && "border-primary bg-module-soft/35",
              )}
            >
              <span className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
                {pad(i + 1)}
              </span>
              <span className="flex min-w-0 flex-col leading-tight">
                <span className="text-lg font-semibold tracking-tight sm:text-2xl">
                  {item.lemma}
                </span>
                {item.romanization && (
                  <span className="text-xs text-muted-foreground sm:text-sm">
                    {item.romanization}
                  </span>
                )}
              </span>
            </button>
          </li>
        ))}
      </ol>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="max-h-[calc(100svh-2rem)] gap-6 overflow-y-auto p-5 sm:max-w-2xl sm:p-6">
          <DialogTitle className="sr-only">{current.lemma}</DialogTitle>
          <TermCard key={current.id} item={current} size="lg" />
          <SequenceNav
            controller={controller}
            onFinish={() => {
              setOpen(false);
              completeStage(module.id, 1);
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
