import { Button } from "@mh/ui/components/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@mh/ui/components/dialog";
import { LanguagesIcon } from "lucide-react";
import { useId, useState } from "react";
import {
  LEVELS,
  loadLearner,
  startNewLearner,
  updateLearnerLanguages,
  type Level,
} from "@/app/analytics.ts";
import {
  LANGUAGE_NATIVE_NAME,
  LANGUAGES,
  translate,
  useLanguage,
  useLanguageName,
  useT,
  type Lang,
} from "@/app/i18n.ts";
import { Choice, LEVEL_LABELS } from "@/components/learner-dialog.tsx";

/**
 * Home: which language is being learned and in which language the app is
 * shown, with a button to change either. Progress is kept per language, so
 * switching back later picks up where the learner left off.
 */
export function LanguageSwitcher() {
  const t = useT();
  const languageName = useLanguageName();
  const ui = useLanguage((s) => s.ui);
  const target = useLanguage((s) => s.target);
  const [open, setOpen] = useState(false);

  // Only someone who has been through the welcome screen has languages to change.
  if (!loadLearner()) return null;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-card px-4 py-3 shadow-sm ring-1 ring-black/8 dark:ring-white/10">
        <span className="flex items-center gap-2 text-sm">
          <LanguagesIcon className="size-4 text-muted-foreground" aria-hidden />
          <span>
            {t("Learning {language}", { language: languageName(target) })}
            <span className="text-muted-foreground">
              {" · "}
              {t("App in {language}", { language: LANGUAGE_NATIVE_NAME[ui] })}
            </span>
          </span>
        </span>
        <span className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            className="rounded-full"
            onClick={() => setOpen(true)}
          >
            {t("Change languages")}
          </Button>
          {/* For shared devices: hand the app to the next learner. */}
          <Button
            variant="ghost"
            size="sm"
            className="rounded-full"
            onClick={() => {
              if (
                window.confirm(
                  t("Start as a new learner? This clears the progress saved on this device."),
                )
              ) {
                startNewLearner();
              }
            }}
          >
            {t("New learner")}
          </Button>
        </span>
      </div>
      {open && <LanguageDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function LanguageDialog({ onClose }: { onClose: () => void }) {
  const current = useLanguage.getState();
  const [native, setNative] = useState<Lang>(current.ui);
  const [target, setTarget] = useState<Lang>(current.target);
  const [level, setLevel] = useState<Level | null>(() => {
    const learner = loadLearner();
    return learner && learner.targetLanguage === current.target ? learner.level : null;
  });
  const nativeId = useId();
  const targetId = useId();
  const levelId = useId();

  // Like the welcome screen, the dialog follows the native language as it is picked.
  const t = (text: string, vars?: Record<string, string | number>) => translate(native, text, vars);
  const name = (lang: Lang) => t(lang === "en" ? "English" : "Mandarin");
  const changed = native !== current.ui || target !== current.target;
  const ready = target !== native && level !== null;

  const pickNative = (lang: Lang) => {
    setNative(lang);
    if (target === lang) pickTarget(LANGUAGES.find((l) => l !== lang)!);
  };
  const pickTarget = (lang: Lang) => {
    // A new language to learn means a new level to give.
    if (lang !== target) setLevel(null);
    setTarget(lang);
  };

  const save = () => {
    if (!ready) return;
    updateLearnerLanguages(native, target, level);
    useLanguage.getState().set(native, target);
    onClose();
  };

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        lang={native}
        className="max-h-[calc(100svh-2rem)] gap-5 overflow-y-auto rounded-[2rem] p-6 shadow-2xl sm:max-w-md sm:p-7"
      >
        <div className="flex flex-col gap-1 text-center">
          <DialogTitle className="font-display text-2xl font-extrabold tracking-tight">
            {t("Change languages")}
          </DialogTitle>
          <DialogDescription className="text-sm font-medium text-muted-foreground">
            {t("Your progress in each language is kept, so you can switch back any time.")}
          </DialogDescription>
        </div>

        <fieldset className="flex flex-col gap-1.5">
          <legend id={nativeId} className="mb-1.5 text-sm font-bold">
            {t("Your native language")}
          </legend>
          <div role="radiogroup" aria-labelledby={nativeId} className="grid grid-cols-2 gap-2">
            {LANGUAGES.map((lang) => (
              <Choice
                key={lang}
                lang={lang}
                selected={native === lang}
                onClick={() => pickNative(lang)}
              >
                {LANGUAGE_NATIVE_NAME[lang]}
              </Choice>
            ))}
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-1.5">
          <legend id={targetId} className="mb-1.5 text-sm font-bold">
            {t("The language you want to learn")}
          </legend>
          <div role="radiogroup" aria-labelledby={targetId} className="grid grid-cols-2 gap-2">
            {LANGUAGES.map((lang) => (
              <Choice
                key={lang}
                selected={target === lang}
                disabled={lang === native}
                onClick={() => pickTarget(lang)}
              >
                {name(lang)}
              </Choice>
            ))}
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-1.5">
          <legend id={levelId} className="mb-1.5 text-sm font-bold">
            {t("Your {language} level", { language: name(target) })}
          </legend>
          <div role="radiogroup" aria-labelledby={levelId} className="grid grid-cols-2 gap-2">
            {LEVELS.map((l) => (
              <Choice key={l} selected={level === l} onClick={() => setLevel(l)}>
                {t(LEVEL_LABELS[l])}
              </Choice>
            ))}
          </div>
        </fieldset>

        <div className="grid grid-cols-2 gap-3">
          <Button variant="secondary" size="lg" className="h-11 rounded-full" onClick={onClose}>
            {t("Cancel")}
          </Button>
          <Button
            size="lg"
            className="h-11 rounded-full font-bold"
            disabled={!ready || (!changed && level === loadLearner()?.level)}
            onClick={save}
          >
            {t("Save")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
