import { t } from "@/app/i18n.ts";
import type { LexicalItem } from "@mh/core";
import { Button } from "@mh/ui/components/button";
import { cn } from "@mh/ui/lib/utils";
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon } from "lucide-react";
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
          aria-label={t("Go to “{word}” ({a} of {b})", {
            word: item.lemma,
            a: i + 1,
            b: items.length,
          })}
          aria-current={i === index ? "step" : undefined}
          onClick={() => controller.goTo(i)}
          className={cn(
            "h-2 rounded-full transition-all duration-300 ease-out outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
            i === index ? "w-6 bg-primary" : "w-2",
            i !== index &&
              (i < revealed
                ? "bg-primary/45 hover:bg-primary/70"
                : "bg-muted-foreground/25 hover:bg-muted-foreground/45"),
          )}
        />
      ))}
    </div>
  );
}

/** Previous / next buttons (←/→ also work). `nextLabel` lets modes rename "Next". */
export function SequenceNav({
  controller,
  nextLabel,
  onFinish,
  children,
}: {
  controller: SequenceController;
  nextLabel?: string;
  onFinish?: () => void;
  children?: ReactNode;
}) {
  const { index, length } = controller.sequence;
  const atEnd = index >= length - 1;

  return (
    <div className="flex items-center justify-between gap-4">
      <Button
        variant="secondary"
        size="lg"
        onClick={controller.previous}
        disabled={index === 0}
        aria-keyshortcuts="ArrowLeft"
        className="rounded-full border border-primary/25 bg-module-soft px-4 font-semibold text-module-foreground shadow-xs hover:bg-primary/15 disabled:opacity-45"
      >
        <ArrowLeftIcon data-icon="inline-start" />
        {t("Previous")}
      </Button>
      <div className="min-w-0 flex-1">{children}</div>
      {atEnd && onFinish ? (
        <Button size="lg" onClick={onFinish} className="rounded-full px-4 font-semibold shadow-xs">
          {t("Finish")}
          <CheckIcon data-icon="inline-end" />
        </Button>
      ) : (
        <Button
          size="lg"
          onClick={controller.next}
          disabled={atEnd}
          aria-keyshortcuts="ArrowRight"
          className="rounded-full px-4 font-semibold shadow-xs"
        >
          {nextLabel ?? t("Next")}
          <ArrowRightIcon data-icon="inline-end" />
        </Button>
      )}
    </div>
  );
}
