import { useEffect } from "react";
import type { SequenceController } from "./types.ts";

function shouldIgnore(event: KeyboardEvent) {
  if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return true;
  const target = event.target;
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  // Inputs and composite widgets (toggle groups, menus) use arrows themselves.
  return Boolean(
    target.closest("input, textarea, select, [role='menu'], [data-slot='toggle-group']"),
  );
}

/** ← / → move through the sequence. */
export function useArrowKeys(controller: SequenceController, enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (shouldIgnore(event)) return;
      if (event.key === "ArrowRight") {
        event.preventDefault();
        controller.next();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        controller.previous();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [controller, enabled]);
}
