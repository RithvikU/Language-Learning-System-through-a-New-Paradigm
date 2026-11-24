import { z } from "zod";
import { LanguageTagSchema, SlugSchema } from "./common.ts";
import { DiagramSpecSchema } from "./diagram.ts";

export const PartOfSpeechSchema = z.enum(["verb", "noun", "adjective", "adverb", "phrase"]);
export type PartOfSpeech = z.infer<typeof PartOfSpeechSchema>;

/** An alternative form of the same item, e.g. "air shot" for "whiff". */
export const VariantSchema = z.object({
  form: z.string().min(1),
  /** Why the variant exists: register, region, … Free text for now. */
  label: z.string().optional(),
});
export type Variant = z.infer<typeof VariantSchema>;

/**
 * The item in the language being learned, e.g. 拧开 / nǐng kāi for "unscrew".
 * `romanization` is how to say it in Latin letters (pinyin for Chinese).
 */
export const TranslationSchema = z.object({
  /** Language of `text`, e.g. "zh". */
  language: LanguageTagSchema,
  text: z.string().min(1),
  romanization: z.string().min(1).optional(),
});
export type Translation = z.infer<typeof TranslationSchema>;

/**
 * One thing a learner is taught: a word or phrase plus how to understand it.
 * Ids are unique within their module; use {@link itemKey} for a global key.
 */
export const LexicalItemSchema = z.object({
  id: SlugSchema,
  /** Citation form, as it should be displayed: "tee up", "swing". */
  lemma: z.string().min(1),
  /** How to read the lemma when its script isn't Latin, e.g. pinyin "dǎ kāi" for 打开. */
  romanization: z.string().min(1).optional(),
  partOfSpeech: PartOfSpeechSchema,
  variants: z.array(VariantSchema).default([]),
  /** Omitted until the client supplies one; learners then see only the diagram. */
  definition: z.string().min(1).optional(),
  diagram: DiagramSpecSchema.optional(),
  /** The word in the language being learned; needed for quizzes. */
  translation: TranslationSchema.optional(),
  /** Editorial notes for authors/reviewers. Never shown to learners. */
  notes: z.string().optional(),
});
export type LexicalItem = z.infer<typeof LexicalItemSchema>;
export type LexicalItemInput = z.input<typeof LexicalItemSchema>;

export const itemKey = (moduleId: string, itemId: string) => `${moduleId}/${itemId}`;
