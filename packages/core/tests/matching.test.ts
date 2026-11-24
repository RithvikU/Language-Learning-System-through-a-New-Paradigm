import { describe, expect, test } from "vite-plus/test";
import {
  buildRounds,
  isMatch,
  MISTAKE_LIMIT,
  redealRound,
  scoreRound,
  tooManyMistakes,
} from "../src/matching.ts";
import { ModuleSchema, type ModuleInput } from "../src/schema/module.ts";

const base: ModuleInput = {
  id: "demo",
  title: "Demo",
  targetLanguage: "en",
  items: ["mix", "wash", "close", "open", "push"].map((id) => ({
    id,
    lemma: id,
    partOfSpeech: "verb" as const,
  })),
  matching: {
    groups: [
      {
        id: "A",
        pairs: [
          { itemId: "mix", phrase: "it all together" },
          { itemId: "wash", phrase: "the glasses" },
          { itemId: "close", phrase: "the fridge door" },
        ],
      },
      {
        id: "B",
        pairs: [
          { itemId: "open", phrase: "the sugar container" },
          { itemId: "push", phrase: "the blender button" },
        ],
      },
    ],
  },
};

/** Deep copy for editing in a test (core has no DOM, so no structuredClone). */
const copy = (input: ModuleInput): ModuleInput => JSON.parse(JSON.stringify(input));

function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 2 ** 32;
    return seed / 2 ** 32;
  };
}

describe("matching data", () => {
  test("accepts valid groups", () => {
    expect(ModuleSchema.safeParse(base).success).toBe(true);
  });

  test("rejects a pair for a word that doesn't exist", () => {
    const bad = copy(base);
    bad.matching!.groups[0]!.pairs[0]!.itemId = "fly";
    expect(ModuleSchema.safeParse(bad).error?.issues[0]?.message).toContain('unknown item "fly"');
  });

  test("rejects a word matched twice", () => {
    const bad = copy(base);
    bad.matching!.groups[1]!.pairs[0]!.itemId = "mix";
    expect(ModuleSchema.safeParse(bad).error?.issues[0]?.message).toContain("matched twice");
  });

  test("rejects the same phrase twice in one group", () => {
    const bad = copy(base);
    bad.matching!.groups[0]!.pairs[1]!.phrase = "it all together";
    expect(ModuleSchema.safeParse(bad).error?.issues[0]?.message).toContain("repeats in group A");
  });
});

describe("buildRounds", () => {
  const module = ModuleSchema.parse(base);

  test("one round per group, words in order, phrases shuffled", () => {
    const rounds = buildRounds(module.matching!.groups, module.items, seeded(1));
    expect(rounds.map((r) => r.groupId)).toEqual(["A", "B"]);
    expect(rounds[0]!.words.map((w) => w.itemId)).toEqual(["mix", "wash", "close"]);
    expect(rounds[0]!.phrases.map((p) => p.itemId).sort()).toEqual(["close", "mix", "wash"]);
  });

  test("phrases never line up exactly with the words", () => {
    for (let seed = 0; seed < 50; seed++) {
      for (const round of buildRounds(module.matching!.groups, module.items, seeded(seed))) {
        const aligned = round.words.every((w, i) => round.phrases[i]!.itemId === w.itemId);
        expect(aligned).toBe(false);
      }
    }
  });

  test("words show their lemma and phrases their text", () => {
    const [round] = buildRounds(module.matching!.groups, module.items, seeded(2));
    expect(round!.words[0]).toEqual({ itemId: "mix", text: "mix" });
    expect(round!.phrases.find((p) => p.itemId === "mix")?.text).toBe("it all together");
  });

  test("phrases show their translation when there is one", () => {
    const translated = ModuleSchema.parse({
      ...base,
      matching: {
        groups: base.matching!.groups.map((g) => ({
          ...g,
          pairs: g.pairs.map((p) => ({ ...p, translation: `${p.phrase} (zh)` })),
        })),
      },
    });
    const [round] = buildRounds(translated.matching!.groups, translated.items, seeded(2));
    expect(round!.phrases.find((p) => p.itemId === "mix")?.text).toBe("it all together (zh)");
  });
});

test("isMatch compares the word with the phrase's word", () => {
  expect(isMatch("mix", "mix")).toBe(true);
  expect(isMatch("mix", "wash")).toBe(false);
});

test("scoreRound counts words matched with no wrong try", () => {
  const module = ModuleSchema.parse(base);
  const [round] = buildRounds(module.matching!.groups, module.items, seeded(3));
  expect(scoreRound(round!, { wash: 2 })).toEqual({ total: 3, firstTry: 2 });
});

test("redealRound reshuffles phrases without aligning all pairs and enforces mistake limit", () => {
  const module = ModuleSchema.parse(base);
  const [round] = buildRounds(module.matching!.groups, module.items, seeded(4));
  const redealt = redealRound(round!, seeded(9));
  expect(redealt.words).toEqual(round!.words);
  expect(redealt.phrases.map((p) => p.itemId).sort()).toEqual(["close", "mix", "wash"]);
  expect(redealt.words.every((w, i) => redealt.phrases[i]!.itemId === w.itemId)).toBe(false);
  expect(MISTAKE_LIMIT).toBe(3);
  expect(tooManyMistakes(2)).toBe(false);
  expect(tooManyMistakes(3)).toBe(true);
});
