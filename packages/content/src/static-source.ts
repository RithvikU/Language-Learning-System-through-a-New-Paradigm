import {
  ContentNotFoundError,
  ModuleSchema,
  summarizeModule,
  type ContentSource,
  type Module,
} from "@mh/core";

/**
 * A {@link ContentSource} over modules held in memory (bundled JSON today).
 * Raw input is validated once, up front, so bad content fails loudly at
 * startup and in tests instead of half-rendering in the UI.
 */
export function createStaticContentSource(rawModules: readonly unknown[]): ContentSource {
  const modules = rawModules.map((raw, index) => {
    const result = ModuleSchema.safeParse(raw);
    if (!result.success) {
      throw new Error(`Invalid module at index ${index}:\n${result.error.message}`);
    }
    return result.data;
  });

  const byId = new Map<string, Module>(modules.map((module) => [module.id, module]));
  if (byId.size !== modules.length) throw new Error("Duplicate module ids in content");

  return {
    listModules: async () => modules.map((module) => summarizeModule(module)),
    getModule: async (moduleId) => {
      const module = byId.get(moduleId);
      if (!module) throw new ContentNotFoundError("module", moduleId);
      return module;
    },
  };
}
