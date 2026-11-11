import { describe, expect, test } from "vite-plus/test";
import { presentationModes, resolvePresentationMode } from "./registry.tsx";

describe("presentation mode registry", () => {
  test("offers the four tastes, with unique ids", () => {
    const ids = presentationModes.map((mode) => mode.id);
    expect(ids).toEqual(["words", "focus", "overview", "build-up"]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("falls back to the first mode for unknown (e.g. stale saved) ids", () => {
    expect(resolvePresentationMode("removed-mode").id).toBe("words");
    expect(resolvePresentationMode("overview").id).toBe("overview");
  });
});
