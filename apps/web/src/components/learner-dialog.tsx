import { Button } from "@mh/ui/components/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@mh/ui/components/dialog";
import { cn } from "@mh/ui/lib/utils";
import { ArrowRightIcon } from "lucide-react";
import { useId, useState } from "react";
import { ENGLISH_LEVELS, loadLearner, saveLearner, type EnglishLevel } from "@/app/analytics.ts";
import { newId } from "@/app/activity-log.ts";
import { Wolf } from "@/features/celebrate/mascot.tsx";

const LEVEL_LABELS: Record<EnglishLevel, string> = {
  none: "None",
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

const fieldClass =
  "h-10 rounded-xl border bg-background px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

/**
 * First visit: asks the learner for a nickname, their native language and
 * their English level, so their activity can be told apart in the test data.
 */
export function LearnerDialog() {
  const [open, setOpen] = useState(() => loadLearner() === null);
  const [nickname, setNickname] = useState("");
  const [nativeLanguage, setNativeLanguage] = useState("");
  const [englishLevel, setEnglishLevel] = useState<EnglishLevel | null>(null);
  const nicknameId = useId();
  const languageId = useId();
  const levelId = useId();

  const ready = nickname.trim() !== "" && nativeLanguage.trim() !== "" && englishLevel !== null;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    saveLearner({
      id: newId(),
      nickname: nickname.trim(),
      nativeLanguage: nativeLanguage.trim(),
      englishLevel,
    });
    setOpen(false);
  };

  return (
    <Dialog open={open} disablePointerDismissal>
      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100svh-2rem)] gap-5 overflow-y-auto rounded-[2rem] p-6 shadow-2xl sm:max-w-md sm:p-7"
      >
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="size-20">
            <Wolf happy />
          </div>
          <DialogTitle className="font-display text-2xl font-extrabold tracking-tight">
            Welcome!
          </DialogTitle>
          <DialogDescription className="text-sm font-medium text-muted-foreground">
            Tell us a little about yourself before you start.
          </DialogDescription>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={nicknameId} className="text-sm font-bold">
              Nickname
            </label>
            <input
              id={nicknameId}
              type="text"
              required
              maxLength={40}
              autoComplete="off"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="e.g. Sam"
              className={fieldClass}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor={languageId} className="text-sm font-bold">
              Native language
            </label>
            <input
              id={languageId}
              type="text"
              required
              maxLength={40}
              value={nativeLanguage}
              onChange={(e) => setNativeLanguage(e.target.value)}
              placeholder="e.g. Mandarin"
              className={fieldClass}
            />
          </div>

          <fieldset className="flex flex-col gap-1.5">
            <legend id={levelId} className="mb-1.5 text-sm font-bold">
              Your English level
            </legend>
            <div role="radiogroup" aria-labelledby={levelId} className="grid grid-cols-2 gap-2">
              {ENGLISH_LEVELS.map((level) => (
                <button
                  key={level}
                  type="button"
                  role="radio"
                  aria-checked={englishLevel === level}
                  onClick={() => setEnglishLevel(level)}
                  className={cn(
                    "h-10 rounded-xl border text-sm font-bold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    englishLevel === level
                      ? "border-primary bg-primary text-primary-foreground"
                      : "bg-background hover:bg-muted",
                  )}
                >
                  {LEVEL_LABELS[level]}
                </button>
              ))}
            </div>
          </fieldset>

          <p className="text-xs leading-snug text-muted-foreground">
            Your answers and on-screen activity are recorded for a class research project.
          </p>

          <Button
            type="submit"
            size="lg"
            disabled={!ready}
            className="h-11 rounded-full text-base font-bold"
          >
            Start
            <ArrowRightIcon data-icon="inline-end" />
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
