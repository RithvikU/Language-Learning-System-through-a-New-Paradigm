import { t } from "@/app/i18n.ts";
import { cn } from "@mh/ui/lib/utils";
import { LockIcon, LockOpenIcon, SlidersHorizontalIcon, UserPlusIcon, XIcon } from "lucide-react";
import { useId, useState } from "react";
import { startNewLearner } from "@/app/analytics.ts";
import { useProgress } from "@/features/modules/progress.ts";

/**
 * Floating bottom-right prototype control widget so testers can toggle stage
 * locking on or off at any time without cluttering the main learning UI.
 */
export function PrototypePanel() {
  const [open, setOpen] = useState(false);
  const unlockAll = useProgress((state) => state.unlockAll);
  const toggleUnlockAll = useProgress((state) => state.toggleUnlockAll);
  const labelId = useId();
  const descId = useId();

  return (
    <aside
      aria-label={t("Prototype controls")}
      className="fixed right-4 bottom-16 z-40 flex flex-col items-end sm:bottom-4"
    >
      {open ? (
        <div className="w-64 rounded-2xl border bg-card/95 p-3.5 shadow-xl ring-1 ring-black/8 backdrop-blur dark:ring-white/10">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-extrabold tracking-wide text-muted-foreground uppercase">
              <SlidersHorizontalIcon className="size-3.5" aria-hidden="true" />
              {t("Prototype")}
            </span>
            <button
              type="button"
              aria-label={t("Close prototype panel")}
              onClick={() => setOpen(false)}
              className="flex min-h-7 min-w-7 items-center justify-center rounded-full text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <XIcon className="size-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border bg-background/70 p-2.5">
            <div className="flex flex-col gap-0.5">
              <span id={labelId} className="text-sm leading-tight font-bold">
                {t("Unlock all stages")}
              </span>
              <span id={descId} className="text-xs leading-snug text-muted-foreground">
                {t("Bypass stage locks for testing")}
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={unlockAll}
              aria-labelledby={labelId}
              aria-describedby={descId}
              onClick={toggleUnlockAll}
              className={cn(
                "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring",
                unlockAll ? "bg-emerald-500" : "bg-muted-foreground/30",
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "pointer-events-none block size-5 rounded-full bg-white shadow-sm transition-transform motion-reduce:transition-none",
                  unlockAll ? "translate-x-5" : "translate-x-0",
                )}
              />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              if (
                window.confirm(
                  t("Start as a new learner? This clears the progress saved on this device."),
                )
              ) {
                startNewLearner();
              }
            }}
            className="mt-2 flex w-full items-center gap-2 rounded-xl border bg-background/70 p-2.5 text-left transition-colors outline-none hover:bg-muted focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <UserPlusIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="flex flex-col gap-0.5">
              <span className="text-sm leading-tight font-bold">{t("New learner")}</span>
              <span className="text-xs leading-snug text-muted-foreground">
                {t("Hand this device to someone else")}
              </span>
            </span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          aria-expanded={false}
          onClick={() => setOpen(true)}
          className={cn(
            "flex min-h-8 items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-bold shadow-lg backdrop-blur transition-colors outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring",
            unlockAll
              ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-900 hover:bg-emerald-500/25 dark:text-emerald-100"
              : "bg-card/95 text-muted-foreground hover:text-foreground",
          )}
        >
          {unlockAll ? (
            <LockOpenIcon
              className="size-3.5 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
          ) : (
            <LockIcon className="size-3.5" aria-hidden="true" />
          )}
          <span>{t("Prototype")}</span>
          <span
            aria-hidden="true"
            className={cn(
              "rounded-full px-1.5 py-0.5 text-[10px] leading-none font-extrabold uppercase",
              unlockAll ? "bg-emerald-500 text-white" : "bg-muted text-muted-foreground",
            )}
          >
            {unlockAll ? t("Unlocked") : t("Locked")}
          </span>
        </button>
      )}
    </aside>
  );
}
