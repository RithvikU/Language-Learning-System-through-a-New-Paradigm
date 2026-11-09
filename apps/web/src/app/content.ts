import { createBundledContentSource } from "@mh/content";
import type { ContentSource } from "@mh/core";

/**
 * Composition root for content.
 *
 * The rest of the app only knows the `ContentSource` interface. When a
 * backend exists, return an HTTP-backed implementation from here (e.g. based
 * on `import.meta.env.VITE_CONTENT_SOURCE`) and nothing else needs to change.
 */
export function createContentSource(): ContentSource {
  return createBundledContentSource();
}
