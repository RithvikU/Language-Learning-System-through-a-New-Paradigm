import { type ActivityLog, type Module, type RoundScore, matching } from "@mh/core";
import { Diagram } from "@mh/diagrams";
import { Button } from "@mh/ui/components/button";
import { Progress } from "@mh/ui/components/progress";
import { cn } from "@mh/ui/lib/utils";
import { ArrowRightIcon, CheckIcon, RotateCcwIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { newId } from "@/app/activity-log.ts";
import { Instruction } from "@/components/instruction.tsx";
import { cheerRight, completeStage } from "@/features/modules/progress.ts";

/** How long a wrong pair stays red before the cards reset. */
const WRONG_FLASH_MS = 700;

type Pick = { side: "word" | "phrase"; itemId: string };

/**
 * Level 3 — match each word with what it acts on, one round (group) at a time.
 *
 * Tap a word, then a phrase (or the other way round). A right pair locks in
 * and the phrase takes the word's number, like filling the blank on a
 * worksheet; a wrong pair flashes red. Every try is logged.
 */
export function MatchView({ module, activity }: { module: Module; activity: ActivityLog }) {
  const build = useCallback(
    () => matching.buildRounds(module.matching?.groups ?? [], module.items),
    [module.matching, module.items],
  );

  const [sessionMatchId, setSessionMatchId] = useState(newId);
  const [rounds, setRounds] = useState(build);
  const [index, setIndex] = useState(0);
  const [matched, setMatched] = useState<string[]>([]);
  const [picked, setPicked] = useState<Pick | null>(null);
  const [wrong, setWrong] = useState<{ word: string; phrase: string } | null>(null);
  const [tries, setTries] = useState<Record<string, number>>({});
  const [misses, setMisses] = useState<Record<string, number>>({});
  const [scores, setScores] = useState<RoundScore[]>([]);
  const shownAt = useRef(0);

  const round = rounds[index];
  const roundDone = round ? matched.length === round.words.length : false;
  const finished = index >= rounds.length;

  // Matching every group finishes Stage 3 and opens the next stage.
  useEffect(() => {
    if (finished) completeStage(module.id, 3);
  }, [finished, module.id]);

  // A new group appears: start its clock and log it.
  useEffect(() => {
    if (!round) return;
    shownAt.current = Date.now();
    activity.record({
      type: "match_started",
      moduleId: module.id,
      sessionMatchId,
      groupId: round.groupId,
      pairCount: round.words.length,
    });
  }, [activity, module.id, round, sessionMatchId]);

  // The last pair of a group is matched: score and log the group once.
  const loggedRound = useRef<string | null>(null);
  useEffect(() => {
    if (!round || !roundDone) return;
    const key = `${sessionMatchId}:${index}`;
    if (loggedRound.current === key) return;
    loggedRound.current = key;
    const score = matching.scoreRound(round, misses);
    setScores((prev) => [...prev, score]);
    activity.record({
      type: "match_finished",
      moduleId: module.id,
      sessionMatchId,
      groupId: round.groupId,
      total: score.total,
      firstTry: score.firstTry,
      durationMs: Date.now() - shownAt.current,
    });
  }, [activity, index, misses, module.id, round, roundDone, sessionMatchId]);

  // Clear a wrong pair after a moment.
  useEffect(() => {
    if (!wrong) return;
    const timer = setTimeout(() => setWrong(null), WRONG_FLASH_MS);
    return () => clearTimeout(timer);
  }, [wrong]);

  const tryPair = (word: string, phrase: string) => {
    if (!round) return;
    const attempt = (tries[word] ?? 0) + 1;
    const correct = matching.isMatch(word, phrase);
    setTries((prev) => ({ ...prev, [word]: attempt }));
    setPicked(null);
    activity.record({
      type: "match_attempt",
      moduleId: module.id,
      sessionMatchId,
      groupId: round.groupId,
      itemId: word,
      chosenItemId: phrase,
      correct,
      attempt,
      msSinceShown: Date.now() - shownAt.current,
    });
    if (correct) {
      cheerRight(attempt);
      setMatched((prev) => [...prev, word]);
    } else {
      setMisses((prev) => ({ ...prev, [word]: (prev[word] ?? 0) + 1 }));
      setWrong({ word, phrase });
    }
  };

  const tap = (side: Pick["side"], itemId: string) => {
    if (matched.includes(itemId) || wrong) return;
    if (!picked || picked.side === side) {
      // Nothing picked yet, or a different card on the same side: (re)select.
      setPicked(picked?.itemId === itemId && picked.side === side ? null : { side, itemId });
      return;
    }
    if (side === "phrase") tryPair(picked.itemId, itemId);
    else tryPair(itemId, picked.itemId);
  };

  const nextGroup = () => {
    setIndex((i) => i + 1);
    setMatched([]);
    setPicked(null);
    setTries({});
    setMisses({});
  };

  const restart = () => {
    setSessionMatchId(newId());
    setRounds(build());
    setScores([]);
    setIndex(0);
    setMatched([]);
    setPicked(null);
    setTries({});
    setMisses({});
  };

  if (finished) {
    const total = scores.reduce((sum, s) => sum + s.total, 0);
    const firstTry = scores.reduce((sum, s) => sum + s.firstTry, 0);
    return (
      <section className="mx-auto flex max-w-xl flex-col items-center gap-6 py-10 text-center">
        <p className="text-sm text-muted-foreground">All rounds matched</p>
        <p className="text-6xl font-semibold tabular-nums">
          {firstTry}
          <span className="text-muted-foreground">/{total}</span>
        </p>
        <p className="text-muted-foreground">right on the first try</p>
        <ul className="flex w-full flex-col divide-y rounded-2xl border bg-card px-4 text-left">
          {rounds.map((r, i) => (
            <li key={r.groupId} className="flex justify-between py-2">
              <span>Round {i + 1}</span>
              <span className="text-muted-foreground tabular-nums">
                {scores[i]?.firstTry ?? 0}/{scores[i]?.total ?? r.words.length}
              </span>
            </li>
          ))}
        </ul>
        <Button size="lg" onClick={restart}>
          <RotateCcwIcon data-icon="inline-start" />
          Start over
        </Button>
      </section>
    );
  }

  if (!round) return null;

  const wordNumber = (itemId: string) => round.words.findIndex((w) => w.itemId === itemId) + 1;
  const score = roundDone ? matching.scoreRound(round, misses) : null;
  // The clip plays only while a word is tapped. A phrase tap would give the
  // answer away (a phrase card's id is its verb's), and after a match the
  // clip would sit next to the phrase: Michael's clips are one per verb, so
  // "push the blender button" would show pushing a door (Michael, 11/18).
  const clipId = picked?.side === "word" ? picked.itemId : null;
  const clip = clipId ? module.items.find((item) => item.id === clipId) : undefined;

  return (
    <section className="mx-auto flex w-full max-w-4xl flex-col gap-6 lg:w-fit">
      <div className="flex items-center gap-3">
        <span className="text-sm font-medium whitespace-nowrap">
          Round {index + 1} of {rounds.length}
        </span>
        <Progress
          value={(matched.length / round.words.length) * 100}
          className="flex-1"
          aria-label="Pairs matched in this round"
        />
        <span className="font-mono text-xs text-muted-foreground tabular-nums">
          {matched.length}/{round.words.length}
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start">
        {/* The clip of the word in play; the space is kept so the cards don't jump. */}
        <figure className="mx-auto flex w-full max-w-56 flex-col items-center gap-2 sm:max-w-xs lg:sticky lg:top-4 lg:max-w-none">
          <div className="aspect-video w-full overflow-hidden rounded-2xl border bg-module-soft/50">
            {clip ? (
              <Diagram key={clip.id} spec={clip.diagram} playing label={`Clip: ${clip.lemma}`} />
            ) : (
              <div className="flex size-full items-center justify-center px-4 text-center text-sm text-muted-foreground">
                Tap a word to watch it
              </div>
            )}
          </div>
          <figcaption className="h-8 text-2xl font-semibold tracking-tight">
            {clip?.lemma}
          </figcaption>
        </figure>
        <div className="flex flex-col gap-4">
          <Instruction>Tap a word, then the phrase that goes with it.</Instruction>

          {/*
            Words are short, phrases longer. From sm up both columns get a fixed
            width that fits their text, so the cards carry no empty space.
          */}
          <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 sm:grid-cols-[10rem_18rem] sm:justify-center sm:gap-4">
            <ul className="flex flex-col gap-2" aria-label="Words">
              {round.words.map((word, i) => {
                const isMatched = matched.includes(word.itemId);
                return (
                  <li key={word.itemId}>
                    <Card
                      onClick={() => tap("word", word.itemId)}
                      disabled={isMatched}
                      state={
                        isMatched
                          ? "right"
                          : wrong?.word === word.itemId
                            ? "wrong"
                            : picked?.side === "word" && picked.itemId === word.itemId
                              ? "picked"
                              : "idle"
                      }
                    >
                      <span className="w-5 font-mono text-xs text-muted-foreground tabular-nums">
                        {i + 1}.
                      </span>
                      <span className="flex-1 text-lg font-medium">{word.text}</span>
                      {isMatched && <CheckIcon className="size-4 text-emerald-500" />}
                    </Card>
                  </li>
                );
              })}
            </ul>

            <ul className="flex flex-col gap-2" aria-label="Phrases">
              {round.phrases.map((phrase) => {
                const isMatched = matched.includes(phrase.itemId);
                return (
                  <li key={phrase.itemId}>
                    <Card
                      onClick={() => tap("phrase", phrase.itemId)}
                      disabled={isMatched}
                      state={
                        isMatched
                          ? "right"
                          : wrong?.phrase === phrase.itemId
                            ? "wrong"
                            : picked?.side === "phrase" && picked.itemId === phrase.itemId
                              ? "picked"
                              : "idle"
                      }
                    >
                      {/* The blank on the worksheet: filled with the word's number once matched. */}
                      <span
                        className={cn(
                          "w-6 border-b text-center font-mono text-xs tabular-nums",
                          isMatched
                            ? "border-emerald-500 text-emerald-600"
                            : "border-muted-foreground/40",
                        )}
                      >
                        {isMatched ? wordNumber(phrase.itemId) : " "}
                      </span>
                      <span className="flex-1">{phrase.text}</span>
                    </Card>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>

      <div className="flex min-h-10 items-center justify-center gap-4">
        {roundDone && score ? (
          <>
            <span className="text-sm text-muted-foreground">
              {score.firstTry}/{score.total} on the first try
            </span>
            <Button onClick={nextGroup}>
              {index + 1 < rounds.length ? "Next round" : "See results"}
              <ArrowRightIcon data-icon="inline-end" />
            </Button>
          </>
        ) : (
          <span className="text-sm text-muted-foreground" aria-live="polite">
            {wrong ? "Not quite — try another pair." : ""}
          </span>
        )}
      </div>
    </section>
  );
}

function Card({
  state,
  disabled,
  onClick,
  children,
}: {
  state: "idle" | "picked" | "right" | "wrong";
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={state === "picked"}
      className={cn(
        "flex min-h-14 w-full items-center gap-2 rounded-xl border bg-card px-3 py-2 text-left transition-[border-color,background-color,translate] duration-150 outline-none",
        "focus-visible:ring-3 focus-visible:ring-ring/50",
        state === "idle" && "hover:-translate-y-0.5 hover:border-primary/50",
        state === "picked" && "border-primary bg-primary/10 ring-2 ring-primary/30",
        state === "right" && "border-emerald-500/60 bg-emerald-500/10",
        state === "wrong" && "animate-shake border-destructive/60 bg-destructive/10",
      )}
    >
      {children}
    </button>
  );
}
