import type { LexicalItem } from "@mh/core";
import { Button } from "@mh/ui/components/button";
import { Kbd } from "@mh/ui/components/kbd";
import { cn } from "@mh/ui/lib/utils";
import { ArrowLeftIcon, ArrowRightIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { SequenceController } from "./types.ts";

/** Clickable position dots: current = wide pill, seen = filled, unseen = faint. */
export function SequenceDots({
  items,
  controller,
  className,
}: {
  items: readonly LexicalItem[];
  controller: SequenceController;
  className?: string;
}) {
  const { index, revealed } = controller.sequence;
  return (
    <div className={cn("flex flex-wrap items-center justify-center gap-1.5", className)}>
      {items.map((item, i) => (
        <button
          key={item.id}
          type="button"
          aria-label={`Go to “${item.lemma}” (${i + 1} of ${items.length})`}
          aria-current={i === index ? "step" : undefined}
          onClick={() => controller.goTo(i)}
          className={cn(
            "h-2 rounded-full transition-all duration-300 ease-out outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
            i === index ? "w-6 bg-primary" : "w-2",
            i !== index &&
              (i < revealed
                ? "bg-primary/45 hover:bg-primary/70"
                : "bg-muted-foreground/20 hover:bg-muted-foreground/40"),
          )}
        />
      ))}
    </div>
  );
}

/** Previous / next buttons with keyboard hints. `nextLabel` lets modes rename "Next". */
export function SequenceNav({
  controller,
  nextLabel = "Next",
  children,
}: {
  controller: SequenceController;
  nextLabel?: string;
  children?: ReactNode;
}) {
  const { index, length } = controller.sequence;
  return (
    <div className="flex items-center justify-between gap-4">
      <Button
        variant="outline"
        size="lg"
        onClick={controller.previous}
        disabled={index === 0}
        aria-keyshortcuts="ArrowLeft"
      >
        <ArrowLeftIcon data-icon="inline-start" />
        Previous
        <Kbd className="ml-1 hidden sm:inline-flex">←</Kbd>
      </Button>
      <div className="min-w-0 flex-1">{children}</div>
      <Button
        size="lg"
        onClick={controller.next}
        disabled={index >= length - 1}
        aria-keyshortcuts="ArrowRight"
      >
        {nextLabel}
        <Kbd className="ml-1 hidden bg-primary-foreground/15 text-primary-foreground sm:inline-flex">
          →
        </Kbd>
        <ArrowRightIcon data-icon="inline-end" />
      </Button>
    </div>
  );
}
