import { ContentNotFoundError } from "@mh/core";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { canOrder, ModuleHeader } from "@/features/modules/levels.tsx";
import { ModuleScope } from "@/features/modules/module-scope.tsx";
import { moduleQuery } from "@/features/modules/queries.ts";
import { OrderingView } from "@/features/ordering/ordering-view.tsx";

/** Level 4: `/kitchen/sequence` — choose the verbs, then put the steps in order. */
export const Route = createFileRoute("/$moduleId_/sequence")({
  loader: async ({ context, params }) => {
    try {
      const module = await context.queryClient.ensureQueryData(
        moduleQuery(context.content, params.moduleId),
      );
      if (!canOrder(module)) throw notFound();
    } catch (error) {
      if (error instanceof ContentNotFoundError) throw notFound();
      throw error;
    }
  },
  component: SequencePage,
});

function SequencePage() {
  const { content, activity } = Route.useRouteContext();
  const { moduleId } = Route.useParams();
  const { data: module } = useSuspenseQuery(moduleQuery(content, moduleId));

  return (
    <ModuleScope module={module} className="mx-auto w-full max-w-6xl px-4 pb-12 sm:px-6">
      <ModuleHeader
        module={module}
        current={4}
        subtitle={module.ordering?.title ?? "Put the steps in order"}
      />
      {/* Keyed so a fresh set of steps starts when switching modules. */}
      <OrderingView key={module.id} module={module} activity={activity} />
    </ModuleScope>
  );
}
