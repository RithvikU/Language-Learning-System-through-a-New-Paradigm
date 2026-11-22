import { GameSchema, game } from "@mh/core";
import { describe, expect, test } from "vite-plus/test";

describe("milkshake game logic", () => {
  const sample = GameSchema.parse({
    title: "Make a milkshake",
    steps: [
      {
        id: "step-1",
        itemId: "defrost",
        prompt: "Ice cream is frozen solid.",
        scene: "defrosted",
        choices: [
          { text: "Defrost the ice cream", correct: true },
          {
            text: "Scrape it right away",
            mishap: "frozen",
            caption: "Too hard to scoop!",
          },
        ],
      },
      {
        id: "step-2",
        itemId: "close",
        prompt: "Ingredients are inside.",
        scene: "lid-closed",
        choices: [
          { text: "Close the blender lid", correct: true },
          {
            text: "Push the blend button",
            mishap: "splat",
            caption: "Milkshake went everywhere!",
          },
        ],
      },
    ],
  });

  test("shuffles choices and tracks progressive kitchen scenes", () => {
    const dealt = game.buildGameSteps(sample.steps, () => 0);
    expect(dealt).toHaveLength(2);
    expect(game.sceneBeforeStep(dealt, 0)).toBe("start");
    expect(game.sceneBeforeStep(dealt, 1)).toBe("defrosted");
    expect(game.sceneBeforeStep(dealt, 2)).toBe("lid-closed");
  });

  test("enforces the three-mistake restart threshold", () => {
    expect(game.tooManyMistakes(2)).toBe(false);
    expect(game.tooManyMistakes(3)).toBe(true);
  });

  test("rejects a wrong choice without mishap metadata", () => {
    expect(() =>
      GameSchema.parse({
        title: "Bad",
        steps: [
          {
            id: "1",
            itemId: "open",
            prompt: "Test",
            scene: "start",
            choices: [{ text: "Right", correct: true }, { text: "Missing mishap" }],
          },
        ],
      }),
    ).toThrow();
  });
});
