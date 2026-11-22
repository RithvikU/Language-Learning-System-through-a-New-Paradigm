import type { Module } from "@mh/core";
import { cn } from "@mh/ui/lib/utils";
import type { CSSProperties, ReactNode } from "react";

/**
 * Applies a module's accent hue to everything inside (see styles.css).
 * `hue` overrides it, e.g. with the colour of the stage being shown.
 */
export function ModuleScope({
  module,
  hue,
  className,
  children,
}: {
  module: Pick<Module, "appearance">;
  hue?: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn("module-scope", className)}
      style={{ "--module-hue": hue ?? module.appearance.hue } as CSSProperties}
    >
      {children}
    </div>
  );
}
