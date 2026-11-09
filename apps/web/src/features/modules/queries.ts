import type { ContentSource } from "@mh/core";
import { queryOptions } from "@tanstack/react-query";

export const modulesQuery = (content: ContentSource) =>
  queryOptions({
    queryKey: ["modules"],
    queryFn: () => content.listModules(),
  });

export const moduleQuery = (content: ContentSource, moduleId: string) =>
  queryOptions({
    queryKey: ["modules", moduleId],
    queryFn: () => content.getModule(moduleId),
  });
