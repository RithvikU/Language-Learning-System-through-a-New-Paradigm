import { ContentNotFoundError } from "@mh/core";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { canQuiz, LevelPage } from "@/features/modules/levels.tsx";
import { moduleQuery } from "@/features/modules/queries.ts";
import { QuizView } from "@/features/quiz/quiz-view.tsx";

/** Level 2: `/kitchen/quiz` — pick the translation of a word. */
export const Route = createFileRoute("/$moduleId_/quiz")({
  loader: async ({ context, params }) => {
    try {
      const module = await context.queryClient.ensureQueryData(
        moduleQuery(context.content, params.moduleId),
      );
      // Only modules with enough translated words can be quizzed.
      if (!canQuiz(module)) throw notFound();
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
    <LevelPage module={module} current={2} subtitle="Pick the Chinese for each English verb.">
      {/* Keyed so a new quiz starts when switching modules. */}
      <QuizView key={module.id} module={module} activity={activity} />
    </LevelPage>
  );
}
