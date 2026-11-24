import { t, translationLanguage, useLanguageName } from "@/app/i18n.ts";
import { type ActivityLog, type Module, type QuestionOutcome, quiz } from "@mh/core";
import { Button } from "@mh/ui/components/button";
import { Kbd } from "@mh/ui/components/kbd";
import { Progress } from "@mh/ui/components/progress";
import { cn } from "@mh/ui/lib/utils";
import { CheckIcon, FlameIcon, RotateCcwIcon, XIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { newId } from "@/app/activity-log.ts";
import { Instruction } from "@/components/instruction.tsx";
import { cheerRight, completeStage } from "@/features/modules/progress.ts";

/** How long a right answer stays green before the next word appears. */
const ADVANCE_MS = 900;

interface Run {
  id: string;
  questions: quiz.QuizQuestion[];
  startedAt: number;
}

/**
 * Stage 2 — the learner sees an English word and picks its Chinese
 * translation from three options. Three wrong picks in a round reshuffle and
 * restart the round (matching Stages 4 and 5), so the learner cannot advance
 * with many errors. Every click is logged.
 */
export function QuizView({ module, activity }: { module: Module; activity: ActivityLog }) {
  const languageName = useLanguageName();
  const answerLanguage = translationLanguage(module);
  const newRun = useCallback(
    (): Run => ({
      id: newId(),
      questions: quiz.buildQuiz(module.items),
      startedAt: Date.now(),
    }),
    [module.items],
  );
  const [run, setRun] = useState(newRun);
  const [index, setIndex] = useState(0);
  const [tried, setTried] = useState<string[]>([]);
  const [outcomes, setOutcomes] = useState<QuestionOutcome[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [tryNumber, setTryNumber] = useState(1);
  const [restarted, setRestarted] = useState(false);
  /** Running score for this run. */
  const [tally, setTally] = useState({ answered: 0, firstTry: 0, streak: 0 });
  /** When the current question appeared; set by the effect below. */
  const shownAt = useRef(0);

  const question = run.questions[index];
  const solved = question ? tried.includes(question.itemId) : false;
  const finished = index >= run.questions.length;

  // Answering the whole round within the mistake limit finishes Stage 2.
  useEffect(() => {
    if (finished) completeStage(module.id, 2);
  }, [finished, module.id]);

  useEffect(() => {
    activity.record({
      type: "quiz_started",
      moduleId: module.id,
      quizId: run.id,
      questionCount: run.questions.length,
    });
  }, [activity, module.id, run]);

  useEffect(() => {
    shownAt.current = Date.now();
  }, [index, run]);

  const choose = useCallback(
    (optionItemId: string) => {
      if (!question || solved || tried.includes(optionItemId)) return;
      const attempts = [...tried, optionItemId];
      const correct = optionItemId === question.itemId;
      setRestarted(false);
      activity.record({
        type: "quiz_answer",
        moduleId: module.id,
        quizId: run.id,
        itemId: question.itemId,
        chosenItemId: optionItemId,
        correct,
        attempt: attempts.length,
        msSinceShown: Date.now() - shownAt.current,
      });
      if (correct) {
        setTried(attempts);
        cheerRight(attempts.length);
        setOutcomes((prev) => [...prev, { itemId: question.itemId, attempts }]);
        const first = attempts.length === 1;
        setTally((prev) => ({
          answered: prev.answered + 1,
          firstTry: prev.firstTry + (first ? 1 : 0),
          streak: first ? prev.streak + 1 : 0,
        }));
        return;
      }

      const nextMistakes = mistakes + 1;
      if (quiz.tooManyMistakes(nextMistakes)) {
        activity.record({
          type: "quiz_restart",
          moduleId: module.id,
          quizId: run.id,
          mistakes: nextMistakes,
          tryNumber,
        });
        setRun(newRun());
        setIndex(0);
        setTried([]);
        setOutcomes([]);
        setMistakes(0);
        setTryNumber((n) => n + 1);
        setRestarted(true);
        setTally({ answered: 0, firstTry: 0, streak: 0 });
        return;
      }

      setMistakes(nextMistakes);
      setTried(attempts);
    },
    [activity, mistakes, module.id, newRun, question, run.id, solved, tried, tryNumber],
  );

  // After a right answer, pause briefly on the green option, then move on.
  useEffect(() => {
    if (!solved) return;
    const timer = setTimeout(() => {
      setIndex((i) => i + 1);
      setTried([]);
    }, ADVANCE_MS);
    return () => clearTimeout(timer);
  }, [solved]);

  // Log the summary once, when the last question is answered.
  const score = useMemo(() => quiz.scoreQuiz(outcomes), [outcomes]);
  const loggedFinish = useRef<string | null>(null);
  useEffect(() => {
    if (!finished || loggedFinish.current === run.id) return;
    loggedFinish.current = run.id;
    activity.record({
      type: "quiz_finished",
      moduleId: module.id,
      quizId: run.id,
      total: score.total,
      firstTry: score.firstTry,
      durationMs: Date.now() - run.startedAt,
    });
  }, [activity, finished, module.id, run, score]);

  // Number keys 1–3 pick an option.
  useEffect(() => {
    if (!question) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const option = question.options[Number(event.key) - 1];
      if (option) choose(option.itemId);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [choose, question]);

  const restart = () => {
    setRun(newRun());
    setIndex(0);
    setTried([]);
    setOutcomes([]);
    setMistakes(0);
    setTryNumber(1);
    setRestarted(false);
    setTally({ answered: 0, firstTry: 0, streak: 0 });
  };

  if (finished) {
    const lemma = (id: string) => module.items.find((item) => item.id === id);
    return (
      <section className="mx-auto flex max-w-xl flex-col items-center gap-6 py-6 text-center">
        {score.total === 1 ? (
          <p className="text-3xl font-semibold">
            {score.firstTry === 1 ? t("Right on the first try!") : t("Got it!")}
          </p>
        ) : (
          <>
            <p className="text-6xl font-semibold tabular-nums">
              {score.firstTry}
              <span className="text-muted-foreground">/{score.total}</span>
            </p>
            <p className="text-muted-foreground">{t("right on the first try")}</p>
          </>
        )}
        {score.missed.length > 0 && (
          <div className="w-full rounded-2xl border bg-card p-4 text-left">
            <p className="mb-3 text-sm font-medium">{t("Worth another look")}</p>
            <ul className="flex flex-col divide-y">
              {score.missed.map((id) => {
                const item = lemma(id);
                return (
                  <li key={id} className="flex items-baseline justify-between gap-4 py-2">
                    <span className="whitespace-nowrap">{item?.lemma}</span>
                    <span className="text-right whitespace-nowrap">
                      <span className="text-lg">{item?.translation?.text}</span>{" "}
                      <span className="text-sm text-muted-foreground">
                        {item?.translation?.romanization}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        <Button size="lg" onClick={restart}>
          <RotateCcwIcon data-icon="inline-start" />
          {score.total === 1 ? t("Another word") : t("Try again")}
        </Button>
      </section>
    );
  }

  if (!question) return null;
  const promptRomanization = module.items.find((item) => item.id === question.itemId)?.romanization;

  return (
    <section className="mx-auto flex max-w-2xl flex-col gap-5">
      {/* Status bar: word counter, mistake dots, streak, and progress bar. */}
      <div className="flex flex-col gap-3 rounded-2xl border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-sm">
            {run.questions.length > 1 && (
              <span
                className="text-base font-semibold whitespace-nowrap tabular-nums"
                aria-label={t("Word {a} of {b}", { a: index + 1, b: run.questions.length })}
              >
                {index + 1}/{run.questions.length}
              </span>
            )}
            {tally.answered > 0 && (
              <span className="rounded-full border bg-muted/60 px-2.5 py-0.5 text-xs font-medium">
                {t("Score")}{" "}
                <span className="font-semibold tabular-nums">
                  {tally.firstTry}/{tally.answered}
                </span>
              </span>
            )}
            {tally.streak >= 2 && (
              <span className="flex items-center gap-1 rounded-full bg-module-soft px-2.5 py-0.5 text-xs font-semibold text-module-foreground">
                <FlameIcon className="size-3.5" />
                {t("{n} in a row", { n: tally.streak })}
              </span>
            )}
          </div>
          <span
            className="flex items-center gap-2 text-sm text-muted-foreground"
            aria-label={t("{a} of {b} mistakes; the last one restarts the round", {
              a: mistakes,
              b: quiz.MISTAKE_LIMIT,
            })}
          >
            {t("Mistakes")}
            <span className="flex gap-1">
              {Array.from({ length: quiz.MISTAKE_LIMIT }, (_, i) => (
                <span
                  key={i}
                  className={cn(
                    "size-2.5 rounded-full border",
                    i < mistakes
                      ? "border-destructive bg-destructive"
                      : "border-muted-foreground/40",
                  )}
                />
              ))}
            </span>
          </span>
        </div>
        {run.questions.length > 1 && (
          <Progress value={(index / run.questions.length) * 100} aria-label={t("Words answered")} />
        )}
      </div>

      <Instruction alert={restarted}>
        {restarted
          ? t("That was {n} mistakes, so this round started again.", { n: quiz.MISTAKE_LIMIT })
          : t("Pick the {language} for this word.", { language: languageName(answerLanguage) })}
      </Instruction>

      <div className="flex flex-col items-center py-2 text-center">
        <h2
          lang={module.targetLanguage}
          className="text-5xl font-semibold tracking-tight sm:text-6xl"
        >
          {question.prompt}
        </h2>
        {promptRomanization && (
          <p className="mt-2 text-lg text-muted-foreground">{promptRomanization}</p>
        )}
      </div>

      <ul className="grid gap-3 sm:grid-cols-3" aria-live="polite">
        {question.options.map((option, i) => {
          const isRight = option.itemId === question.itemId;
          const wasTried = tried.includes(option.itemId);
          const state = wasTried ? (isRight ? "right" : "wrong") : "idle";
          return (
            <li key={option.itemId}>
              <button
                type="button"
                lang={answerLanguage}
                disabled={state === "wrong" || solved}
                onClick={() => choose(option.itemId)}
                aria-label={`${option.text} ${option.romanization ?? ""}`}
                className={cn(
                  "relative flex h-full w-full flex-col items-center gap-1 rounded-2xl border bg-card px-4 py-6 transition-[border-color,background-color,translate,opacity] duration-200 outline-none",
                  "focus-visible:ring-3 focus-visible:ring-ring/50",
                  state === "idle" &&
                    !solved &&
                    "hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md",
                  state === "right" && "border-emerald-500 bg-emerald-500/12",
                  state === "wrong" && "border-destructive/60 bg-destructive/10 opacity-70",
                  solved && state === "idle" && "opacity-40",
                )}
              >
                <Kbd className="absolute top-2 left-2 opacity-60">{i + 1}</Kbd>
                {state === "right" && (
                  <CheckIcon className="absolute top-2 right-2 size-4 text-emerald-500" />
                )}
                {state === "wrong" && (
                  <XIcon className="absolute top-2 right-2 size-4 text-destructive" />
                )}
                <span className="text-3xl sm:text-4xl">{option.text}</span>
                {option.romanization && (
                  <span className="text-sm text-muted-foreground">{option.romanization}</span>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      <p className="h-5 text-center text-sm text-muted-foreground">
        {solved ? t("Correct!") : tried.length > 0 ? t("Not quite — try another one.") : ""}
      </p>
    </section>
  );
}
