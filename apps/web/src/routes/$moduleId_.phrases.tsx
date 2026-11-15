import { ContentNotFoundError } from "@mh/core";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { canPhrase, ModuleHeader } from "@/features/modules/levels.tsx";
import { ModuleScope } from "@/features/modules/module-scope.tsx";
import { moduleQuery } from "@/features/modules/queries.ts";
import { PhrasalView } from "@/features/phrasal/phrasal-view.tsx";

/** Level 5: `/kitchen/phrases` — choose the preposition, then match the object. */
export const Route = createFileRoute("/$moduleId_/phrases")({
  loader: async ({ context, params }) => {
    try {
      const module = await context.queryClient.ensureQueryData(
        moduleQuery(context.content, params.moduleId),
      );
      if (!canPhrase(module)) throw notFound();
    } catch (error) {
      if (error instanceof ContentNotFoundError) throw notFound();
      throw error;
    }
  },
  component: PhrasesPage,
});

function PhrasesPage() {
  const { content, activity } = Route.useRouteContext();
  const { moduleId } = Route.useParams();
  const { data: module } = useSuspenseQuery(moduleQuery(content, moduleId));

  return (
    <ModuleScope module={module} className="mx-auto w-full max-w-6xl px-4 pb-12 sm:px-6">
      <ModuleHeader module={module} current={5} subtitle="Phrases" />
      {/* Keyed so a fresh set of groups starts when switching modules. */}
      <PhrasalView key={module.id} module={module} activity={activity} />
    </ModuleScope>
  );
}
