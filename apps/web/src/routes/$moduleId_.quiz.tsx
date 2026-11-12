import { ContentNotFoundError } from "@mh/core";
import { Button } from "@mh/ui/components/button";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeftIcon } from "lucide-react";
import { ModuleScope } from "@/features/modules/module-scope.tsx";
import { moduleQuery } from "@/features/modules/queries.ts";
import { QuizView } from "@/features/quiz/quiz-view.tsx";

/** Stage 2: `/kitchen/quiz` — pick the translation of each word. */
export const Route = createFileRoute("/$moduleId_/quiz")({
  loader: async ({ context, params }) => {
    try {
      const module = await context.queryClient.ensureQueryData(
        moduleQuery(context.content, params.moduleId),
      );
      // Only modules with enough translated words can be quizzed.
      if (module.items.filter((item) => item.translation).length < 3) throw notFound();
    } catch (error) {
      if (error instanceof ContentNotFoundError) throw notFound();
      throw error;
    }
  },
  component: QuizPage,
});

function QuizPage() {
  const { content, activity } = Route.useRouteContext();
  const { moduleId } = Route.useParams();
  const { data: module } = useSuspenseQuery(moduleQuery(content, moduleId));

  return (
    <ModuleScope module={module} className="mx-auto w-full max-w-6xl px-4 pb-12 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3 pt-2 pb-6">
        <div className="flex items-baseline gap-3">
          <h1 className="text-3xl font-semibold tracking-tight">{module.title}</h1>
          <span className="text-sm text-muted-foreground">Practice</span>
        </div>
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link to="/$moduleId" params={{ moduleId }} />}
        >
          <ArrowLeftIcon data-icon="inline-start" />
          Back to words
        </Button>
      </header>
      {/* Keyed so a new quiz starts when switching modules. */}
      <QuizView key={module.id} module={module} activity={activity} />
    </ModuleScope>
  );
}
