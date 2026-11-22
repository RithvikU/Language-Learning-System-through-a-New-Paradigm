/**
 * Where records of learner activity go — the "records of use" the project
 * reports on. The UI depends only on this interface; today it is backed by
 * the browser (see apps/web/src/app/activity-log.ts), later by a database.
 */

interface ActivityBase {
  /** ISO time the event happened. */
  at: string;
  /** Groups the events of one browser visit. */
  sessionId: string;
  moduleId: string;
}

export interface QuizStartedEvent extends ActivityBase {
  type: "quiz_started";
  quizId: string;
  questionCount: number;
}

export interface QuizAnswerEvent extends ActivityBase {
  type: "quiz_answer";
  quizId: string;
  /** The word being asked about. */
  itemId: string;
  /** The option the learner clicked (its item id). */
  chosenItemId: string;
  correct: boolean;
  /** 1 for the first click on this question, 2 for the second, … */
  attempt: number;
  /** Time from the question appearing to this click. */
  msSinceShown: number;
}

export interface QuizFinishedEvent extends ActivityBase {
  type: "quiz_finished";
  quizId: string;
  total: number;
  firstTry: number;
  durationMs: number;
}

export interface QuizRestartEvent extends ActivityBase {
  type: "quiz_restart";
  quizId: string;
  mistakes: number;
  tryNumber: number;
}

/** Level 3: a learner opened a matching group. */
export interface MatchStartedEvent extends ActivityBase {
  type: "match_started";
  /** One id per visit to the matching page, shared by all its groups. */
  sessionMatchId: string;
  groupId: string;
  pairCount: number;
}

/** Level 3: one try at pairing a word with a phrase. */
export interface MatchAttemptEvent extends ActivityBase {
  type: "match_attempt";
  sessionMatchId: string;
  groupId: string;
  /** The word picked on the left. */
  itemId: string;
  /** The word whose phrase was picked on the right. */
  chosenItemId: string;
  correct: boolean;
  /** 1 for the first try at this word, 2 for the second, … */
  attempt: number;
  /** Time from the group appearing to this try. */
  msSinceShown: number;
}

/** Level 3: every pair in a group matched. */
export interface MatchFinishedEvent extends ActivityBase {
  type: "match_finished";
  sessionMatchId: string;
  groupId: string;
  total: number;
  firstTry: number;
  durationMs: number;
}

export interface MatchRestartEvent extends ActivityBase {
  type: "match_restart";
  sessionMatchId: string;
  groupId: string;
  mistakes: number;
  tryNumber: number;
}

/** Level 4: a learner opened a set of steps. */
export interface OrderStartedEvent extends ActivityBase {
  type: "order_started";
  /** One id per visit to the page, shared by all its sets. */
  sessionOrderId: string;
  setId: string;
  stepCount: number;
}

/** Level 4, part 1: one try at a missing verb. */
export interface OrderVerbEvent extends ActivityBase {
  type: "order_verb";
  sessionOrderId: string;
  setId: string;
  /** The step, e.g. "X-3". */
  stepId: string;
  /** Which blank in the step (0 for the first). */
  blank: number;
  chosen: string;
  correct: boolean;
  attempt: number;
  /** Wrong verbs in this try of the group, counting this one. */
  mistakes: number;
  msSinceShown: number;
}

/** Level 4: three mistakes, so a part of the group starts again, reshuffled. */
export interface OrderRestartEvent extends ActivityBase {
  type: "order_restart";
  sessionOrderId: string;
  setId: string;
  /** "verbs": three wrong verbs. "order": three wrong checks (the verbs stay done). */
  part: "verbs" | "order";
  mistakes: number;
  /** 1 for the first try at that part, 2 after one restart, … */
  tryNumber: number;
}

/** Level 4, part 2: the learner checked their order. */
export interface OrderCheckEvent extends ActivityBase {
  type: "order_check";
  sessionOrderId: string;
  setId: string;
  /** 1 for the first check of this set, 2 for the second, … (across restarts). */
  attempt: number;
  /** Step ids in the order the learner put them. */
  order: string[];
  correctCount: number;
  total: number;
  /** True when every step is in place. A wrong check is a mistake; the third restarts the order. */
  passed: boolean;
  msSinceShown: number;
}

/** Level 4: a set finished: every verb chosen and the order checked. */
export interface OrderFinishedEvent extends ActivityBase {
  type: "order_finished";
  sessionOrderId: string;
  setId: string;
  /** Verbs right on the first try, out of `verbTotal`. */
  verbFirstTry: number;
  verbTotal: number;
  /** Checks it took to get every step in place, across restarts. */
  orderChecks: number;
  /** Tries at the order (each restart after three wrong checks adds one). */
  orderTries: number;
  /** Tries at the verbs (each restart after three wrong verbs adds one). */
  verbTries: number;
  durationMs: number;
}

