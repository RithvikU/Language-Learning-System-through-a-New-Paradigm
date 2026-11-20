import { cn } from "@mh/ui/lib/utils";
import type { ReactNode } from "react";

/**
 * What to do on an activity, in a lightly tinted box so it reads as an
 * instruction, apart from the words and phrases the learner taps (Michael,
 * 11/18: the old grey line was "too light and illegible"). `alert` is for
 * notes like "the group started again".
 */
export function Instruction({
  alert = false,
  className,
  children,
}: {
  alert?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <p
      aria-live="polite"
      className={cn(
        "rounded-xl px-4 py-2.5 text-center text-base font-medium text-balance",
        alert ? "bg-destructive/10 text-destructive" : "bg-module-soft text-module-foreground",
        className,
      )}
    >
      {children}
    </p>
  );
}
