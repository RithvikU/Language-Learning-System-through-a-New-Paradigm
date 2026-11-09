import { describe, expect, test } from "vite-plus/test";
import { ModuleSchema, summarizeModule, type ModuleInput } from "../src/index.ts";

const base: ModuleInput = {
  id: "demo",
  title: "Demo",
  targetLanguage: "en",
  items: [
    { id: "run", lemma: "run", partOfSpeech: "verb", definition: "To move fast on foot." },
    { id: "jump", lemma: "jump", partOfSpeech: "verb", definition: "To push off the ground." },
  ],
};

describe("ModuleSchema", () => {
  test("applies defaults", () => {
    const module = ModuleSchema.parse(base);
    expect(module.items[0]?.variants).toEqual([]);
    expect(module.appearance.hue).toBe(250);
  });

  test("rejects duplicate item ids", () => {
    const result = ModuleSchema.safeParse({
      ...base,
      items: [...base.items, { ...base.items[0]! }],
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["items", 2, "id"]);
  });

  test("rejects non-slug ids", () => {
    expect(ModuleSchema.safeParse({ ...base, id: "Golf Module" }).success).toBe(false);
  });
});

test("summarizeModule keeps listing fields only", () => {
  const summary = summarizeModule(ModuleSchema.parse(base));
  expect(summary).toEqual({ id: "demo", title: "Demo", targetLanguage: "en", itemCount: 2 });
});
