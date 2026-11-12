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

export type ActivityEvent = QuizStartedEvent | QuizAnswerEvent | QuizFinishedEvent;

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
