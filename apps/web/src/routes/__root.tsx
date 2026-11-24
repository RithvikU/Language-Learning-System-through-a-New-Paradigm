import { createRootRouteWithContext, Outlet } from "@tanstack/react-router";
import { useEffect } from "react";
import { loadLearner } from "@/app/analytics.ts";
import { useLanguage } from "@/app/i18n.ts";
import type { RouterContext } from "@/app/router.tsx";
import { AppHeader } from "@/components/app-header.tsx";
import { LearnerDialog } from "@/components/learner-dialog.tsx";
import { PrototypePanel } from "@/components/prototype-panel.tsx";

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
});

// A returning learner gets their interface language and course straight away.
const saved = typeof window === "undefined" ? null : loadLearner();
if (saved) useLanguage.getState().set(saved.uiLanguage, saved.targetLanguage);

function RootLayout() {
  const ui = useLanguage((s) => s.ui);
  const target = useLanguage((s) => s.target);
  useEffect(() => {
    document.documentElement.lang = ui === "zh" ? "zh-CN" : "en";
  }, [ui]);
  return (
    // Keyed by language: picking a language redraws every screen in it.
    <div key={`${ui}-${target}`} className="flex min-h-svh flex-col">
      <AppHeader />
      <main className="flex-1">
        <Outlet />
      </main>
      <PrototypePanel />
      <LearnerDialog />
    </div>
  );
}
