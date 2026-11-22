import { type ActivityLog, type Module, type QuestionOutcome, quiz } from "@mh/core";
import { Button } from "@mh/ui/components/button";
import { Kbd } from "@mh/ui/components/kbd";
import { Progress } from "@mh/ui/components/progress";
import { cn } from "@mh/ui/lib/utils";
import { CheckIcon, FlameIcon, RotateCcwIcon, XIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { newId } from "@/app/activity-log.ts";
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
 * translation from three options. A wrong pick is marked and the learner
 * tries again; only the right answer moves on. Every click is logged.
 *
 * One run asks every word once, one at a time in random order, with a
 * counter ("1/21") so the learner knows where they are (Michael, 11/18).
 */
export function QuizView({ module, activity }: { module: Module; activity: ActivityLog }) {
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
  /** Running score for this run. */
  const [tally, setTally] = useState({ answered: 0, firstTry: 0, streak: 0 });
  /** When the current question appeared; set by the effect below. */
  const shownAt = useRef(0);

  const question = run.questions[index];
  const solved = question ? tried.includes(question.itemId) : false;
  const finished = index >= run.questions.length;

  // Answering the whole round finishes Stage 2 and opens the next stage.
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
      setTried(attempts);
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
        cheerRight(attempts.length);
        setOutcomes((prev) => [...prev, { itemId: question.itemId, attempts }]);
        const first = attempts.length === 1;
        setTally((prev) => ({
          answered: prev.answered + 1,
          firstTry: prev.firstTry + (first ? 1 : 0),
          streak: first ? prev.streak + 1 : 0,
        }));
      }
    },
    [activity, module.id, question, run.id, solved, tried],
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
    setTally({ answered: 0, firstTry: 0, streak: 0 });
  };

  const scoreBar = tally.answered > 0 && (
    <div className="flex items-center justify-center gap-3 text-sm" aria-live="polite">
      <span className="rounded-full border bg-card px-3 py-1">
        Score{" "}
        <span className="font-semibold tabular-nums">
          {tally.firstTry}/{tally.answered}
        </span>
      </span>
      {tally.streak >= 2 && (
        <span className="flex items-center gap-1 rounded-full bg-module-soft px-3 py-1 font-medium text-module-foreground">
          <FlameIcon className="size-4" />
          {tally.streak} in a row
        </span>
      )}
    </div>
  );

  if (finished) {
    const lemma = (id: string) => module.items.find((item) => item.id === id);
    return (
      <section className="mx-auto flex max-w-xl flex-col items-center gap-6 py-6 text-center">
        {score.total === 1 ? (
          <p className="text-3xl font-semibold">
            {score.firstTry === 1 ? "Right on the first try!" : "Got it!"}
          </p>
        ) : (
          <>
            <p className="text-6xl font-semibold tabular-nums">
              {score.firstTry}
              <span className="text-muted-foreground">/{score.total}</span>
            </p>
            <p className="text-muted-foreground">right on the first try</p>
          </>
        )}
        {score.missed.length > 0 && (
          <div className="w-full rounded-2xl border bg-card p-4 text-left">
            <p className="mb-3 text-sm font-medium">Worth another look</p>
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
          {score.total === 1 ? "Another word" : "Try again"}
        </Button>
      </section>
    );
  }

  if (!question) return null;

  return (
    <section className="mx-auto flex max-w-2xl flex-col gap-6">
      {scoreBar}
      {/* Where the learner is in the run: word n of all of them. */}
      {run.questions.length > 1 && (
        <div className="flex items-center gap-4">
          <span
            className="text-lg font-semibold whitespace-nowrap tabular-nums"
            aria-label={`Word ${index + 1} of ${run.questions.length}`}
          >
            {index + 1}/{run.questions.length}
          </span>
          <Progress
            value={(index / run.questions.length) * 100}
            className="flex-1"
            aria-label="Words answered"
          />
        </div>
      )}

      <div className="flex flex-col items-center gap-2 py-2 text-center">
        <p className="text-sm text-muted-foreground">Pick the Chinese for</p>
        <h2 className="text-5xl font-semibold tracking-tight sm:text-6xl">{question.prompt}</h2>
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
                lang="zh"
                disabled={state === "wrong" || solved}
                onClick={() => choose(option.itemId)}
                aria-label={`${option.text} ${option.romanization ?? ""}`}
                className={cn(
                  "relative flex h-full w-full flex-col items-center gap-1 rounded-2xl border bg-card px-4 py-6 transition-[border-color,background-color,translate,opacity] duration-200 outline-none",
                  "focus-visible:ring-3 focus-visible:ring-ring/50",
                  state === "idle" &&
                    !solved &&
                    "hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md",
                  state === "right" && "border-emerald-500 bg-emerald-500/10",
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
        {solved ? "Correct!" : tried.length > 0 ? "Not quite — try another one." : ""}
      </p>
    </section>
  );
}
