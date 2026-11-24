import { ContentNotFoundError, ModuleSchema } from "@mh/core";
import { describe, expect, test } from "vite-plus/test";
import { bundledModules, createBundledContentSource } from "../src/index.ts";

describe("bundled content", () => {
  test.each(bundledModules.map((raw) => [(raw as { id: string }).id, raw]))(
    "module %s matches the schema",
    (_id, raw) => {
      const result = ModuleSchema.safeParse(raw);
      expect(result.success, result.error?.message).toBe(true);
    },
  );

  test("golf module has the 20 verbs from the client's list", async () => {
    const golf = await createBundledContentSource().getModule("golf");
    expect(golf.items).toHaveLength(20);
    expect(golf.items.every((item) => item.partOfSpeech === "verb")).toBe(true);
    expect(golf.items.slice(0, 3).map((item) => item.lemma)).toEqual(["swing", "putt", "drive"]);
  });

  test("kitchen module has the 21 verbs, each with a clip", async () => {
    const kitchen = await createBundledContentSource().getModule("kitchen");
    expect(kitchen.items).toHaveLength(21);
    expect(kitchen.items.every((item) => item.diagram?.kind === "video")).toBe(true);
    expect(kitchen.items.slice(0, 3).map((item) => item.lemma)).toEqual([
      "open",
      "unscrew",
      "screw",
    ]);
  });

  test("every kitchen verb has its Chinese word and pinyin", async () => {
    const kitchen = await createBundledContentSource().getModule("kitchen");
    for (const item of kitchen.items) {
      expect(item.translation, item.id).toMatchObject({ language: "zh" });
      expect(item.translation?.romanization, item.id).toBeTruthy();
    }
    expect(kitchen.items.find((item) => item.id === "unscrew")?.translation).toEqual({
      language: "zh",
      text: "拧开",
      romanization: "nǐng kāi",
    });
  });

  test("kitchen matching covers all 21 verbs in groups A–D", async () => {
    const kitchen = await createBundledContentSource().getModule("kitchen");
    const groups = kitchen.matching?.groups ?? [];
    expect(groups.map((group) => group.id)).toEqual(["A", "B", "C", "D"]);
    const matched = groups.flatMap((group) => group.pairs.map((pair) => pair.itemId));
    expect(matched.sort()).toEqual(kitchen.items.map((item) => item.id).sort());
  });

  test("Stage 3 shows what each verb acts on in the learner's own language", async () => {
    const source = createBundledContentSource();
    for (const id of ["kitchen", "kitchen-zh"]) {
      const pairs = (await source.getModule(id)).matching?.groups.flatMap((g) => g.pairs) ?? [];
      expect(pairs.every((pair) => pair.translation)).toBe(true);
    }
    const zh = (await source.getModule("kitchen")).matching!.groups[0]!.pairs[0]!;
    expect(zh).toMatchObject({ itemId: "mix", translation: "所有材料" });
    const en = (await source.getModule("kitchen-zh")).matching!.groups[0]!.pairs[0]!;
    expect(en).toMatchObject({ itemId: "mix", translation: "all the ingredients" });
  });

  test("kitchen sequences X and Y each have 10 steps", async () => {
    const kitchen = await createBundledContentSource().getModule("kitchen");
    expect(kitchen.ordering?.sets.map((set) => [set.id, set.steps.length])).toEqual([
      ["X", 10],
      ["Y", 10],
    ]);
  });

  test("kitchen Level 5 uses every verb once, in four groups", async () => {
    const kitchen = await createBundledContentSource().getModule("kitchen");
    const groups = kitchen.phrasal?.groups ?? [];
    expect(groups).toHaveLength(4);
    const used = groups.flatMap((group) => group.items.map((entry) => entry.itemId));
    expect(used.sort()).toEqual(kitchen.items.map((item) => item.id).sort());
  });

  test("kitchen Stage 6 interactive has Student A and Student B 10-question rounds", async () => {
    const kitchen = await createBundledContentSource().getModule("kitchen");
    const rounds = kitchen.interactive?.rounds ?? [];
    expect(rounds.map((r) => [r.id, r.asker, r.turns.length])).toEqual([
      ["1", "A", 10],
      ["2", "B", 10],
    ]);
  });

  test("kitchen Stage 7 milkshake game has 10 sequential steps", async () => {
    const kitchen = await createBundledContentSource().getModule("kitchen");
    expect(kitchen.game?.steps).toHaveLength(10);
    expect(kitchen.game?.steps.at(-1)?.scene).toBe("served");
  });

  test("the Chinese kitchen teaches the same 21 verbs, each with pinyin and English", async () => {
    const source = createBundledContentSource();
    const [en, zh] = await Promise.all([
      source.getModule("kitchen"),
      source.getModule("kitchen-zh"),
    ]);
    expect(zh.targetLanguage).toBe("zh");
    expect(zh.items.map((i) => i.id)).toEqual(en.items.map((i) => i.id));
    for (const item of zh.items) {
      expect(item.romanization, item.id).toBeTruthy();
      expect(item.translation?.language, item.id).toBe("en");
      expect(item.translation?.text, item.id).toBe(en.items.find((e) => e.id === item.id)?.lemma);
    }
    // Every stage the English kitchen has, the Chinese one has too.
    expect(zh.matching?.groups.flatMap((g) => g.pairs)).toHaveLength(21);
    expect(zh.ordering?.sets.map((set) => set.steps.length)).toEqual([10, 10]);
    expect(zh.phrasal?.groups.flatMap((g) => g.items)).toHaveLength(21);
    expect(zh.interactive?.rounds.map((r) => r.turns.length)).toEqual([10, 10]);
    expect(zh.game?.steps).toHaveLength(10);
  });

  test("lists the bundled modules", async () => {
    const list = await createBundledContentSource().listModules();
    expect(list.map((m) => m.id)).toEqual(["kitchen", "kitchen-zh", "golf"]);
  });

  test("unknown modules reject with ContentNotFoundError", async () => {
    await expect(createBundledContentSource().getModule("nope")).rejects.toBeInstanceOf(
      ContentNotFoundError,
    );
  });
});
