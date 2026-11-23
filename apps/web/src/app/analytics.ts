import posthog from "posthog-js";

/**
 * Learner analytics (PostHog): page views, clicks, session replays, surveys,
 * and every activity event the stages record (see `activity-log.ts`).
 *
 * The project token is PostHog's public client key; it is meant to ship in
 * the page. Requests go through `/ingest` (rewritten in `vercel.json`) so
 * ad blockers don't drop them.
 */
const POSTHOG_TOKEN = "phc_rYRPucuVwur44hcYPiqEQaRgk3sVGd3hDMvG3Pm2NSCv";
const POSTHOG_UI_HOST = "https://us.posthog.com";
/** The site learners use. Events from anywhere else (PR previews) are marked. */
export const PRODUCTION_HOST = "cse472-language-learning.vercel.app";

const TESTER_KEY = "mh.tester";
const LEARNER_KEY = "mh.learner";
/** Set by "New learner"; the next page load starts a fresh PostHog identity. */
const NEW_IDENTITY_KEY = "mh.newIdentity";

export const ENGLISH_LEVELS = ["none", "beginner", "intermediate", "advanced"] as const;
export type EnglishLevel = (typeof ENGLISH_LEVELS)[number];

export interface Learner {
  /** Generated, so two learners with the same nickname stay apart. */
  id: string;
  nickname: string;
  nativeLanguage: string;
  englishLevel: EnglishLevel;
}

let enabled = false;
/** Marks both people and events, so testers and previews can be left out of either export. */
let flags = { is_tester: false, is_production: false };
let lastPage: string | undefined;

function isLocalHost(hostname: string) {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
}

/**
 * `?tester=1` (before or after the `#`) marks this browser as one of the
 * team's, for good: its events carry `is_tester` and are left out of
 * learner data. `?tester=0` clears it.
 */
function readTesterFlag(): boolean {
  const query = [location.search, location.hash.split("?")[1] ?? ""].join("&");
  const flag = new URLSearchParams(query.replace(/^\?/, "")).get("tester");
  try {
    if (flag === "1") localStorage.setItem(TESTER_KEY, "1");
    if (flag === "0") localStorage.removeItem(TESTER_KEY);
    return localStorage.getItem(TESTER_KEY) === "1";
  } catch {
    return flag === "1";
  }
}

export function loadLearner(): Learner | null {
  try {
    const raw = localStorage.getItem(LEARNER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Learner>;
    return parsed.id && parsed.nickname ? (parsed as Learner) : null;
  } catch {
    return null;
  }
}

function learnerProperties(learner: Learner) {
  return {
    learner_id: learner.id,
    nickname: learner.nickname,
    native_language: learner.nativeLanguage,
    english_level: learner.englishLevel,
  };
}

/** Ties this browser's events to the learner and stamps their details on each one. */
function applyLearner(learner: Learner) {
  if (!enabled) return;
  const properties = learnerProperties(learner);
  posthog.identify(learner.id, { ...properties, ...flags });
  posthog.register(properties);
}

export function saveLearner(learner: Learner) {
  try {
    localStorage.setItem(LEARNER_KEY, JSON.stringify(learner));
  } catch {
    // Private browsing: the learner is asked again next visit.
  }
  applyLearner(learner);
  track("learner_registered", learnerProperties(learner));
}

/**
 * Hands this device to someone else: forgets the learner and their progress
 * and reloads on the home page, where the welcome dialog asks again. The
 * PostHog identity is replaced on that next load (so this page's last events
 * still belong to the previous learner). The tester flag stays.
 */
export function startNewLearner() {
  try {
    for (const key of [LEARNER_KEY, "mh.progress", "mh.activity"]) localStorage.removeItem(key);
    localStorage.setItem(NEW_IDENTITY_KEY, "1");
  } catch {
    // Nothing stored to clear.
  }
  // Home, not the current page: reopening Stage 1 on its last word would
  // count it as finished for the next learner.
  history.replaceState(null, "", `${location.pathname}${location.search}#/`);
  location.reload();
}

function takeNewIdentityFlag(): boolean {
  try {
    const set = localStorage.getItem(NEW_IDENTITY_KEY) === "1";
    localStorage.removeItem(NEW_IDENTITY_KEY);
    return set;
  } catch {
    return false;
  }
}

export function initAnalytics() {
  try {
    setUpAnalytics();
  } catch {
    // The app works without analytics.
    enabled = false;
  }
}

function setUpAnalytics() {
  if (typeof window === "undefined" || isLocalHost(location.hostname)) return;
  flags = {
    is_tester: readTesterFlag(),
    is_production: location.hostname === PRODUCTION_HOST,
  };
  posthog.init(POSTHOG_TOKEN, {
    api_host: "/ingest",
    ui_host: POSTHOG_UI_HOST,
    person_profiles: "always",
    // Hash routes (`/#/kitchen/quiz`) leave the path unchanged, so PostHog
    // can't see them; `trackPageview` is called by the router instead.
    capture_pageview: false,
    capture_pageleave: true,
    session_recording: { maskAllInputs: false, maskInputOptions: { password: true } },
  });
  enabled = true;
  if (takeNewIdentityFlag()) posthog.reset();
  posthog.register(flags);
  posthog.setPersonProperties(flags);
  const learner = loadLearner();
  if (learner) applyLearner(learner);
}

/** Sends one event; a no-op on localhost, and never breaks the page. */
export function track(event: string, properties: Record<string, unknown> = {}) {
  if (!enabled) return;
  try {
    posthog.capture(event, properties);
  } catch {
    // Losing one event is better than losing the learner's click.
  }
}

/**
 * One page view per route the learner lands on (see `main.tsx`). Changes to
 * the query alone (Stage 1's `?at=word` as the learner steps through words)
 * are not new pages.
 */
export function trackPageview() {
  const page = location.hash.split("?")[0] || "#/";
  if (page === lastPage) return;
  lastPage = page;
  track("$pageview");
}
