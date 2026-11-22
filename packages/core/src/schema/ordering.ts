import { z } from "zod";

/**
 * Level 4 — choose the verb, then put the steps in order.
 *
 * A step is written as one line, with each missing verb in brackets and the
 * right choice marked with `*`:
 *
 *     "Let's [scrape|*make|close] a milkshake"
 *     "[Push|*Cut|Drink] and [close|mix|*peel] some fruit"
 *
 * Steps are listed in a canonical order; optional `rules` (`[before, after]`
 * 1-based step positions) allow any logically valid ordering where each
 * prerequisite comes before its dependent step.
 */

export type StepPart =
  | { kind: "text"; text: string }
  | { kind: "blank"; choices: string[]; answer: string };

const BLANK = /\[([^\]]*)\]/g;

/** Splits a step line into text and blanks. Throws with a readable message on bad input. */
export function parseStep(line: string): StepPart[] {
  const parts: StepPart[] = [];
  let last = 0;
  for (const match of line.matchAll(BLANK)) {
    if (match.index > last) parts.push({ kind: "text", text: line.slice(last, match.index) });
    const raw = match[1]!.split("|").map((choice) => choice.trim());
    const marked = raw.filter((choice) => choice.startsWith("*"));
    if (marked.length !== 1) {
      throw new Error(`"${match[0]}" must mark exactly one choice with *`);
    }
    const choices = raw.map((choice) => choice.replace(/^\*/, ""));
    if (choices.length < 2 || choices.some((choice) => !choice)) {
      throw new Error(`"${match[0]}" needs at least two non-empty choices`);
    }
    if (new Set(choices).size !== choices.length) {
      throw new Error(`"${match[0]}" repeats a choice`);
    }
    parts.push({ kind: "blank", choices, answer: marked[0]!.slice(1) });
    last = match.index + match[0].length;
  }
  if (last < line.length) parts.push({ kind: "text", text: line.slice(last) });
  if (!parts.some((part) => part.kind === "blank")) {
    throw new Error(`"${line}" has no [choices] to fill in`);
  }
  const leftover = parts.flatMap((part) => (part.kind === "text" ? [part.text] : [])).join("");
  if (/[[\]]/.test(leftover)) {
    throw new Error(`"${line}" has an unmatched bracket`);
  }
  return parts;
}

const StepLineSchema = z.string().superRefine((line, ctx) => {
  try {
    parseStep(line);
  } catch (error) {
    ctx.addIssue({ code: "custom", message: (error as Error).message });
  }
});

export const OrderingRuleSchema = z.tuple([z.number().int().min(1), z.number().int().min(1)]);
export type OrderingRule = z.infer<typeof OrderingRuleSchema>;

export const OrderingSetSchema = z
  .object({
    /** Short id, e.g. "X". */
    id: z.string().min(1),
    /** Friendly title for this part, e.g. "Prep". */
    label: z.string().min(1).optional(),
    /** Step lines in canonical order. */
    steps: z.array(StepLineSchema).min(2),
    /**
     * Optional precedence rules `[beforePos, afterPos]` (1-based indices into
     * `steps`). When present, any ordering satisfying every rule is accepted.
     */
    rules: z.array(OrderingRuleSchema).optional(),
  })
  .superRefine((set, ctx) => {
    const n = set.steps.length;
    set.rules?.forEach(([before, after], i) => {
      if (before > n || after > n || before === after) {
        ctx.addIssue({
          code: "custom",
          path: ["rules", i],
          message: `invalid precedence rule [${before}, ${after}] for ${n} steps`,
        });
      }
    });
  });
export type OrderingSet = z.infer<typeof OrderingSetSchema>;

export const OrderingSchema = z.object({
  /** Short instruction, e.g. "Make a milkshake". */
  title: z.string().min(1).optional(),
  sets: z.array(OrderingSetSchema).min(1),
});
export type Ordering = z.infer<typeof OrderingSchema>;
