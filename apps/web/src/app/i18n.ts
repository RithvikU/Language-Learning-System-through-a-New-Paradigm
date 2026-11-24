import { create } from "zustand";
import { ZH } from "./i18n-zh.ts";

/** The languages the app is offered in, and can teach. */
export const LANGUAGES = ["en", "zh"] as const;
export type Lang = (typeof LANGUAGES)[number];

/** Each language's name, written in that language: what a learner recognizes. */
export const LANGUAGE_NATIVE_NAME: Record<Lang, string> = { en: "English", zh: "普通话" };

/** Language names as written in the interface language. */
const LANGUAGE_NAME: Record<Lang, Record<Lang, string>> = {
  en: { en: "English", zh: "Mandarin" },
  zh: { en: "英语", zh: "普通话" },
};

/** The module that teaches each language (the same 21 kitchen verbs both ways). */
export const MODULE_FOR: Record<Lang, string> = { en: "kitchen", zh: "kitchen-zh" };

export function isLang(value: unknown): value is Lang {
  return value === "en" || value === "zh";
}

interface LanguageState {
  /** The learner's native language: every button and instruction is in it. */
  ui: Lang;
  /** The language being learned. */
  target: Lang;
  set: (ui: Lang, target: Lang) => void;
}

/** Set from the welcome dialog (and from the saved learner on load). */
export const useLanguage = create<LanguageState>()((set) => ({
  ui: "en",
  target: "en",
  set: (ui, target) => set({ ui, target }),
}));

type Vars = Record<string, string | number>;

/**
 * Interface text in `lang`. Text is written in English in the code and looked
 * up in the Chinese table; anything missing stays English. `{name}` slots are
 * filled from `vars`.
 */
export function translate(lang: Lang, text: string, vars?: Vars): string {
  const template = lang === "zh" ? (ZH[text] ?? text) : text;
  return vars
    ? template.replace(/\{(\w+)\}/g, (m, key: string) => String(vars[key] ?? m))
    : template;
}

/** `t("Start here")`, in the learner's interface language. Re-renders when it changes. */
export function useT() {
  const ui = useLanguage((s) => s.ui);
  return (text: string, vars?: Vars) => translate(ui, text, vars);
}

/** The name of `lang`, in the interface language. */
export function useLanguageName() {
  const ui = useLanguage((s) => s.ui);
  return (lang: Lang) => LANGUAGE_NAME[ui][lang];
}

/** Outside React (stores, plain functions): the current interface language. */
export function t(text: string, vars?: Vars) {
  return translate(useLanguage.getState().ui, text, vars);
}

/** The language a module's translations are in: the learner's own (Chinese for the English kitchen). */
export function translationLanguage(module: {
  items: readonly { translation?: { language: string } }[];
}): Lang {
  const lang = module.items.find((item) => item.translation)?.translation?.language;
  return isLang(lang) ? lang : "zh";
}
