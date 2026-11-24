import { t } from "@/app/i18n.ts";
import { Button } from "@mh/ui/components/button";
import { cn } from "@mh/ui/lib/utils";
import { RotateCcwIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { completeStage } from "@/features/modules/progress.ts";
import { SequenceNav } from "../sequence-nav.tsx";
import { TermCard } from "../term-card.tsx";
import type { PresentationModeProps } from "../types.ts";
import { useArrowKeys } from "../use-arrow-keys.ts";

/**
 * Taste 3 — cumulative. Each step adds one item; everything revealed so far
 * stays on screen in a compact grid, so the set builds up in front of the
 * learner without pushing the page vertically.
 */
export function BuildUpMode({ module, items, controller }: PresentationModeProps) {
  useArrowKeys(controller);
  const { index, revealed, length } = controller.sequence;
  const item = items[index]!;
  const atFrontier = index === revealed - 1;
  const allRevealed = revealed === length;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <div className="flex min-w-0 flex-col gap-6">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={item.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
          >
            <TermCard item={item} size="lg" layout="split" />
          </motion.div>
        </AnimatePresence>
        <SequenceNav
          controller={controller}
          nextLabel={atFrontier ? t("Add next") : t("Next")}
          onFinish={() => completeStage(module.id, 1)}
        />
      </div>

      <aside
        aria-label={t("Revealed so far")}
        className="flex flex-col gap-3 rounded-2xl border border-module-soft bg-module-soft/35 p-3.5"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-module-foreground">{t("Revealed so far")}</h3>
          {allRevealed && (
            <Button
              variant="secondary"
              size="xs"
              onClick={controller.restart}
              className="rounded-full border border-border bg-card font-semibold"
            >
              <RotateCcwIcon data-icon="inline-start" />
              {t("Start over")}
            </Button>
          )}
        </div>
        <ol className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-2">
          <AnimatePresence initial={false}>
            {items.slice(0, revealed).map((entry, i) => (
              <motion.li
                key={entry.id}
                layout
                initial={{ opacity: 0, y: 6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
              >
                <button
                  type="button"
                  onClick={() => controller.goTo(i)}
                  aria-current={i === index ? "true" : undefined}
                  className={cn(
                    "flex w-full items-baseline gap-1.5 rounded-xl border px-2.5 py-1.5 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    i === index
                      ? "border-primary bg-primary text-primary-foreground shadow-xs"
                      : "border-border/80 bg-card hover:border-primary/40 hover:bg-muted",
                  )}
                >
                  <span
                    className={cn(
                      "shrink-0 font-mono text-xs tabular-nums",
                      i === index ? "text-primary-foreground/80" : "text-muted-foreground",
                    )}
                  >
                    {i + 1}.
                  </span>
                  <span className="min-w-0 truncate text-sm font-semibold">{entry.lemma}</span>
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ol>
      </aside>
    </div>
  );
}
