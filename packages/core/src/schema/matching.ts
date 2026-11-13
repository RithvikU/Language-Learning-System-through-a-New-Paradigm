import { z } from "zod";
import { SlugSchema } from "./common.ts";

/**
 * Level 3 — matching. Each word is paired with the thing it acts on
 * ("mix" → "it all together"); learners match one group at a time.
 */
export const MatchPairSchema = z.object({
  /** The word (an item id in the same module). */
  itemId: SlugSchema,
  /** What it goes with, shown on the right: "it all together". */
  phrase: z.string().min(1),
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
