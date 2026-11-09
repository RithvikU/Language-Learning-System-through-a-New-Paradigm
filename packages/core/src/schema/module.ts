import { z } from "zod";
import { LanguageTagSchema, SlugSchema } from "./common.ts";
import { LexicalItemSchema } from "./lexicon.ts";

/**
 * A module: one topic's word list (e.g. the 20 golf verbs), in presentation
 * order. Deliberately minimal until the client describes how modules fit
 * into a larger structure.
 */
export const ModuleSchema = z
  .object({
    id: SlugSchema,
    title: z.string().min(1),
    /** Language being taught. */
    targetLanguage: LanguageTagSchema,
    appearance: z
      .object({
        /** OKLCH hue (0–360) used to tint the module's UI and diagrams. */
        hue: z.number().min(0).max(360),
      })
      .default({ hue: 250 }),
    items: z.array(LexicalItemSchema).min(1),
  })
  .superRefine((module, ctx) => {
    const seen = new Set<string>();
    module.items.forEach((item, index) => {
      if (seen.has(item.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["items", index, "id"],
          message: `duplicate id "${item.id}"`,
        });
      }
      seen.add(item.id);
    });
  });

export type Module = z.infer<typeof ModuleSchema>;
export type ModuleInput = z.input<typeof ModuleSchema>;

/** Listing shape, so a listing doesn't need every item. */
export type ModuleSummary = Pick<Module, "id" | "title" | "targetLanguage"> & {
  itemCount: number;
};

export function summarizeModule(module: Module): ModuleSummary {
  return {
    id: module.id,
    title: module.title,
    targetLanguage: module.targetLanguage,
    itemCount: module.items.length,
  };
}

export function parseModule(input: unknown): Module {
  return ModuleSchema.parse(input);
}
