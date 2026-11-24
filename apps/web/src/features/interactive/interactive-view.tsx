import { t } from "@/app/i18n.ts";
import {
  type ActivityLog,
  interactive,
  type Module,
  type PartnerRound,
  type PartnerTurn,
} from "@mh/core";
import { Button } from "@mh/ui/components/button";
import { Progress } from "@mh/ui/components/progress";
import { cn } from "@mh/ui/lib/utils";
import {
  ArrowLeftRightIcon,
  ArrowRightIcon,
  CheckIcon,
  EyeIcon,
  KeyRoundIcon,
  LoaderCircleIcon,
  MicIcon,
  MicOffIcon,
  PhoneOffIcon,
  RadioIcon,
  RotateCcwIcon,
  UsersIcon,
  Volume2Icon,
} from "lucide-react";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { newId } from "@/app/activity-log.ts";
import { Instruction } from "@/components/instruction.tsx";
import { cheerRight, completeStage } from "@/features/modules/progress.ts";
import { usePartnerSession, type WireMessage } from "./use-partner-session.ts";

const SHAKE_MS = 550;

function speakAloud(text: string, language: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = language === "zh" ? "zh-CN" : "en-US";
  utterance.rate = 0.95;
  window.speechSynthesis.speak(utterance);
}

interface PartnerPickFeedback {
  choice: string;
  correct: boolean;
}

