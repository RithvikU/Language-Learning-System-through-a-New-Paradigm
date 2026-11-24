import { t } from "@/app/i18n.ts";
import {
  type ActivityLog,
  game,
  type GameChoice,
  type GameMishapKind,
  type Module,
} from "@mh/core";
import { Button } from "@mh/ui/components/button";
import { Progress } from "@mh/ui/components/progress";
import { cn } from "@mh/ui/lib/utils";
import { CheckIcon, RotateCcwIcon, SparklesIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { newId } from "@/app/activity-log.ts";
import { Instruction } from "@/components/instruction.tsx";
import { cheerRight, completeStage } from "@/features/modules/progress.ts";
import { MilkshakeScene } from "./milkshake-scene.tsx";

const SHAKE_MS = 550;
const CELEBRATE_MS = 650;

export function GameView({ module, activity }: { module: Module; activity: ActivityLog }) {
  const deal = useCallback(() => game.buildGameSteps(module.game?.steps ?? []), [module.game]);

  const [sessionGameId, setSessionGameId] = useState(newId);
  const [steps, setSteps] = useState(deal);
  const [stepIndex, setStepIndex] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [triedTexts, setTriedTexts] = useState<string[]>([]);
  const [activeMishap, setActiveMishap] = useState<{
    kind: GameMishapKind;
    caption: string;
  } | null>(null);
  const [shakeChoice, setShakeChoice] = useState<string | null>(null);
  const [celebrating, setCelebrating] = useState(false);

  const runStartedAtRef = useRef(0);
  const stepShownAtRef = useRef(0);

  const currentStep = steps[stepIndex];
  const finished = stepIndex >= steps.length;
  const currentScene = finished ? "served" : game.sceneBeforeStep(steps, stepIndex);

  useEffect(() => {
    const now = Date.now();
    runStartedAtRef.current = now;
    stepShownAtRef.current = now;
    activity.record({
      type: "game_started",
      moduleId: module.id,
      sessionGameId,
      stepCount: steps.length,
      tryNumber: 1,
    });
  }, [activity, module.id, sessionGameId, steps.length]);

  useEffect(() => {
    if (currentStep) {
      stepShownAtRef.current = Date.now();
    }
  }, [currentStep]);

  useEffect(() => {
    if (!finished) return;
    completeStage(module.id, 7);
    activity.record({
      type: "game_finished",
      moduleId: module.id,
      sessionGameId,
      mistakes,
      tries: 1,
      durationMs: Math.max(0, Date.now() - runStartedAtRef.current),
    });
  }, [activity, finished, mistakes, module.id, sessionGameId]);

  useEffect(() => {
    if (!shakeChoice) return;
    const t = setTimeout(() => setShakeChoice(null), SHAKE_MS);
    return () => clearTimeout(t);
  }, [shakeChoice]);

  useEffect(() => {
    if (!celebrating) return;
    const t = setTimeout(() => setCelebrating(false), CELEBRATE_MS);
    return () => clearTimeout(t);
  }, [celebrating]);

  const pickChoice = (choice: GameChoice) => {
    if (!currentStep || triedTexts.includes(choice.text)) return;

    const correct = Boolean(choice.correct);
    const nextMistakes = correct ? mistakes : mistakes + 1;

    activity.record({
      type: "game_step",
      moduleId: module.id,
      sessionGameId,
      stepId: currentStep.id,
      itemId: currentStep.itemId,
      chosen: choice.text,
      correct,
      mistakes: nextMistakes,
      msSinceShown: Math.max(0, Date.now() - stepShownAtRef.current),
    });

    if (correct) {
      const attempt = triedTexts.length + 1;
      cheerRight(attempt);
      setActiveMishap(null);
      setTriedTexts([]);
      setCelebrating(true);
      setStepIndex((i) => i + 1);
      return;
    }

    // Wrong / out-of-order command: play the funny mishap animation without resetting progress!
    setMistakes(nextMistakes);
    setActiveMishap({
      kind: choice.mishap ?? "mess",
      caption: choice.caption ?? t("Wrong step in the sequence — try another command!"),
    });
    setShakeChoice(choice.text);
    setTriedTexts((prev) => [...prev, choice.text]);
  };

  const playAgain = () => {
    setActiveMishap(null);
    setTriedTexts([]);
    setMistakes(0);
    setStepIndex(0);
    setSessionGameId(newId());
    setSteps(deal());
  };

  const progressValue = (stepIndex / Math.max(1, steps.length)) * 100;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      {!finished && (
        <div className="flex flex-col gap-3 rounded-2xl border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-semibold">
              {t("Step {a} of {b}", { a: Math.min(stepIndex + 1, steps.length), b: steps.length })}
            </span>
            <span className="text-xs font-medium text-muted-foreground">
              {t("Follow the highlighted target in the kitchen!")}
            </span>
          </div>
          <Progress value={progressValue} aria-label={t("Milkshake sequence progress")} />
        </div>
      )}

      {/* Animated kitchen counter scene with visual spotlight & trajectory arrows */}
      <MilkshakeScene
        scene={currentScene}
        mishap={activeMishap?.kind ?? null}
        celebrating={celebrating}
      />

      {finished ? (
        <div className="flex flex-col items-center gap-4 rounded-3xl border border-emerald-500/40 bg-emerald-500/10 p-6 text-center">
          <span className="flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-bold tracking-wide text-emerald-800 uppercase dark:text-emerald-200">
            <SparklesIcon className="size-3.5" aria-hidden="true" />
            {t("Milkshake ready!")}
          </span>
          <h2 className="font-display text-3xl font-extrabold">
            {t("Delicious! You made the milkshake in sequence!")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {mistakes === 0
              ? t("Spotless kitchen — zero mishaps!")
              : t("Finished with {n} funny kitchen mishaps along the way.", { n: mistakes })}
          </p>
          <Button size="lg" onClick={playAgain}>
            <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
            {t("Make another milkshake")}
          </Button>
        </div>
      ) : (
        currentStep && (
          <>
            <Instruction alert={activeMishap != null}>
              {activeMishap ? activeMishap.caption : currentStep.prompt}
            </Instruction>

            <div
              className="flex flex-col gap-2.5"
              role="group"
              aria-label={t("What should Chef Koda do in step {n}?", { n: currentStep.number })}
            >
              {currentStep.choices.map((choice) => {
                const isWrong = triedTexts.includes(choice.text);
                return (
                  <button
                    key={choice.text}
                    type="button"
                    disabled={isWrong}
                    onClick={() => pickChoice(choice)}
                    className={cn(
                      "flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border bg-card px-4 py-3 text-left text-base font-bold shadow-xs transition-[border-color,background-color] outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring",
                      !isWrong && "hover:border-primary/70 hover:bg-primary/5",
                      isWrong &&
                        "border-destructive/40 bg-destructive/5 text-muted-foreground line-through opacity-65",
                      shakeChoice === choice.text &&
                        "animate-shake border-destructive bg-destructive/15 motion-reduce:animate-none",
                    )}
                  >
                    <span>{choice.text}</span>
                    {!isWrong && (
                      <CheckIcon
                        className="size-4 shrink-0 text-muted-foreground/30"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </>
        )
      )}
    </div>
  );
}
