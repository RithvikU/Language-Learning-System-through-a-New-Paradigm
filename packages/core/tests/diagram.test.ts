import { describe, expect, test } from "vite-plus/test";
import { DiagramSpecSchema } from "../src/index.ts";

describe("DiagramSpecSchema", () => {
  test("fills side-view defaults", () => {
    const spec = DiagramSpecSchema.parse({
      kind: "ball-flight-side",
      shot: { carry: 0.5, apex: 0.4, roll: 0.1 },
    });
    expect(spec).toMatchObject({
      lie: "fairway",
      start: 0.08,
      contact: "clean",
      club: "iron",
      holed: false,
      tone: "normal",
    });
  });

  test("accepts each kind", () => {
    const specs = [
      { kind: "ball-flight-top", launch: 10, curve: -20, distance: 0.8 },
      { kind: "golfer", motion: "swing" },
      { kind: "closeup", subject: "tee-up" },
      { kind: "frames", frames: ["frames/a.jpg", "frames/b.jpg"] },
      { kind: "video", src: "media/a.mp4" },
    ];
    for (const spec of specs) expect(DiagramSpecSchema.safeParse(spec).success).toBe(true);
  });

  test("rejects unknown kinds and out-of-range values", () => {
    expect(DiagramSpecSchema.safeParse({ kind: "hologram" }).success).toBe(false);
    expect(
      DiagramSpecSchema.safeParse({
        kind: "ball-flight-side",
        shot: { carry: 1.4, apex: 0, roll: 0 },
      }).success,
    ).toBe(false);
    expect(DiagramSpecSchema.safeParse({ kind: "golfer", motion: "moonwalk" }).success).toBe(false);
  });
});
