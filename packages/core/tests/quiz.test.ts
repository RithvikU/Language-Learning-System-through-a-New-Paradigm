import { describe, expect, test } from "vite-plus/test";
import { buildQuiz, MISTAKE_LIMIT, scoreQuiz, shuffle, tooManyMistakes } from "../src/quiz.ts";
import { LexicalItemSchema, type LexicalItem } from "../src/schema/lexicon.ts";

const word = (id: string, text?: string): LexicalItem =>
  LexicalItemSchema.parse({
    id,
    lemma: id,
    partOfSpeech: "verb",
    ...(text ? { translation: { language: "zh", text, romanization: `${id}-py` } } : {}),
  });

const items = [
  word("open", "打开"),
  word("close", "关上"),
  word("stir", "搅拌"),
  word("blend", "搅打"),
  word("cut", "切"),
];

/** Small deterministic generator so shuffles are repeatable. */
function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 2 ** 32;
    return seed / 2 ** 32;
  };
}

describe("shuffle", () => {
  test("keeps every value and leaves the input alone", () => {
    const input = [1, 2, 3, 4, 5];
    const out = shuffle(input, seeded(1));
    expect([...out].sort((a, b) => a - b)).toEqual(input);
    expect(input).toEqual([1, 2, 3, 4, 5]);
  });
});

describe("buildQuiz", () => {
  test("asks about every translated item once", () => {
    const quiz = buildQuiz([...items, word("untranslated")], { random: seeded(2) });
    expect(quiz.map((q) => q.itemId).sort()).toEqual(items.map((i) => i.id).sort());
  });

  test("each question has 3 distinct options including the right one", () => {
    for (const q of buildQuiz(items, { random: seeded(3) })) {
      expect(q.options).toHaveLength(3);
      expect(new Set(q.options.map((o) => o.itemId)).size).toBe(3);
      const right = q.options.filter((o) => o.itemId === q.itemId);
      expect(right).toHaveLength(1);
      expect(q.prompt).toBe(q.itemId);
    }
  });

  test("options carry the translation and its romanization", () => {
    const [q] = buildQuiz([items[0]!, items[1]!, items[2]!], { random: seeded(4) });
    const open = q!.options.find((o) => o.itemId === "open");
    expect(open ?? q!.options[0]).toHaveProperty("romanization");
    const all = buildQuiz(items, { random: seeded(4), shuffleQuestions: false });
    expect(all[0]!.options.find((o) => o.itemId === "open")).toEqual({
      itemId: "open",
      text: "打开",
      romanization: "open-py",
    });
  });

  test("keeps list order when shuffling is off", () => {
    const quiz = buildQuiz(items, { shuffleQuestions: false, random: seeded(5) });
    expect(quiz.map((q) => q.itemId)).toEqual(items.map((i) => i.id));
  });

  test("puts the right answer in different positions across questions", () => {
    const positions = buildQuiz(items, { random: seeded(6) }).map((q) =>
      q.options.findIndex((o) => o.itemId === q.itemId),
    );
    expect(new Set(positions).size).toBeGreaterThan(1);
  });

  test("never offers a wrong option with the same text as the answer", () => {
    const dupes = [word("a", "同"), word("b", "同"), word("c", "别"), word("d", "另")];
    for (const q of buildQuiz(dupes, { random: seeded(7) })) {
      const texts = q.options.map((o) => o.text);
      expect(new Set(texts).size).toBe(texts.length);
    }
  });

  test("asks about only questionCount words, with options from the whole list", () => {
    const quiz = buildQuiz(items, { questionCount: 1, random: seeded(8) });
    expect(quiz).toHaveLength(1);
    expect(quiz[0]!.options).toHaveLength(3);
  });

  test("picks a different word across runs", () => {
    const random = seeded(9);
    const asked = new Set(
      Array.from({ length: 20 }, () => buildQuiz(items, { questionCount: 1, random })[0]!.itemId),
    );
    expect(asked.size).toBeGreaterThan(1);
  });

  test("rejects lists too short to fill the options", () => {
    expect(() => buildQuiz(items.slice(0, 2))).toThrow(RangeError);
  });
});

describe("scoreQuiz", () => {
  test("counts first-try answers and lists the misses", () => {
    expect(
      scoreQuiz([
        { itemId: "open", attempts: ["open"] },
        { itemId: "stir", attempts: ["blend", "stir"] },
        { itemId: "cut", attempts: ["cut"] },
      ]),
    ).toEqual({ total: 3, firstTry: 2, missed: ["stir"] });
  });

  test("enforces 3-mistake limit", () => {
    expect(MISTAKE_LIMIT).toBe(3);
    expect(tooManyMistakes(2)).toBe(false);
    expect(tooManyMistakes(3)).toBe(true);
  });
});
