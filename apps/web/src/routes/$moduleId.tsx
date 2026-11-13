import { ContentNotFoundError } from "@mh/core";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { useCallback } from "react";
import { z } from "zod";
import { ModuleHeader } from "@/features/modules/levels.tsx";
import { ModuleScope } from "@/features/modules/module-scope.tsx";
import { moduleQuery } from "@/features/modules/queries.ts";
import { LearnView } from "@/features/presentation/learn-view.tsx";

export const Route = createFileRoute("/$moduleId")({
  /** `at` = id of the word on screen, so refreshes and shared links keep the place. */
  validateSearch: z.object({ at: z.string().optional() }),
  loader: async ({ context, params }) => {
    try {
      await context.queryClient.ensureQueryData(moduleQuery(context.content, params.moduleId));
    } catch (error) {
      if (error instanceof ContentNotFoundError) throw notFound();
      throw error;
    }
  },
  component: LearnPage,
});

function LearnPage() {
  const { content } = Route.useRouteContext();
  const { moduleId } = Route.useParams();
  const { at } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: module } = useSuspenseQuery(moduleQuery(content, moduleId));

  const onAtChange = useCallback(
    (itemId: string) => {
      void navigate({ search: { at: itemId }, replace: true, resetScroll: false });
    },
    [navigate],
  );

  return (
    <ModuleScope module={module} className="mx-auto w-full max-w-6xl px-4 pb-12 sm:px-6">
      <ModuleHeader module={module} current={1} subtitle={`${module.items.length} words`} />
      {/* Keyed so position state resets when switching modules. */}
      <LearnView key={module.id} module={module} at={at} onAtChange={onAtChange} />
    </ModuleScope>
  );
}
