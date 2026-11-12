import { ContentNotFoundError } from "@mh/core";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Button } from "@mh/ui/components/button";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ListChecksIcon } from "lucide-react";
import { useCallback } from "react";
import { z } from "zod";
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
  const canQuiz = module.items.filter((item) => item.translation).length >= 3;

  const onAtChange = useCallback(
    (itemId: string) => {
      void navigate({ search: { at: itemId }, replace: true, resetScroll: false });
    },
    [navigate],
  );

  return (
    <ModuleScope module={module} className="mx-auto w-full max-w-6xl px-4 pb-12 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3 pt-2 pb-6">
        <div className="flex items-baseline gap-3">
          <h1 className="text-3xl font-semibold tracking-tight">{module.title}</h1>
          <span className="text-sm text-muted-foreground">{module.items.length} words</span>
        </div>
        {canQuiz && (
          <Button nativeButton={false} render={<Link to="/$moduleId/quiz" params={{ moduleId }} />}>
            <ListChecksIcon data-icon="inline-start" />
            Practice
          </Button>
        )}
      </header>
      {/* Keyed so position state resets when switching modules. */}
      <LearnView key={module.id} module={module} at={at} onAtChange={onAtChange} />
    </ModuleScope>
  );
}
