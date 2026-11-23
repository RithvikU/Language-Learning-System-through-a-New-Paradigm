import { TooltipProvider } from "@mh/ui/components/tooltip";
import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { initAnalytics, trackPageview } from "@/app/analytics.ts";
import { createAppRouter } from "@/app/router.tsx";
import { ThemeProvider } from "@/components/theme-provider.tsx";
import "./styles.css";

initAnalytics();
const router = createAppRouter();
router.subscribe("onResolved", trackPageview);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <QueryClientProvider client={router.options.context.queryClient}>
        <TooltipProvider delay={300}>
          <RouterProvider router={router} />
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  </StrictMode>,
);
