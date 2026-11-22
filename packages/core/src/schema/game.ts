import { z } from "zod";
import { SlugSchema } from "./common.ts";

/**
 * Level 7 — sequential milkshake-making game.
 *
 * The learner instructs the kitchen character step by step ("Defrost the ice
 * cream", "Close the blender lid", "Push the blend button"). Picking an
 * out-of-order action triggers a visual mishap (e.g. blending before closing
 * the lid splatters milkshake everywhere); three mistakes restart the sequence.
 */

export const GameSceneStateSchema = z.enum([
  "start",
  "defrosted",
  "fruit-prepped",
  "tub-opened",
  "ice-cream-in",
  "milk-in",
  "sugar-in",
  "lid-closed",
  "plugged-in",
  "blended",
  "served",
]);
export type GameSceneState = z.infer<typeof GameSceneStateSchema>;

export const GameMishapKindSchema = z.enum(["splat", "frozen", "unplugged", "closed-tub", "mess"]);
export type GameMishapKind = z.infer<typeof GameMishapKindSchema>;

export const GameChoiceSchema = z
  .object({
    text: z.string().min(1),
    correct: z.boolean().optional(),
    mishap: GameMishapKindSchema.optional(),
    caption: z.string().min(1).optional(),
  })
  .superRefine((choice, ctx) => {
    if (!choice.correct && !choice.mishap) {
      ctx.addIssue({
        code: "custom",
        path: ["mishap"],
        message: `wrong choice "${choice.text}" needs a mishap kind`,
      });
    }
    if (!choice.correct && !choice.caption) {
      ctx.addIssue({
        code: "custom",
        path: ["caption"],
        message: `wrong choice "${choice.text}" needs a mishap caption`,
      });
    }
  });
export type GameChoice = z.infer<typeof GameChoiceSchema>;

export const GameStepSchema = z
  .object({
    id: z.string().min(1),
    /** Primary verb practised in this step (must exist in module.items). */
    itemId: SlugSchema,
    /** Situation shown above the choices. */
    prompt: z.string().min(1),
    /** Kitchen scene state reached once this step is completed. */
    scene: GameSceneStateSchema,
    choices: z.array(GameChoiceSchema).min(2),
  })
  .superRefine((step, ctx) => {
    const rightCount = step.choices.filter((c) => c.correct).length;
    if (rightCount !== 1) {
      ctx.addIssue({
        code: "custom",
        path: ["choices"],
        message: `step "${step.id}" must have exactly 1 correct choice (got ${rightCount})`,
      });
    }
  });
export type GameStep = z.infer<typeof GameStepSchema>;

export const GameSchema = z.object({
  title: z.string().min(1),
  steps: z.array(GameStepSchema).min(1),
});
export type Game = z.infer<typeof GameSchema>;
