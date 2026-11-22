import { z } from "zod";
import { parseParticle } from "./phrasal.ts";

/**
 * Level 6 — partner Q&A ("Ask your partner, then swap over").
 *
 * Two learners connect over voice: in each round one learner sees the
 * questions and speaks them aloud, while the other sees only the three
 * options for each question (marked with `*` on the right one, like Level 5's
 * prepositions: "[*You peel it|You pour it|You open it]"). In the next round
 * they swap roles.
 */

const OptionsBracketSchema = z.string().superRefine((text, ctx) => {
  try {
    const parsed = parseParticle(text);
    if (parsed.choices.length < 2) {
      ctx.addIssue({ code: "custom", message: `"${text}" needs at least two choices` });
    }
  } catch (error) {
    ctx.addIssue({ code: "custom", message: (error as Error).message });
  }
});

export const PartnerRoleSchema = z.enum(["A", "B"]);
export type PartnerRole = z.infer<typeof PartnerRoleSchema>;

export const InteractiveTurnSchema = z.object({
  /** Question spoken aloud by the asker: "What do you do to fruit?". */
  question: z.string().min(1),
  /** Choices shown to the responder, with the right one marked `*`. */
  options: OptionsBracketSchema,
});
export type InteractiveTurn = z.infer<typeof InteractiveTurnSchema>;

export const InteractiveRoundSchema = z.object({
  /** Round label, e.g. "1" (Student A asks) or "2" (Student B asks). */
  id: z.string().min(1),
  /** Which partner reads the questions aloud in this round. */
  asker: PartnerRoleSchema,
  turns: z.array(InteractiveTurnSchema).min(1),
});
export type InteractiveRound = z.infer<typeof InteractiveRoundSchema>;

export const InteractiveSchema = z.object({
  rounds: z.array(InteractiveRoundSchema).min(1),
});
export type Interactive = z.infer<typeof InteractiveSchema>;
