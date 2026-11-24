import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vite-plus/test";
import { ZH } from "./i18n-zh.ts";
import { translate, translationLanguage } from "./i18n.ts";

/** Every `t("…")` key in the app's source. */
function keysInSource(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return keysInSource(path);
    if (!/\.tsx?$/.test(name) || name.includes(".test.") || name.startsWith("i18n")) return [];
    const source = readFileSync(path, "utf8");
    return [...source.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1]!);
  });
}

describe("interface translation", () => {
  test("fills slots and falls back to English", () => {
    expect(translate("en", "Stage {n}", { n: 3 })).toBe("Stage 3");
    expect(translate("zh", "Stage {n}", { n: 3 })).toBe("阶段 3");
    expect(translate("zh", "not in the table")).toBe("not in the table");
  });

  test("every interface string has Chinese, with the same slots", () => {
    const keys = [...new Set(keysInSource(join(import.meta.dirname, "..")))];
    expect(keys.length).toBeGreaterThan(100);
    expect(keys.filter((key) => !(key in ZH))).toEqual([]);
    for (const [en, zh] of Object.entries(ZH)) {
      const slots = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
      expect(slots(zh), en).toEqual(slots(en));
    }
  });

  test("a module's translations tell which language the answers are in", () => {
    expect(translationLanguage({ items: [{ translation: { language: "zh" } }] })).toBe("zh");
    expect(translationLanguage({ items: [{ translation: { language: "en" } }] })).toBe("en");
  });
});