export function InteractiveView({ module, activity }: { module: Module; activity: ActivityLog }) {
  const rounds = useMemo(
    () => interactive.buildPartnerRounds(module.interactive?.rounds ?? []),
    [module.interactive],
  );
  const totalTurns = useMemo(() => rounds.reduce((sum, r) => sum + r.turns.length, 0), [rounds]);

  const [sessionInteractiveId, setSessionInteractiveId] = useState(newId);
  const [roundIndex, setRoundIndex] = useState(0);
  const [turnIndex, setTurnIndex] = useState(0);
  const [tried, setTried] = useState<string[]>([]);
  const [solvedChoice, setSolvedChoice] = useState<string | null>(null);
  const [partnerFeedback, setPartnerFeedback] = useState<PartnerPickFeedback | null>(null);
  const [shakeChoice, setShakeChoice] = useState<string | null>(null);
  const [firstTryCount, setFirstTryCount] = useState(0);
  const [peekQuestion, setPeekQuestion] = useState(false);
  const [showRoomForm, setShowRoomForm] = useState(false);
  const [roomInput, setRoomInput] = useState("");
  const [partnerLeftNotice, setPartnerLeftNotice] = useState(false);

  const roomInputId = useId();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const startedAtRef = useRef(0);
  const turnShownAtRef = useRef(0);
  const loggedStartRef = useRef(false);

  const resetTurnState = useCallback(() => {
    setTried([]);
    setSolvedChoice(null);
    setPartnerFeedback(null);
    setShakeChoice(null);
    setPeekQuestion(false);
  }, []);

  const resetAllTurns = useCallback(() => {
    setRoundIndex(0);
    setTurnIndex(0);
    setFirstTryCount(0);
    resetTurnState();
    setSessionInteractiveId(newId());
    loggedStartRef.current = false;
  }, [resetTurnState]);

  const handleWireMessage = useCallback(
    (msg: WireMessage) => {
      if (msg.type === "welcome" || msg.type === "advance") {
        setRoundIndex(msg.roundIndex);
        setTurnIndex(msg.turnIndex);
        resetTurnState();
        return;
      }
      if (msg.type === "restart") {
        resetAllTurns();
        return;
      }
      if (msg.type === "pick") {
        setPartnerFeedback({ choice: msg.choice, correct: msg.correct });
        if (msg.correct) {
          setSolvedChoice(msg.choice);
          if (msg.attempt === 1) setFirstTryCount((n) => n + 1);
          cheerRight(msg.attempt);
        }
      }
    },
    [resetAllTurns, resetTurnState],
  );

  const session = usePartnerSession({
    moduleId: module.id,
    onMessage: handleWireMessage,
    onPartnerJoined: () => {
      setPartnerLeftNotice(false);
      resetAllTurns();
    },
    onPartnerLeft: () => {
      setPartnerLeftNotice(true);
    },
  });

  useEffect(() => {
    if (!session.remoteStream || typeof Audio === "undefined") {
      if (audioRef.current) {
        audioRef.current.srcObject = null;
      }
      return;
    }
    const el = audioRef.current ?? new Audio();
    el.autoplay = true;
    el.srcObject = session.remoteStream;
    audioRef.current = el;
    void el.play().catch(() => {
      // Autoplay resumes on next user gesture if blocked.
    });
    return () => {
      el.srcObject = null;
    };
  }, [session.remoteStream]);

  useEffect(() => {
    if (!shakeChoice) return;
    const t = setTimeout(() => setShakeChoice(null), SHAKE_MS);
    return () => clearTimeout(t);
  }, [shakeChoice]);

  const activeRound: PartnerRound | undefined = rounds[roundIndex];
  const activeTurn: PartnerTurn | undefined = activeRound?.turns[turnIndex];
  const finished = session.status === "connected" && roundIndex >= rounds.length;

  useEffect(() => {
    if (session.status !== "connected" || loggedStartRef.current) return;
    loggedStartRef.current = true;
    startedAtRef.current = Date.now();
    turnShownAtRef.current = startedAtRef.current;
    activity.record({
      type: "interactive_started",
      moduleId: module.id,
      sessionInteractiveId,
      mode: session.mode,
      role: session.role,
    });
  }, [activity, module.id, session.mode, session.role, session.status, sessionInteractiveId]);

  useEffect(() => {
    if (activeTurn) {
      turnShownAtRef.current = Date.now();
    }
  }, [activeTurn, roundIndex, turnIndex]);

  useEffect(() => {
    if (!finished) return;
    completeStage(module.id, 6);
    activity.record({
      type: "interactive_finished",
      moduleId: module.id,
      sessionInteractiveId,
      mode: session.mode,
      totalTurns,
      firstTry: firstTryCount,
      durationMs: Math.max(0, Date.now() - startedAtRef.current),
    });
  }, [
    activity,
    finished,
    firstTryCount,
    module.id,
    session.mode,
    sessionInteractiveId,
    totalTurns,
  ]);

  const pickOption = (choice: string) => {
    if (!activeRound || !activeTurn || solvedChoice || tried.includes(choice)) return;
    const attempt = tried.length + 1;
    const correct = choice === activeTurn.answer;

    activity.record({
      type: "interactive_answer",
      moduleId: module.id,
      sessionInteractiveId,
      roundId: activeRound.id,
      turnNumber: activeTurn.number,
      chosen: choice,
      correct,
      attempt,
      msSinceShown: Math.max(0, Date.now() - turnShownAtRef.current),
    });

    session.send({
      type: "pick",
      roundIndex,
      turnIndex,
      choice,
      correct,
      attempt,
    });

    if (correct) {
      setSolvedChoice(choice);
      setPartnerFeedback({ choice, correct: true });
      if (attempt === 1) setFirstTryCount((n) => n + 1);
      cheerRight(attempt);
    } else {
      setTried((prev) => [...prev, choice]);
      setShakeChoice(choice);
    }
  };

  const advanceTurn = () => {
    if (!activeRound) return;
    let nextRound = roundIndex;
    let nextTurn = turnIndex + 1;
    if (nextTurn >= activeRound.turns.length) {
      nextRound = roundIndex + 1;
      nextTurn = 0;
    }
    setRoundIndex(nextRound);
    setTurnIndex(nextTurn);
    resetTurnState();
    session.send({ type: "advance", roundIndex: nextRound, turnIndex: nextTurn });
  };

  const restartSession = () => {
    resetAllTurns();
    session.send({ type: "restart" });
  };

  // 1. Idle / Lobby Screen
  if (session.status === "idle" || session.status === "searching" || session.status === "error") {
    const busy = session.status === "searching";
    return (
      <div className="mx-auto flex max-w-xl flex-col gap-5 py-2">
        <Instruction alert={session.status === "error"}>
          {session.errorText ??
            t(
              "Connect with a partner over live voice! Student A reads each question aloud while Student B listens and picks the right answer — then swap roles for Part 2.",
            )}
        </Instruction>

        <div className="flex flex-col items-center gap-4 rounded-3xl border border-module-soft bg-module-soft/40 p-6 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-primary/15 text-primary">
            <UsersIcon className="size-7" aria-hidden="true" />
          </span>
          <div className="flex max-w-md flex-col gap-1.5">
            <h2 className="font-display text-2xl font-extrabold">{t("Live Partner Voice")}</h2>
            <p className="text-sm text-muted-foreground">
              {t(
                "Tap below to pair automatically with the next learner waiting in Stage 6 over browser-to-browser WebRTC audio.",
              )}
            </p>
          </div>
          <Button size="lg" disabled={busy} onClick={session.startLobby} className="min-w-52">
            {busy && session.mode === "lobby" ? (
              <>
                <LoaderCircleIcon
                  className="size-4 motion-safe:animate-spin"
                  data-icon="inline-start"
                  aria-hidden="true"
                />
                {t("Connecting…")}
              </>
            ) : (
              <>
                <RadioIcon data-icon="inline-start" aria-hidden="true" />
                {t("Find a Partner")}
              </>
            )}
          </Button>
        </div>

        <div className="rounded-2xl border bg-card p-4">
          {!showRoomForm ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm text-muted-foreground">
                {t("Pairing with a specific classmate or across two devices?")}
              </span>
              <Button variant="ghost" size="sm" onClick={() => setShowRoomForm(true)}>
                <KeyRoundIcon data-icon="inline-start" aria-hidden="true" />
                {t("Use a room code")}
              </Button>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void session.startRoom(roomInput);
              }}
              className="flex flex-col gap-3 sm:flex-row sm:items-end"
            >
              <div className="flex flex-1 flex-col gap-1.5">
                <label htmlFor={roomInputId} className="text-sm font-semibold">
                  {t("Private room code")}
                </label>
                <input
                  id={roomInputId}
                  type="text"
                  required
                  maxLength={12}
                  value={roomInput}
                  onChange={(e) => setRoomInput(e.target.value)}
                  placeholder={t("e.g. milk42")}
                  className="h-10 rounded-xl border bg-background px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                />
              </div>
              <div className="flex gap-2">
                <Button type="submit" disabled={busy || !roomInput.trim()}>
                  {t("Join room")}
                </Button>
                <Button type="button" variant="ghost" onClick={() => setShowRoomForm(false)}>
                  {t("Cancel")}
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  }

  // 2. Waiting for Student B to arrive
  if (session.status === "waiting") {
    return (
      <div className="mx-auto flex max-w-lg flex-col items-center gap-5 py-8 text-center">
        <div className="flex size-16 items-center justify-center rounded-full bg-primary/15 text-primary">
          <RadioIcon className="size-8 motion-safe:animate-pulse" aria-hidden="true" />
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="mx-auto w-fit rounded-full bg-module-soft px-3 py-1 text-xs font-bold tracking-wide text-module-foreground uppercase">
            {session.slotLabel} · {t("You are Student A")}
          </span>
          <h2 className="font-display text-2xl font-extrabold">
            {partnerLeftNotice ? t("Your partner left — waiting…") : t("Waiting for a partner…")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {session.mode === "room"
              ? t("Have your partner open Stage 6 and enter room code {code}.", {
                  code: session.slotLabel.split(" ").pop() ?? "",
                })
              : t(
                  "As soon as another learner taps Find a Partner on their device, live voice and questions start automatically.",
                )}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-muted-foreground">
          <span className="rounded-full border bg-card px-3 py-1 font-medium">
            {session.micStatus === "active"
              ? t("Microphone ready")
              : session.micStatus === "prompting"
                ? t("Allow microphone in your browser for voice")
                : t("Mic off — answer sync still active")}
          </span>
        </div>

        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Button variant="outline" onClick={session.leave}>
            {t("Cancel")}
          </Button>
        </div>
      </div>
    );
  }

  // 3. Finished both rounds!
  if (finished) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center gap-6 py-8 text-center">
        <span className="rounded-full bg-emerald-500/15 px-3.5 py-1 text-xs font-bold tracking-wide text-emerald-700 uppercase dark:text-emerald-300">
          {t("Both rounds complete")}
        </span>
        <h2 className="font-display text-3xl font-extrabold">
          {t("All {n} partner questions solved!", { n: totalTurns })}
        </h2>
        <p className="text-muted-foreground">
          {t("{a} of {b} answered on the first try. Stage 7 is now unlocked!", {
            a: firstTryCount,
            b: totalTurns,
          })}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button size="lg" onClick={restartSession}>
            <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
            {t("Play again")}
          </Button>
          <Button size="lg" variant="outline" onClick={session.leave}>
            <PhoneOffIcon data-icon="inline-start" aria-hidden="true" />
            {t("Leave session")}
          </Button>
        </div>
      </div>
    );
  }

  if (!activeRound || !activeTurn) return null;

  const duty = interactive.dutyInRound(session.role, activeRound);
  const completedBeforeRound = rounds
    .slice(0, roundIndex)
    .reduce((sum, r) => sum + r.turns.length, 0);
  const overallDone = completedBeforeRound + turnIndex + (solvedChoice ? 1 : 0);
  const progressValue = (overallDone / Math.max(1, totalTurns)) * 100;
  const hasVoiceLink = session.micStatus === "active" || session.remoteStream != null;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      {/* Top session status & progress header */}
      <div className="flex flex-col gap-3 rounded-2xl border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-primary/15 px-3 py-1 text-xs font-bold text-primary">
              {t("You are Student {role}", { role: session.role })}
            </span>
            <span className="text-sm font-semibold">
              {t("Part {a} of {b} · Question {c} of {d}", {
                a: roundIndex + 1,
                b: rounds.length,
                c: activeTurn.number,
                d: activeRound.turns.length,
              })}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
                session.remoteStream
                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  : "bg-muted text-muted-foreground",
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "size-2 rounded-full",
                  session.remoteStream ? "bg-emerald-500" : "bg-amber-500",
                )}
              />
              {session.remoteStream ? t("Live voice") : t("Connected")}
            </span>

            {session.micStatus === "active" ? (
              <Button
                size="sm"
                variant={session.muted ? "destructive" : "outline"}
                aria-pressed={session.muted}
                onClick={session.toggleMute}
              >
                {session.muted ? (
                  <MicOffIcon data-icon="inline-start" aria-hidden="true" />
                ) : (
                  <MicIcon data-icon="inline-start" aria-hidden="true" />
                )}
                {t("Mute mic")}
              </Button>
            ) : session.micStatus === "denied" || session.micStatus === "idle" ? (
              <Button size="sm" variant="outline" onClick={() => void session.enableMic()}>
                <MicIcon data-icon="inline-start" aria-hidden="true" />
                {t("Enable mic")}
              </Button>
            ) : null}

            <Button size="sm" variant="ghost" onClick={session.leave}>
              {t("Exit")}
            </Button>
          </div>
        </div>
        <Progress value={progressValue} aria-label={t("Partner Q&A progress")} />
      </div>

      {/* Role swap announcement at the start of Part 2 */}
      {roundIndex === 1 && turnIndex === 0 && !solvedChoice && tried.length === 0 && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-2xl border border-primary/30 bg-primary/10 px-4 py-3 text-sm font-semibold"
        >
          <ArrowLeftRightIcon className="size-4 shrink-0 text-primary" aria-hidden="true" />
          <span>
            {t(
              "Roles swapped for Part 2! Student {a} now reads the questions aloud and Student {b} chooses the answers.",
              { a: activeRound.asker, b: activeRound.responder },
            )}
          </span>
        </div>
      )}

      {/* ASKER VIEW */}
      {duty === "asker" ? (
        <div className="flex flex-col gap-4 rounded-3xl border border-module-soft bg-module-soft/40 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold tracking-wider text-module-foreground uppercase">
              {t("Your turn to speak · Ask Student {b}", { b: activeRound.responder })}
            </span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => speakAloud(activeTurn.question, module.targetLanguage)}
            >
              <Volume2Icon data-icon="inline-start" aria-hidden="true" />
              {t("Play pronunciation")}
            </Button>
          </div>

          <p className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
            {activeTurn.number}. {activeTurn.question}
          </p>

          <p className="text-sm text-muted-foreground">
            {t(
              "Read this question out loud! Student {b} cannot see the question — they only see three possible responses on their screen.",
              { b: activeRound.responder },
            )}
          </p>

          <div
            role="status"
            className={cn(
              "mt-2 flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4",
              solvedChoice
                ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
                : partnerFeedback && !partnerFeedback.correct
                  ? "border-amber-500/50 bg-amber-500/10 text-amber-900 dark:text-amber-200"
                  : "bg-card text-muted-foreground",
            )}
          >
            {solvedChoice ? (
              <>
                <span className="flex items-center gap-2 font-bold">
                  <CheckIcon className="size-5 shrink-0 text-emerald-600" aria-hidden="true" />
                  {t("Correct! Student {b} picked “{choice}”.", {
                    b: activeRound.responder,
                    choice: solvedChoice,
                  })}
                </span>
                <Button onClick={advanceTurn}>
                  {turnIndex + 1 < activeRound.turns.length
                    ? t("Next question")
                    : roundIndex + 1 < rounds.length
                      ? t("Swap roles (Part 2)")
                      : t("Finish stage")}
                  <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
                </Button>
              </>
            ) : partnerFeedback && !partnerFeedback.correct ? (
              <span className="font-medium">
                {t("Student {b} tried “{choice}” — repeat the question so they can try again!", {
                  b: activeRound.responder,
                  choice: partnerFeedback.choice,
                })}
              </span>
            ) : (
              <span className="text-sm">
                {t("Waiting for Student {b} to pick the matching response…", {
                  b: activeRound.responder,
                })}
              </span>
            )}
          </div>
        </div>
      ) : (
        /* RESPONDER VIEW */
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-module-soft bg-module-soft/40 p-5">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-bold tracking-wider text-module-foreground uppercase">
                {t("Your turn to listen & choose")}
              </span>
              <p className="font-display text-xl font-extrabold sm:text-2xl">
                {peekQuestion
                  ? `${activeTurn.number}. ${activeTurn.question}`
                  : t("Listen to Student {a} ask Question {n}…", {
                      a: activeRound.asker,
                      n: activeTurn.number,
                    })}
              </p>
            </div>
            {!hasVoiceLink && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setPeekQuestion((v) => !v)}
                aria-pressed={peekQuestion}
              >
                <EyeIcon data-icon="inline-start" aria-hidden="true" />
                {t("Show question")}
              </Button>
            )}
          </div>

          <div
            className="grid gap-3 sm:grid-cols-3"
            role="group"
            aria-label={t("Choices for question {n}", { n: activeTurn.number })}
          >
            {activeTurn.choices.map((choice) => {
              const isWrong = tried.includes(choice);
              const isRight = solvedChoice === choice;
              return (
                <button
                  key={choice}
                  type="button"
                  disabled={isWrong || solvedChoice != null}
                  onClick={() => pickOption(choice)}
                  className={cn(
                    "flex min-h-20 items-center justify-between gap-3 rounded-2xl border bg-card p-4 text-left text-base font-bold shadow-xs transition-[border-color,background-color] outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    !isWrong && !solvedChoice && "hover:border-primary/70 hover:bg-primary/5",
                    isWrong &&
                      "border-destructive/40 bg-destructive/5 text-muted-foreground line-through opacity-65",
                    isRight &&
                      "border-emerald-500 bg-emerald-500/15 text-emerald-900 dark:text-emerald-100",
                    shakeChoice === choice && "animate-shake border-destructive bg-destructive/15",
                  )}
                >
                  <span>{choice}</span>
                  {isRight && (
                    <CheckIcon className="size-5 shrink-0 text-emerald-600" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>

          <div role="status" className="flex min-h-12 items-center justify-between gap-3">
            {solvedChoice ? (
              <div className="flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/50 bg-emerald-500/10 px-4 py-3">
                <span className="font-bold text-emerald-800 dark:text-emerald-200">
                  {t("Correct response! “{choice}”", { choice: solvedChoice })}
                </span>
                <Button onClick={advanceTurn}>
                  {turnIndex + 1 < activeRound.turns.length
                    ? t("Next question")
                    : roundIndex + 1 < rounds.length
                      ? t("Swap roles (Part 2)")
                      : t("Finish stage")}
                  <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
                </Button>
              </div>
            ) : tried.length > 0 ? (
              <p className="text-sm font-medium text-destructive">
                {t("Not that one — listen again and try another option!")}
              </p>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
