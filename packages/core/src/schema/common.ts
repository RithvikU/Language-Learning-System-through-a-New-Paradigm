import { z } from "zod";

/** URL- and file-safe identifier: `golf`, `tee-up`, `p1`. */
export const SlugSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "must be a lowercase kebab-case slug");

/** BCP 47 language tag, e.g. `en`, `en-US`, `zh-Hant`. */
export const LanguageTagSchema = z
  .string()
  .regex(/^[a-zA-Z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$/, "must be a BCP 47 language tag");

/**
 * Editorial lifecycle of a piece of content. `draft` content is shown with a
 * badge so the client can tell placeholders apart from reviewed material.
 */
export const ContentStatusSchema = z.enum(["draft", "review", "published"]);
export type ContentStatus = z.infer<typeof ContentStatusSchema>;
