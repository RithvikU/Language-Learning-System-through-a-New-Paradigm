import { createRootRouteWithContext, Outlet } from "@tanstack/react-router";
import type { RouterContext } from "@/app/router.tsx";
import { AppHeader } from "@/components/app-header.tsx";
import { LearnerDialog } from "@/components/learner-dialog.tsx";
import { PrototypePanel } from "@/components/prototype-panel.tsx";

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
});

function RootLayout() {
  return (
    <div className="flex min-h-svh flex-col">
      <AppHeader />
      <main className="flex-1">
        <Outlet />
      </main>
      <PrototypePanel />
      <LearnerDialog />
    </div>
  );
}
