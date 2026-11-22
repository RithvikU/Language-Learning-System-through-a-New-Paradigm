import { ContentNotFoundError } from "@mh/core";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { InteractiveView } from "@/features/interactive/interactive-view.tsx";
import { canInteractive, LevelPage } from "@/features/modules/levels.tsx";
import { moduleQuery } from "@/features/modules/queries.ts";

/** Level 6: `/kitchen/interactive` — partner voice Q&A, then swap roles. */
export const Route = createFileRoute("/$moduleId_/interactive")({
  loader: async ({ context, params }) => {
    try {
      const module = await context.queryClient.ensureQueryData(
        moduleQuery(context.content, params.moduleId),
      );
      if (!canInteractive(module)) throw notFound();
    } catch (error) {
      if (error instanceof ContentNotFoundError) throw notFound();
      throw error;
    }
  },
  component: InteractivePage,
});

function InteractivePage() {
  const { content, activity } = Route.useRouteContext();
  const { moduleId } = Route.useParams();
  const { data: module } = useSuspenseQuery(moduleQuery(content, moduleId));

  return (
    <LevelPage module={module} current={6}>
      <InteractiveView key={module.id} module={module} activity={activity} />
    </LevelPage>
  );
}
