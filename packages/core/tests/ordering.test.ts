import { describe, expect, test } from "vite-plus/test";
import {
  MISTAKE_LIMIT,
  buildOrderingRounds,
  checkOrder,
  allInPlace,
  firstBrokenRule,
  tooManyMistakes,
  redeal,
  stepText,
} from "../src/ordering.ts";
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

  test("redeal keeps every card and never deals them in order", () => {
    const [round] = buildOrderingRounds(sets, seeded(3));
    for (let seed = 0; seed < 50; seed++) {
      const again = redeal(round!, seeded(seed));
      expect(again.setId).toBe("X");
      expect(again.cards.map((c) => c.id).sort()).toEqual(["X-1", "X-2", "X-3"]);
      expect(again.cards.map((c) => c.position)).not.toEqual([1, 2, 3]);
    }
  });
});

describe("allInPlace", () => {
  const result = (wrong: number) =>
    Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`X-${i + 1}`, i >= wrong]));

  test("only an order with every step in place passes", () => {
    expect(MISTAKE_LIMIT).toBe(3);
    expect(allInPlace(result(0))).toBe(true);
    expect(allInPlace(result(1))).toBe(false);
    expect(allInPlace(result(10))).toBe(false);
  });
});

describe("verb mistakes", () => {
  test("the third wrong verb is too many", () => {
    expect(tooManyMistakes(2)).toBe(false);
    expect(tooManyMistakes(3)).toBe(true);
  });

  test("dealing shuffles each blank's choices but keeps the answer", () => {
    const sets = [{ id: "X", steps: ["[*Make|Close|Pour|Cut] a shake", "[*Drink|Wash] it"] }];
    const firsts = new Set<string>();
    for (let seed = 0; seed < 30; seed++) {
      const [round] = buildOrderingRounds(sets, seeded(seed));
      const card = round!.cards.find((c) => c.position === 1)!;
      const blank = card.parts[0]!;
      if (blank.kind !== "blank") throw new Error("expected a blank");
      expect([...blank.choices].sort()).toEqual(["Close", "Cut", "Make", "Pour"]);
      expect(blank.answer).toBe("Make");
      firsts.add(blank.choices[0]!);
    }
    expect(firsts.size).toBeGreaterThan(1);
  });

  test("precedence rules accept any logically valid order and pinpoint violated pairs", () => {
    const [round] = buildOrderingRounds(
      [
        {
          id: "X",
          label: "Prep",
          steps: [
            "Let's [*make|close] a milkshake",
            "[*Defrost|Pour] the ice cream",
            "[*Cut|Drink] and [*peel|close] some fruit",
            "[*Plug in|Wash] the electrical cord",
            "[*Put|Close] in the fruit",
            "[*Scrape|Close] the ice cream",
            "[*Pour|Wash] the milk",
            "[*Open|Cut] the jar of honey",
            "[*Unscrew|Peel] the sugar-jar lid",
            "[*Add|Defrost] in the sugar",
          ],
          rules: [
            [1, 2],
            [1, 3],
            [1, 4],
            [1, 5],
            [1, 6],
            [1, 7],
            [1, 8],
            [1, 9],
            [1, 10],
            [2, 6],
            [3, 5],
            [9, 10],
          ],
        },
      ],
      seeded(10),
    );
    // MH's exact 11/21 ordering: Let's make -> Plug in -> Unscrew -> Add -> Defrost -> Scrape -> Cut & peel -> Put in -> Pour milk -> Open honey
    const mhOrder = ["X-1", "X-4", "X-9", "X-10", "X-2", "X-6", "X-3", "X-5", "X-7", "X-8"];
    const passed = checkOrder(round!, mhOrder);
    expect(allInPlace(passed)).toBe(true);
    expect(firstBrokenRule(round!, mhOrder)).toBeNull();

    // Swapping Unscrew (X-9) and Add (X-10) violates [9, 10] and marks only X-9 and X-10 false
    const badOrder = ["X-1", "X-4", "X-10", "X-9", "X-2", "X-6", "X-3", "X-5", "X-7", "X-8"];
    const badResult = checkOrder(round!, badOrder);
    expect(allInPlace(badResult)).toBe(false);
    expect(badResult["X-1"]).toBe(true);
    expect(badResult["X-9"]).toBe(false);
    expect(badResult["X-10"]).toBe(false);
    expect(firstBrokenRule(round!, badOrder)).toMatchObject({
      beforeId: "X-9",
      afterId: "X-10",
      beforeText: "Unscrew the sugar-jar lid",
      afterText: "Add in the sugar",
    });
  });
});
