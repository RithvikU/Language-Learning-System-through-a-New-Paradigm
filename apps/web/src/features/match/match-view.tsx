import { t } from "@/app/i18n.ts";
import { type ActivityLog, type Module, type RoundScore, matching } from "@mh/core";
import { Diagram } from "@mh/diagrams";
import { Button } from "@mh/ui/components/button";
import { Progress } from "@mh/ui/components/progress";
import { cn } from "@mh/ui/lib/utils";
import { ArrowRightIcon, CheckIcon, PlayIcon, RotateCcwIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { newId } from "@/app/activity-log.ts";
import { Instruction } from "@/components/instruction.tsx";
import { cheerRight, completeStage } from "@/features/modules/progress.ts";

/** How long a wrong pair stays red before the cards reset. */
const WRONG_FLASH_MS = 700;

type Pick = { side: "word" | "phrase"; itemId: string };

interface CompletedGroupSummary {
  groupId: string;
  roundNumber: number;
  pairs: { verb: string; phrase: string }[];
}

/**
 * Level 3 — match each word with what it acts on, one group at a time.
 *
 * Tap a word, then a phrase (or the other way round). A right pair fills the
 * grey prefix rectangle with the word's number; a wrong pair flashes red, and
 * the third wrong pair in a group restarts that group reshuffled. Completed
 * groups stay listed on the left.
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
  const [mistakes, setMistakes] = useState(0);
  const [tryNumber, setTryNumber] = useState(1);
  const [restarted, setRestarted] = useState(false);
  const [scores, setScores] = useState<RoundScore[]>([]);
  const [completedGroups, setCompletedGroups] = useState<CompletedGroupSummary[]>([]);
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
    const key = `${sessionMatchId}:${index}:${tryNumber}`;
    if (loggedRound.current === key) return;
    loggedRound.current = key;
    const score = matching.scoreRound(round, misses);
    const pairs = round.words.map((w) => ({
      verb: w.text,
      phrase: round.phrases.find((p) => p.itemId === w.itemId)?.text ?? "",
    }));
    setScores((prev) => [...prev, score]);
    setCompletedGroups((prev) => [
      ...prev.filter((g) => g.groupId !== round.groupId),
      { groupId: round.groupId, roundNumber: index + 1, pairs },
    ]);
    activity.record({
      type: "match_finished",
      moduleId: module.id,
      sessionMatchId,
      groupId: round.groupId,
      total: score.total,
      firstTry: score.firstTry,
      durationMs: Date.now() - shownAt.current,
    });
  }, [activity, index, misses, module.id, round, roundDone, sessionMatchId, tryNumber]);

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
    setRestarted(false);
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
      setTries((prev) => ({ ...prev, [word]: attempt }));
      cheerRight(attempt);
      setMatched((prev) => [...prev, word]);
      return;
    }

    const nextMistakes = mistakes + 1;
    if (matching.tooManyMistakes(nextMistakes)) {
      activity.record({
        type: "match_restart",
        moduleId: module.id,
        sessionMatchId,
        groupId: round.groupId,
        mistakes: nextMistakes,
        tryNumber,
      });
      setMatched([]);
      setPicked(null);
      setWrong(null);
      setTries({});
      setMisses({});
      setMistakes(0);
      setTryNumber((n) => n + 1);
      setRestarted(true);
      setRounds((prev) => prev.map((r, i) => (i === index ? matching.redealRound(r) : r)));
      return;
    }

    setTries((prev) => ({ ...prev, [word]: attempt }));
    setMisses((prev) => ({ ...prev, [word]: (prev[word] ?? 0) + 1 }));
    setMistakes(nextMistakes);
    setWrong({ word, phrase });
  };

  const tap = (side: Pick["side"], itemId: string) => {
    if (matched.includes(itemId) || wrong) return;
    if (!picked || picked.side === side) {
      setRestarted(false);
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
    setMistakes(0);
    setTryNumber(1);
    setRestarted(false);
  };

  const restart = () => {
    setSessionMatchId(newId());
    setRounds(build());
    setScores([]);
    setCompletedGroups([]);
    setIndex(0);
    setMatched([]);
    setPicked(null);
    setTries({});
    setMisses({});
    setMistakes(0);
    setTryNumber(1);
    setRestarted(false);
  };

  if (finished) {
    const total = scores.reduce((sum, s) => sum + s.total, 0);
    const firstTry = scores.reduce((sum, s) => sum + s.firstTry, 0);
    return (
      <section className="mx-auto flex max-w-xl flex-col items-center gap-6 py-10 text-center">
        <p className="text-sm text-muted-foreground">{t("All groups matched")}</p>
        <p className="text-6xl font-semibold tabular-nums">
          {firstTry}
          <span className="text-muted-foreground">/{total}</span>
        </p>
        <p className="text-muted-foreground">{t("right on the first try")}</p>
        <ul className="flex w-full flex-col divide-y rounded-2xl border bg-card px-4 text-left">
          {rounds.map((r, i) => (
            <li key={r.groupId} className="flex justify-between py-2">
              <span>{t("Group {n}", { n: i + 1 })}</span>
              <span className="text-muted-foreground tabular-nums">
                {scores[i]?.firstTry ?? 0}/{scores[i]?.total ?? r.words.length}
              </span>
            </li>
          ))}
        </ul>
        <Button size="lg" onClick={restart}>
          <RotateCcwIcon data-icon="inline-start" />
          {t("Start over")}
        </Button>
      </section>
    );
  }

  if (!round) return null;
  // Chinese runs words together; English puts a space between verb and phrase.
  const gap = module.targetLanguage === "zh" ? "" : " ";
  const pinyin = (itemId: string) => module.items.find((item) => item.id === itemId)?.romanization;

  const wordNumber = (itemId: string) => round.words.findIndex((w) => w.itemId === itemId) + 1;
  const score = roundDone ? matching.scoreRound(round, misses) : null;
  const clipId = picked?.side === "word" ? picked.itemId : null;
  const clip = clipId ? module.items.find((item) => item.id === clipId) : undefined;

  return (
    <section className="mx-auto flex w-full max-w-4xl flex-col gap-5 lg:w-fit">
      <div className="flex flex-col gap-3 rounded-2xl border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm font-semibold whitespace-nowrap">
            {t("Group {a} of {b}", { a: index + 1, b: rounds.length })}
          </span>
          <span
            className="flex items-center gap-2 text-sm text-muted-foreground"
            aria-label={t("{a} of {b} mistakes; the last one restarts the group", {
              a: mistakes,
              b: matching.MISTAKE_LIMIT,
            })}
          >
            {t("Mistakes")}
            <span className="flex gap-1">
              {Array.from({ length: matching.MISTAKE_LIMIT }, (_, i) => (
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
        <div className="flex items-center gap-3">
          <Progress
            value={(matched.length / round.words.length) * 100}
            className="flex-1"
            aria-label={t("Pairs matched in this group")}
          />
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {matched.length}/{round.words.length}
          </span>
        </div>
      </div>

      <Instruction alert={restarted && !roundDone}>
        {roundDone
          ? t("Every pair in this group is matched!")
          : restarted
            ? t("That was {n} mistakes, so this group started again.", {
                n: matching.MISTAKE_LIMIT,
              })
            : t("Tap a word, then the phrase that goes with it.")}
      </Instruction>

      <div className="grid gap-6 lg:grid-cols-[17.5rem_minmax(0,1fr)] lg:items-start">
        {/* Left column: active word video + groups completed so far (Michael, 11/21). */}
        <aside className="mx-auto flex w-full max-w-xs flex-col gap-3 lg:sticky lg:top-4 lg:max-w-none">
          <figure className="flex flex-col items-center gap-1.5">
            <div className="aspect-video w-full overflow-hidden rounded-xl border border-primary/20 bg-module-soft/45 p-1">
              {clip ? (
                <Diagram
                  key={clip.id}
                  spec={clip.diagram}
                  playing
                  label={t("Clip: {word}", { word: clip.lemma })}
                />
              ) : (
                <div
                  aria-hidden
                  className="flex size-full items-center justify-center rounded-lg bg-card/65 text-module-foreground/55"
                >
                  <span className="flex size-11 items-center justify-center rounded-full bg-module-soft">
                    <PlayIcon className="size-5 translate-x-0.5 fill-current" />
                  </span>
                </div>
              )}
            </div>
            {clip && (
              <figcaption className="text-xl font-semibold tracking-tight">{clip.lemma}</figcaption>
            )}
          </figure>

          <div
            aria-label={t("Groups completed")}
            className="flex flex-col gap-2.5 rounded-2xl border border-module-soft bg-module-soft/35 p-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold tracking-wide text-module-foreground uppercase">
                {t("Groups completed")}
              </h2>
              <span className="font-mono text-xs font-semibold text-module-foreground tabular-nums">
                {completedGroups.length}/{rounds.length}
              </span>
            </div>

            <ol className="grid grid-cols-4 gap-1.5" aria-label={t("Group progress")}>
              {rounds.map((r, i) => {
                const isDone = completedGroups.some((g) => g.groupId === r.groupId);
                const isCurrent = i === index;
                return (
                  <li
                    key={r.groupId}
                    className={cn(
                      "flex items-center justify-center gap-1 rounded-lg border px-2 py-1 text-xs font-bold tabular-nums",
                      isDone &&
                        "border-emerald-500/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
                      !isDone &&
                        isCurrent &&
                        "border-primary bg-primary text-primary-foreground shadow-xs",
                      !isDone && !isCurrent && "border-border bg-card/80 text-muted-foreground",
                    )}
                  >
                    {isDone && <CheckIcon className="size-3 shrink-0" />}
                    <span>G{i + 1}</span>
                  </li>
                );
              })}
            </ol>

            {completedGroups.length > 0 && (
              <ul className="flex max-h-48 flex-col gap-2 overflow-y-auto pr-0.5">
                {completedGroups.map((group) => (
                  <li
                    key={group.groupId}
                    className="rounded-xl border border-emerald-500/35 bg-card/90 px-2.5 py-2 text-xs"
                  >
                    <p className="mb-1 flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-400">
                      <CheckIcon className="size-3.5" />
                      {t("Group {n}", { n: group.roundNumber })}
                    </p>
                    <p className="leading-relaxed text-muted-foreground">
                      {group.pairs.map((p) => `${p.verb}${gap}${p.phrase}`).join(" · ")}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>

        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 sm:grid-cols-[10rem_19rem] sm:justify-center sm:gap-4">
            <ul className="flex flex-col gap-2" aria-label={t("Words")}>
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
                      <span className="flex flex-1 flex-col leading-tight">
                        <span className="text-lg font-medium">{word.text}</span>
                        {pinyin(word.itemId) && (
                          <span className="text-xs text-muted-foreground">
                            {pinyin(word.itemId)}
                          </span>
                        )}
                      </span>
                      {isMatched && <CheckIcon className="size-4 text-emerald-500" />}
                    </Card>
                  </li>
                );
              })}
            </ul>

            <ul className="flex flex-col gap-2" aria-label={t("Phrases")}>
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
                      {/* Grey rounded rectangle signifying the verb prefix slot (Michael, 11/21). */}
                      <span
                        aria-hidden={!isMatched}
                        className={cn(
                          "flex h-6 w-8 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-bold tabular-nums transition-colors",
                          isMatched
                            ? "border-emerald-500 bg-emerald-500 text-white"
                            : "border-foreground/20 bg-foreground/10 text-transparent",
                        )}
                      >
                        {isMatched ? wordNumber(phrase.itemId) : "0"}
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
              {t("{a}/{b} on the first try", { a: score.firstTry, b: score.total })}
            </span>
            <Button onClick={nextGroup}>
              {index + 1 < rounds.length ? t("Next group") : t("See results")}
              <ArrowRightIcon data-icon="inline-end" />
            </Button>
          </>
        ) : (
          <span className="text-sm text-muted-foreground" aria-live="polite">
            {wrong ? t("Not quite — try another pair.") : ""}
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
        "flex min-h-14 w-full items-center gap-2.5 rounded-xl border bg-card px-3 py-2 text-left transition-[border-color,background-color,translate] duration-150 outline-none",
        "focus-visible:ring-3 focus-visible:ring-ring/50",
        state === "idle" && "hover:-translate-y-0.5 hover:border-primary/50",
        state === "picked" && "border-primary bg-primary/10 ring-2 ring-primary/30",
        state === "right" && "border-emerald-500/60 bg-emerald-500/12",
        state === "wrong" && "animate-shake border-destructive/60 bg-destructive/10",
      )}
    >
      {children}
    </button>
  );
}
