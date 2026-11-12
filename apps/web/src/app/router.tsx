import type { ActivityLog, ContentSource } from "@mh/core";
import { QueryClient } from "@tanstack/react-query";
import { createHashHistory, createRouter } from "@tanstack/react-router";
import { NotFound } from "@/components/not-found.tsx";
import { routeTree } from "@/routeTree.gen.ts";
import { createActivityLog } from "./activity-log.ts";
import { createContentSource } from "./content.ts";

/** Dependencies every route can reach through `context` — no global singletons. */
export interface RouterContext {
  queryClient: QueryClient;
  content: ContentSource;
  activity: ActivityLog;
}

export function createAppRouter() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: 5 * 60_000 } },
  });

  return createRouter({
    routeTree,
    // Static hosting (no server rewrites) needs `/#/golf`-style URLs; see `build:static`.
    history: import.meta.env.VITE_HASH_ROUTING === "true" ? createHashHistory() : undefined,
    context: {
      queryClient,
      content: createContentSource(),
      activity: createActivityLog(),
    } satisfies RouterContext,
    defaultPreload: "intent",
    // Let React Query own caching; the router just triggers loads.
    defaultPreloadStaleTime: 0,
    defaultNotFoundComponent: NotFound,
    scrollRestoration: true,
  });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
