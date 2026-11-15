import { z } from "zod";
import { SlugSchema } from "./common.ts";
import { parseStep } from "./ordering.ts";

/**
 * Level 5 — choose the preposition, then match the object.
 *
 * Each verb gets a preposition from a few choices, written like Level 4's
 * blanks with the right one marked `*` ("[*in|around|to]"), and is then
 * matched with the object it acts on ("put in" → "the ice cream"). A verb
 * without `particle` goes straight to matching ("defrost" → "the frozen berries").
 */

/** Parses "[*in|around|to]" into its choices and answer. Throws on bad input. */
export function parseParticle(text: string): { choices: string[]; answer: string } {
  const parts = parseStep(text);
  const blank = parts[0];
  if (parts.length !== 1 || blank?.kind !== "blank") {
    throw new Error(`"${text}" must be a single [choice|*answer|choice]`);
  }
  return { choices: blank.choices, answer: blank.answer };
}

const ParticleSchema = z.string().superRefine((text, ctx) => {
  try {
    parseParticle(text);
  } catch (error) {
    ctx.addIssue({ code: "custom", message: (error as Error).message });
  }
});

export const PhrasalItemSchema = z.object({
  /** The word (an item id in the same module). */
  itemId: SlugSchema,
  /** The verb as shown, when it differs from the word ("plug" for "plug in"). */
  verb: z.string().min(1).optional(),
  /** Preposition choices with the right one marked: "[*in|around|to]". */
  particle: ParticleSchema.optional(),
  /** What it acts on: "the ice cream". */
  object: z.string().min(1),
});
export type PhrasalItem = z.infer<typeof PhrasalItemSchema>;

export const PhrasalGroupSchema = z.object({
  /** Internal label, e.g. "1". */
  id: z.string().min(1),
  items: z.array(PhrasalItemSchema).min(2),
});
export type PhrasalGroup = z.infer<typeof PhrasalGroupSchema>;

export const PhrasalSchema = z.object({
  groups: z.array(PhrasalGroupSchema).min(1),
});
export type Phrasal = z.infer<typeof PhrasalSchema>;
