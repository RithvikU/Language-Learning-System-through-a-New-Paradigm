import { ContentNotFoundError } from "@mh/core";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { MatchView } from "@/features/match/match-view.tsx";
import { canMatch, LevelPage } from "@/features/modules/levels.tsx";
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
    <LevelPage module={module} current={3} subtitle="Match each verb with what it acts on.">
      {/* Keyed so a fresh set of groups starts when switching modules. */}
      <MatchView key={module.id} module={module} activity={activity} />
    </LevelPage>
  );
}
