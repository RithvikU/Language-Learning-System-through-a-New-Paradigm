import type { ActivityLog } from "@mh/core";
import { describe, expect, test } from "vite-plus/test";
import { createBrowserActivityLog, withAnalytics } from "./activity-log.ts";

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, value),
  };
}

describe("activity log with analytics", () => {
  test("keeps the browser copy and sends each event by its type", async () => {
    const sent: { event: string; properties: Record<string, unknown> }[] = [];
    const log: ActivityLog = withAnalytics(
      createBrowserActivityLog(memoryStorage()),
      (event, properties) => sent.push({ event, properties }),
    );

    log.record({
      type: "quiz_answer",
      moduleId: "kitchen",
      quizId: "q1",
      itemId: "open",
      chosenItemId: "close",
      correct: false,
      attempt: 1,
      msSinceShown: 1200,
    });

    const stored = await log.list();
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({ type: "quiz_answer", itemId: "open", correct: false });
    expect(sent).toEqual([
      {
        event: "quiz_answer",
        properties: {
          moduleId: "kitchen",
          quizId: "q1",
          itemId: "open",
          chosenItemId: "close",
          correct: false,
          attempt: 1,
          msSinceShown: 1200,
        },
      },
    ]);
  });
});
