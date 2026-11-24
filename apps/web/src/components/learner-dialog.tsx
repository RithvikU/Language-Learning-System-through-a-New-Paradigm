import { Button } from "@mh/ui/components/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@mh/ui/components/dialog";
import { cn } from "@mh/ui/lib/utils";
import { ArrowRightIcon } from "lucide-react";
import { useId, useState } from "react";
import { LEVELS, loadLearner, previousLearner, saveLearner, type Level } from "@/app/analytics.ts";
import { newId } from "@/app/activity-log.ts";
import { LANGUAGE_NATIVE_NAME, LANGUAGES, translate, useLanguage, type Lang } from "@/app/i18n.ts";
import { Wolf } from "@/features/celebrate/mascot.tsx";

export const LEVEL_LABELS: Record<Level, string> = {
  none: "None",
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

export const fieldClass =
  "h-10 rounded-xl border bg-background px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

export function Choice({
  selected,
  disabled,
  onClick,
  children,
  lang,
}: {
  selected: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
  lang?: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      lang={lang}
      aria-checked={selected}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "h-10 rounded-xl border text-sm font-bold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-40",
        selected
          ? "border-primary bg-primary text-primary-foreground"
          : "bg-background hover:bg-muted",
      )}
    >
      {children}
    </button>
  );
}

/**
 * First visit: the learner's native language (which sets the language of the
 * whole interface), the language they want to learn, a nickname, and their
 * level in that language, so their activity can be told apart in the test data.
 */
export function LearnerDialog() {
  const [open, setOpen] = useState(() => loadLearner() === null);
  const [native, setNative] = useState<Lang | null>(null);
  const [target, setTarget] = useState<Lang | null>(null);
  // Someone from an older version keeps their ID and nickname.
  const [previous] = useState(previousLearner);
  const [nickname, setNickname] = useState(previous?.nickname ?? "");
  const [level, setLevel] = useState<Level | null>(null);
  const nicknameId = useId();
  const nativeId = useId();
  const targetId = useId();
  const levelId = useId();

  // The dialog switches language as soon as the learner picks theirs.
  const ui: Lang = native ?? "en";
  const t = (text: string, vars?: Record<string, string | number>) => translate(ui, text, vars);
  const name = (lang: Lang) => translate(ui, lang === "en" ? "English" : "Mandarin");

  const ready =
    native !== null &&
    target !== null &&
    target !== native &&
    nickname.trim() !== "" &&
    level !== null;

  const pickNative = (lang: Lang) => {
    setNative(lang);
    // Learning your own language makes no sense here: default to the other one.
    if (target === null || target === lang) setTarget(LANGUAGES.find((l) => l !== lang)!);
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    saveLearner({
      id: previous?.id ?? newId(),
      nickname: nickname.trim(),
      nativeLanguage: native === "zh" ? "Mandarin" : "English",
      uiLanguage: native,
      targetLanguage: target,
      level,
    });
    setOpen(false);
    useLanguage.getState().set(native, target);
  };

  return (
    <Dialog open={open} disablePointerDismissal>
      <DialogContent
        showCloseButton={false}
        lang={ui}
        className="max-h-[calc(100svh-2rem)] gap-5 overflow-y-auto rounded-[2rem] p-6 shadow-2xl sm:max-w-md sm:p-7"
      >
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="size-20">
            <Wolf happy />
          </div>
          <DialogTitle className="font-display text-2xl font-extrabold tracking-tight">
            {native ? t("Welcome!") : "Welcome! · 欢迎！"}
          </DialogTitle>
          <DialogDescription className="text-sm font-medium text-muted-foreground">
            {native
              ? t("Tell us a little about yourself before you start.")
              : "Pick your native language. · 请选择你的母语。"}
          </DialogDescription>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <fieldset className="flex flex-col gap-1.5">
            <legend id={nativeId} className="mb-1.5 text-sm font-bold">
              {native ? t("Your native language") : "Your native language · 你的母语"}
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

          {native && (
            <>
              <fieldset className="flex flex-col gap-1.5">
                <legend id={targetId} className="mb-1.5 text-sm font-bold">
                  {t("The language you want to learn")}
                </legend>
                <div
                  role="radiogroup"
                  aria-labelledby={targetId}
                  className="grid grid-cols-2 gap-2"
                >
                  {LANGUAGES.map((lang) => (
                    <Choice
                      key={lang}
                      selected={target === lang}
                      disabled={lang === native}
                      onClick={() => setTarget(lang)}
                    >
                      {name(lang)}
                    </Choice>
                  ))}
                </div>
              </fieldset>

              <div className="flex flex-col gap-1.5">
                <label htmlFor={nicknameId} className="text-sm font-bold">
                  {t("Nickname")}
                </label>
                <input
                  id={nicknameId}
                  type="text"
                  required
                  maxLength={40}
                  autoComplete="off"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder={t("e.g. Sam")}
                  className={fieldClass}
                />
              </div>

              <fieldset className="flex flex-col gap-1.5">
                <legend id={levelId} className="mb-1.5 text-sm font-bold">
                  {t("Your {language} level", { language: name(target ?? "en") })}
                </legend>
                <div role="radiogroup" aria-labelledby={levelId} className="grid grid-cols-2 gap-2">
                  {LEVELS.map((l) => (
                    <Choice key={l} selected={level === l} onClick={() => setLevel(l)}>
                      {t(LEVEL_LABELS[l])}
                    </Choice>
                  ))}
                </div>
              </fieldset>

              <p className="text-xs leading-snug text-muted-foreground">
                {t(
                  "Your answers and on-screen activity are recorded for a class research project.",
                )}
              </p>
            </>
          )}

          <Button
            type="submit"
            size="lg"
            disabled={!ready}
            className="h-11 rounded-full text-base font-bold"
          >
            {native ? t("Start") : "Start · 开始"}
            <ArrowRightIcon data-icon="inline-end" />
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
