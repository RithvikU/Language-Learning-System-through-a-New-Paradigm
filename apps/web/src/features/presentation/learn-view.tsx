import type { Module } from "@mh/core";
import { Progress } from "@mh/ui/components/progress";
import { MotionConfig } from "motion/react";
import { useCallback, useEffect } from "react";
import { usePreferences } from "@/stores/preferences.ts";
import { ModeSwitcher } from "./mode-switcher.tsx";
import { resolvePresentationMode } from "./modes/registry.tsx";
import { useSequenceController } from "./use-sequence-controller.ts";
import { completeStage } from "@/features/modules/progress.ts";

/**
 * The learning page body: the module's words in the learner's chosen display
 * mode ("taste"). Routing-agnostic — the caller owns where `at` is stored.
 */
export function LearnView({
  module,
  at,
  onAtChange,
}: {
  module: Module;
  /** Id of the item to start on. */
  at: string | undefined;
  /** Called with the id of the item now on screen. */
  onAtChange: (itemId: string) => void;
}) {
  const { items } = module;

  const mode = resolvePresentationMode(usePreferences((s) => s.presentationMode));
  const setMode = usePreferences((s) => s.setPresentationMode);

  const startIndex = Math.max(
    0,
    items.findIndex((item) => item.id === at),
  );
  const onIndexChange = useCallback(
    (index: number) => {
      const item = items[index];
      if (item) onAtChange(item.id);
    },
    [onAtChange, items],
  );
  const controller = useSequenceController(items.length, startIndex, onIndexChange);
  const { revealed, length } = controller.sequence;

  // Every word seen finishes Stage 1 and opens Stage 2.
  useEffect(() => {
    if (length > 0 && revealed >= length) completeStage(module.id, 1);
  }, [length, module.id, revealed]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-4 rounded-2xl border bg-card/60 p-3 sm:flex-row sm:items-center sm:justify-between">
          <ModeSwitcher value={mode.id} onValueChange={setMode} />
          <div className="flex items-center gap-3 px-1 sm:w-64">
            <Progress
              value={(revealed / length) * 100}
              className="flex-1"
              aria-label="Words seen"
            />
            <span className="text-base font-medium whitespace-nowrap tabular-nums">
              {revealed}/{length} seen
            </span>
          </div>
        </div>
        {mode.render({ module, items, controller })}
      </div>
    </MotionConfig>
  );
}
