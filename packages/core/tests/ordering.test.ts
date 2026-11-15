import { describe, expect, test } from "vite-plus/test";
import { buildOrderingRounds, checkOrder, stepText } from "../src/ordering.ts";
import { OrderingSchema, parseStep } from "../src/schema/ordering.ts";

function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 2 ** 32;
    return seed / 2 ** 32;
  };
}

describe("parseStep", () => {
  test("splits text and blanks, with the starred answer", () => {
    expect(parseStep("Let's [scrape|*make|close] a milkshake")).toEqual([
      { kind: "text", text: "Let's " },
      { kind: "blank", choices: ["scrape", "make", "close"], answer: "make" },
      { kind: "text", text: " a milkshake" },
    ]);
  });

  test("handles two blanks and multi-word choices", () => {
    const parts = parseStep("[Push|*Cut|Drink] and [close|mix|*peel] some fruit");
    expect(parts.filter((p) => p.kind === "blank")).toHaveLength(2);
    expect(parseStep("[*Plug in|Wash|Pour] the cord")[0]).toEqual({
      kind: "blank",
      choices: ["Plug in", "Wash", "Pour"],
      answer: "Plug in",
    });
  });

  test.each([
    ["no star", "[make|close] it", "exactly one"],
    ["two stars", "[*make|*close] it", "exactly one"],
    ["one choice", "[*make] it", "at least two"],
    ["repeat", "[*make|make] it", "repeats"],
    ["no blank", "just text", "no [choices]"],
    ["stray bracket", "[*make|close] it]", "unmatched"],
  ])("rejects %s", (_name, line, message) => {
    expect(() => parseStep(line)).toThrow(message);
  });

  test("the schema reports a bad line instead of crashing", () => {
    const result = OrderingSchema.safeParse({
      sets: [{ id: "X", steps: ["[a|b] c", "[*a|b] c"] }],
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toContain("exactly one");
  });
});

describe("rounds", () => {
  const sets = [
    { id: "X", steps: ["[*Make|Close] a shake", "[*Pour|Cut] the milk", "[*Drink|Wash] it"] },
  ];

  test("deals every card, never already in order", () => {
    for (let seed = 0; seed < 50; seed++) {
      const [round] = buildOrderingRounds(sets, seeded(seed));
      expect(round!.cards.map((c) => c.position).sort((a, b) => a - b)).toEqual([1, 2, 3]);
      expect(round!.cards.map((c) => c.position)).not.toEqual([1, 2, 3]);
    }
  });

  test("stepText fills in the right verbs", () => {
    const [round] = buildOrderingRounds(sets, seeded(1));
    const first = round!.cards.find((c) => c.position === 1)!;
    expect(stepText(first)).toBe("Make a shake");
    expect(first.id).toBe("X-1");
  });

  test("checkOrder marks each card right or wrong", () => {
    const [round] = buildOrderingRounds(sets, seeded(2));
    expect(checkOrder(round!, ["X-1", "X-2", "X-3"])).toEqual({
      "X-1": true,
      "X-2": true,
      "X-3": true,
    });
    expect(checkOrder(round!, ["X-2", "X-1", "X-3"])).toEqual({
      "X-2": false,
      "X-1": false,
      "X-3": true,
    });
  });
});
