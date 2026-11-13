import { ContentNotFoundError } from "@mh/core";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { MatchView } from "@/features/match/match-view.tsx";
import { canMatch, ModuleHeader } from "@/features/modules/levels.tsx";
import { ModuleScope } from "@/features/modules/module-scope.tsx";
import { moduleQuery } from "@/features/modules/queries.ts";

/** Level 3: `/kitchen/match` — match each word with what it acts on. */
export const Route = createFileRoute("/$moduleId_/match")({
  loader: async ({ context, params }) => {
    try {
      const module = await context.queryClient.ensureQueryData(
        moduleQuery(context.content, params.moduleId),
      );
      if (!canMatch(module)) throw notFound();
    } catch (error) {
      if (error instanceof ContentNotFoundError) throw notFound();
      throw error;
    }
  },
  component: MatchPage,
});

function MatchPage() {
  const { content, activity } = Route.useRouteContext();
  const { moduleId } = Route.useParams();
  const { data: module } = useSuspenseQuery(moduleQuery(content, moduleId));

  return (
    <ModuleScope module={module} className="mx-auto w-full max-w-6xl px-4 pb-12 sm:px-6">
      <ModuleHeader module={module} current={3} subtitle="Match the phrases" />
      {/* Keyed so a fresh set of groups starts when switching modules. */}
      <MatchView key={module.id} module={module} activity={activity} />
    </ModuleScope>
  );
}
