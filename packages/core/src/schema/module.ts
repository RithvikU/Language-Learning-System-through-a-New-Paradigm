import { z } from "zod";
import { LanguageTagSchema, SlugSchema } from "./common.ts";
import { LexicalItemSchema } from "./lexicon.ts";
import { MatchingSchema } from "./matching.ts";
import { OrderingSchema } from "./ordering.ts";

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
    /** Level 3: words paired with what they act on, in groups. */
    matching: MatchingSchema.optional(),
    /** Level 4: pick the verbs, then put the steps in order. */
    ordering: OrderingSchema.optional(),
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

    // Every match must point at a real word, each word is matched once, and
    // phrases differ within a group so each match has exactly one answer.
    const matched = new Set<string>();
    module.matching?.groups.forEach((group, g) => {
      const phrases = new Set<string>();
      group.pairs.forEach((pair, p) => {
        const path = ["matching", "groups", g, "pairs", p];
        if (!seen.has(pair.itemId)) {
          ctx.addIssue({
            code: "custom",
            path: [...path, "itemId"],
            message: `unknown item "${pair.itemId}"`,
          });
        }
        if (matched.has(pair.itemId)) {
          ctx.addIssue({
            code: "custom",
            path: [...path, "itemId"],
            message: `"${pair.itemId}" is matched twice`,
          });
        }
        if (phrases.has(pair.phrase)) {
          ctx.addIssue({
            code: "custom",
            path: [...path, "phrase"],
            message: `phrase "${pair.phrase}" repeats in group ${group.id}`,
          });
        }
        matched.add(pair.itemId);
        phrases.add(pair.phrase);
      });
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
