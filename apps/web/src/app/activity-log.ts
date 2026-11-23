import type { ActivityEvent, ActivityInput, ActivityLog } from "@mh/core";
import { track } from "./analytics.ts";

const STORAGE_KEY = "mh.activity";
/** Keeps the browser copy bounded; a real backend has no such limit. */
const MAX_EVENTS = 5000;

export const newId = () =>
  globalThis.crypto?.randomUUID?.() ??
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

function readStored(storage: Storage | undefined): ActivityEvent[] {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as ActivityEvent[]) : [];
  } catch {
    return [];
  }
}

/**
 * Activity log kept in this browser's localStorage.
 *
 * A stand-in until the database exists: the interface is the one a
 * Supabase-backed log will implement, so swapping it is a change to
 * `createActivityLog` only. Storage can be missing or full (private
 * browsing, quotas); recording then quietly falls back to memory.
 */
export function createBrowserActivityLog(
  storage: Storage | undefined = globalThis.localStorage,
): ActivityLog {
  const sessionId = newId();
  let memory = readStored(storage);

  return {
    record(input: ActivityInput) {
      const event = { ...input, at: new Date().toISOString(), sessionId } as ActivityEvent;
      memory = [...memory, event].slice(-MAX_EVENTS);
      try {
        storage?.setItem(STORAGE_KEY, JSON.stringify(memory));
      } catch {
        // Keep the in-memory copy; nothing else to do in the browser.
      }
      if (import.meta.env.DEV) console.debug("[activity]", event);
    },
    async list() {
      return memory;
    },
  };
}

/**
 * Passes every event on to `send` as well as to `log`, so learner answers
 * reach the analytics service while the browser copy stays as it was.
 */
export function withAnalytics(
  log: ActivityLog,
  send: (event: string, properties: Record<string, unknown>) => void,
): ActivityLog {
  return {
    record(input: ActivityInput) {
      log.record(input);
      const { type, ...properties } = input;
      send(type, properties);
    },
    list: () => log.list(),
  };
}

/** Composition root for the activity log; see content.ts for the same pattern. */
export function createActivityLog(): ActivityLog {
  return withAnalytics(createBrowserActivityLog(), track);
}
