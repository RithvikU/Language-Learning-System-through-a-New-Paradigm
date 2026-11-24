import { t } from "@/app/i18n.ts";
import type { Module } from "@mh/core";
import { Progress } from "@mh/ui/components/progress";
import { MotionConfig } from "motion/react";
import { useCallback, useEffect, useRef } from "react";
import { promptStageComplete } from "@/features/celebrate/cheer.ts";
import { recordStageComplete } from "@/features/modules/progress.ts";
import { usePreferences } from "@/stores/preferences.ts";
import { ModeSwitcher } from "./mode-switcher.tsx";
import { resolvePresentationMode } from "./modes/registry.tsx";
import { useSequenceController } from "./use-sequence-controller.ts";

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

  const bonusRef = useRef(0);
  const promptedRef = useRef(false);

  // Reset prompt guard if the learner clicks "Start over".
  useEffect(() => {
    if (revealed < length) {
      promptedRef.current = false;
    }
  }, [length, revealed]);

  // Every word seen unlocks Stage 2; inline modes also auto-open the next-stage dialog.
  useEffect(() => {
    if (length <= 0 || revealed < length) return;
    const earned = recordStageComplete(module.id, 1);
    if (earned > 0) bonusRef.current = earned;

    if (mode.id === "words" || mode.id === "overview" || promptedRef.current) return;
    const timer = setTimeout(() => {
      if (promptedRef.current) return;
      promptedRef.current = true;
      const bonus = bonusRef.current;
      bonusRef.current = 0;
      promptStageComplete(module.id, 1, bonus);
    }, 1100);
    return () => clearTimeout(timer);
  }, [length, mode.id, module.id, revealed]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-4 rounded-2xl border bg-card/80 p-3 sm:flex-row sm:items-center sm:justify-between">
          <ModeSwitcher value={mode.id} onValueChange={setMode} />
          <div className="flex items-center gap-3 px-1 sm:w-64">
            <Progress
              value={(revealed / length) * 100}
              className="flex-1"
              aria-label={t("Words seen")}
            />
            <span className="text-base font-medium whitespace-nowrap tabular-nums">
              {t("{a}/{b} seen", { a: revealed, b: length })}
            </span>
          </div>
        </div>
        {mode.render({ module, items, controller })}
      </div>
    </MotionConfig>
  );
}
