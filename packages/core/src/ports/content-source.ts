import type { Module, ModuleSummary } from "../schema/module.ts";

/**
 * Where module content (word lists) comes from.
 *
 * The UI depends only on this interface. Today it is backed by JSON bundled
 * with the app (`@mh/content`); later an HTTP adapter can talk to whatever
 * backend we build, without the UI changing.
 */
export interface ContentSource {
  listModules(): Promise<ModuleSummary[]>;
  /** Rejects with {@link ContentNotFoundError} for unknown ids. */
  getModule(moduleId: string): Promise<Module>;
}

export class ContentNotFoundError extends Error {
  override name = "ContentNotFoundError";
  readonly resource: "module" | "item";
  readonly id: string;

  constructor(resource: "module" | "item", id: string) {
    super(`${resource} "${id}" not found`);
    this.resource = resource;
    this.id = id;
  }
}