/** Level 5: a group of verbs appeared. */
export interface PhraseStartedEvent extends ActivityBase {
  type: "phrase_started";
  /** One id per visit to the page, shared by all its groups. */
  sessionPhraseId: string;
  groupId: string;
  itemCount: number;
  /** 1 the first time, 2 after one restart, … */
  tryNumber: number;
}

/** Level 5: one preposition picked. */
export interface PhraseParticleEvent extends ActivityBase {
  type: "phrase_particle";
  sessionPhraseId: string;
  groupId: string;
  itemId: string;
  chosen: string;
  correct: boolean;
  /** Mistakes in this try of the group, counting this one. */
  mistakes: number;
  msSinceShown: number;
}

/** Level 5: one verb matched with an object. */
export interface PhraseMatchEvent extends ActivityBase {
  type: "phrase_match";
  sessionPhraseId: string;
  groupId: string;
  itemId: string;
  /** The verb the chosen object belongs to. */
  objectItemId: string;
  correct: boolean;
  mistakes: number;
  msSinceShown: number;
}

/** Level 5: too many mistakes, so the group starts again. */
export interface PhraseRestartEvent extends ActivityBase {
  type: "phrase_restart";
  sessionPhraseId: string;
  groupId: string;
  mistakes: number;
  tryNumber: number;
}

/** Level 5: a group finished, every preposition chosen and every object matched. */
export interface PhraseFinishedEvent extends ActivityBase {
  type: "phrase_finished";
  sessionPhraseId: string;
  groupId: string;
  /** Mistakes in the try that finished. */
  mistakes: number;
  /** Tries it took (each restart adds one). */
  tries: number;
  durationMs: number;
}

/** Level 6: an interactive partner session started over live WebRTC voice. */
export interface InteractiveStartedEvent extends ActivityBase {
  type: "interactive_started";
  sessionInteractiveId: string;
  mode: "lobby" | "room" | "solo";
  role: "A" | "B";
}

/** Level 6: one spoken partner question answered. */
export interface InteractiveAnswerEvent extends ActivityBase {
  type: "interactive_answer";
  sessionInteractiveId: string;
  roundId: string;
  turnNumber: number;
  chosen: string;
  correct: boolean;
  attempt: number;
  msSinceShown: number;
}

/** Level 6: both partner rounds completed. */
export interface InteractiveFinishedEvent extends ActivityBase {
  type: "interactive_finished";
  sessionInteractiveId: string;
  mode: "lobby" | "room" | "solo";
  totalTurns: number;
  firstTry: number;
  durationMs: number;
}

/** Level 7: a milkshake game run started. */
export interface GameStartedEvent extends ActivityBase {
  type: "game_started";
  sessionGameId: string;
  stepCount: number;
  tryNumber: number;
}

/** Level 7: one step command chosen in the milkshake game. */
export interface GameStepEvent extends ActivityBase {
  type: "game_step";
  sessionGameId: string;
  stepId: string;
  itemId: string;
  chosen: string;
  correct: boolean;
  mistakes: number;
  msSinceShown: number;
}

/** Level 7: three mishaps reached, restarting the sequence. */
export interface GameRestartEvent extends ActivityBase {
  type: "game_restart";
  sessionGameId: string;
  mistakes: number;
  tryNumber: number;
}

/** Level 7: the milkshake was made and served. */
export interface GameFinishedEvent extends ActivityBase {
  type: "game_finished";
  sessionGameId: string;
  mistakes: number;
  tries: number;
  durationMs: number;
}

export type ActivityEvent =
  | QuizStartedEvent
  | QuizAnswerEvent
  | QuizRestartEvent
  | QuizFinishedEvent
  | MatchStartedEvent
  | MatchAttemptEvent
  | MatchRestartEvent
  | MatchFinishedEvent
  | OrderStartedEvent
  | OrderVerbEvent
  | OrderRestartEvent
  | OrderCheckEvent
  | OrderFinishedEvent
  | PhraseStartedEvent
  | PhraseParticleEvent
  | PhraseMatchEvent
  | PhraseRestartEvent
  | PhraseFinishedEvent
  | InteractiveStartedEvent
  | InteractiveAnswerEvent
  | InteractiveFinishedEvent
  | GameStartedEvent
  | GameStepEvent
  | GameRestartEvent
  | GameFinishedEvent;

/** An event as callers hand it over; the log adds `at` and `sessionId`. */
export type ActivityInput = ActivityEvent extends infer E
  ? E extends ActivityEvent
    ? Omit<E, "at" | "sessionId">
    : never
  : never;

export interface ActivityLog {
  record(event: ActivityInput): void;
  /** Everything recorded so far, oldest first. */
  list(): Promise<ActivityEvent[]>;
}
