import { z } from "zod";
import { SlugSchema } from "./common.ts";

/**
 * Stage 3 — matching. Each word is paired with the thing it acts on
 * ("mix" → "it all together"); learners match one group at a time. The word
 * is in the language being learned and, when a translation is given, the
 * thing it acts on is in the learner's own language ("mix" → "所有材料").
 */
export const MatchPairSchema = z.object({
  /** The word (an item id in the same module). */
  itemId: SlugSchema,
  /** What it goes with, shown on the right: "it all together". */
  phrase: z.string().min(1),
  /** The phrase in the learner's own language, shown in its place: "所有材料". */
  translation: z.string().min(1).optional(),
});
export type MatchPair = z.infer<typeof MatchPairSchema>;

export const MatchGroupSchema = z.object({
  /** Short label shown to learners, e.g. "A". */
  id: z.string().min(1),
  pairs: z.array(MatchPairSchema).min(2),
});
export type MatchGroup = z.infer<typeof MatchGroupSchema>;

export const MatchingSchema = z.object({
  groups: z.array(MatchGroupSchema).min(1),
});
export type Matching = z.infer<typeof MatchingSchema>;
