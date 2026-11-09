import { createFileRoute, redirect } from "@tanstack/react-router";
import { modulesQuery } from "@/features/modules/queries.ts";

/** No landing page yet: go straight to the first module's word list. */
export const Route = createFileRoute("/")({
  loader: async ({ context }) => {
    const [first] = await context.queryClient.ensureQueryData(modulesQuery(context.content));
    if (first) throw redirect({ to: "/$moduleId", params: { moduleId: first.id }, replace: true });
  },
});
