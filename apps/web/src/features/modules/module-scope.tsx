import type { Module } from "@mh/core";
import { cn } from "@mh/ui/lib/utils";
import type { CSSProperties, ReactNode } from "react";

/** Applies a module's accent hue to everything inside (see styles.css). */
export function ModuleScope({
  module,
  className,
  children,
}: {
  module: Pick<Module, "appearance">;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn("module-scope", className)}
      style={{ "--module-hue": module.appearance.hue } as CSSProperties}
    >
      {children}
    </div>
  );
}
