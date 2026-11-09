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

  test("lists the bundled modules", async () => {
    const list = await createBundledContentSource().listModules();
    expect(list.map((m) => m.id)).toEqual(["golf"]);
  });

  test("unknown modules reject with ContentNotFoundError", async () => {
    await expect(createBundledContentSource().getModule("nope")).rejects.toBeInstanceOf(
      ContentNotFoundError,
    );
  });
});
