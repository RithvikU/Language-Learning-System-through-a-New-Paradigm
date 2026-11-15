import { describe, expect, test } from "vite-plus/test";
import {
  MISTAKE_LIMIT,
  buildPhrasalRounds,
  phraseText,
  redealPhrasal,
  tooManyMistakes,
} from "../src/phrasal.ts";
import { ModuleSchema, type ModuleInput } from "../src/schema/module.ts";
import { parseParticle } from "../src/schema/phrasal.ts";

function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 2 ** 32;
    return seed / 2 ** 32;
  };
}

const items = ["put", "wash", "plug-in", "defrost"].map((id) => ({
  id,
  lemma: id === "plug-in" ? "plug in" : id,
  partOfSpeech: "verb" as const,
}));

const base: ModuleInput = {
  id: "demo",
  title: "Demo",
  targetLanguage: "en",
  items,
  phrasal: {
    groups: [
      {
        id: "1",
        items: [
          { itemId: "put", particle: "[*in|around|to]", object: "the ice cream" },
          { itemId: "wash", particle: "[*up|in|to]", object: "the glasses" },
          { itemId: "plug-in", verb: "plug", particle: "[*in|down|on]", object: "the cord" },
          { itemId: "defrost", object: "the berries" },
        ],
      },
    ],
  },
};

const copy = (input: ModuleInput): ModuleInput => JSON.parse(JSON.stringify(input));

describe("phrasal data", () => {
  test("accepts valid groups", () => {
    expect(ModuleSchema.safeParse(base).success).toBe(true);
  });

  test("parseParticle reads the choices and answer", () => {
    expect(parseParticle("[*in|around|to]")).toEqual({
      choices: ["in", "around", "to"],
      answer: "in",
    });
    expect(() => parseParticle("put [*in|to]")).toThrow();
    expect(() => parseParticle("[in|to]")).toThrow();
  });

  test("rejects unknown words, repeats, and repeated objects", () => {
    const unknown = copy(base);
    unknown.phrasal!.groups[0]!.items[0]!.itemId = "nope";
    expect(ModuleSchema.safeParse(unknown).success).toBe(false);

    const twice = copy(base);
    twice.phrasal!.groups[0]!.items[1]!.itemId = "put";
    expect(ModuleSchema.safeParse(twice).success).toBe(false);

    const sameObject = copy(base);
    sameObject.phrasal!.groups[0]!.items[1]!.object = "the ice cream";
    expect(ModuleSchema.safeParse(sameObject).success).toBe(false);

    const badParticle = copy(base);
    badParticle.phrasal!.groups[0]!.items[0]!.particle = "[in|around]";
    expect(ModuleSchema.safeParse(badParticle).success).toBe(false);
  });
});

describe("phrasal rounds", () => {
  const parsed = ModuleSchema.parse(base);
  const groups = parsed.phrasal!.groups;

  test("builds rows with verbs and prepositions, objects never lined up", () => {
    for (let seed = 0; seed < 50; seed++) {
      const [round] = buildPhrasalRounds(groups, parsed.items, seeded(seed));
      expect(round!.rows.map((row) => row.itemId)).toEqual(["put", "wash", "plug-in", "defrost"]);
      expect(round!.objects.map((o) => o.itemId)).not.toEqual([
        "put",
        "wash",
        "plug-in",
        "defrost",
      ]);
      expect(round!.rows[0]!.particle!.choices.sort()).toEqual(["around", "in", "to"]);
    }
  });

  test("phraseText uses the verb override and skips a missing preposition", () => {
    const [round] = buildPhrasalRounds(groups, parsed.items, seeded(1));
    expect(round!.rows.map(phraseText)).toEqual(["put in", "wash up", "plug in", "defrost"]);
  });

  test("redeal keeps the same rows and objects", () => {
    const [round] = buildPhrasalRounds(groups, parsed.items, seeded(2));
    const again = redealPhrasal(round!, seeded(9));
    expect(again.rows.map(phraseText)).toEqual(round!.rows.map(phraseText));
    expect(again.objects.map((o) => o.text).sort()).toEqual(
      round!.objects.map((o) => o.text).sort(),
    );
  });

  test("the third mistake restarts the group", () => {
    expect(MISTAKE_LIMIT).toBe(3);
    expect(tooManyMistakes(2)).toBe(false);
    expect(tooManyMistakes(3)).toBe(true);
  });
});
