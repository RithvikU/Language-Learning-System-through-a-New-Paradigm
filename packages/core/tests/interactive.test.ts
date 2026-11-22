import { InteractiveSchema, interactive } from "@mh/core";
import { describe, expect, test } from "vite-plus/test";

describe("interactive partner Q&A", () => {
  const sample = InteractiveSchema.parse({
    rounds: [
      {
        id: "1",
        asker: "A",
        turns: [
          {
            question: "What do you do to fruit?",
            options: "[*You peel it|You pour it|You open it]",
          },
          {
            question: "Where would you plug an electrical cord?",
            options: "[Into a wall|*Into a socket|Into a hole]",
          },
        ],
      },
      {
        id: "2",
        asker: "B",
        turns: [
          {
            question: "What do you do to glasses when you have finished drinking?",
            options: "[You defrost them|*You wash them|You close them]",
          },
        ],
      },
    ],
  });

  test("builds rounds with opposite responder roles and parsed choices", () => {
    const built = interactive.buildPartnerRounds(sample.rounds);
    expect(built[0]?.asker).toBe("A");
    expect(built[0]?.responder).toBe("B");
    expect(built[0]?.turns[0]).toEqual({
      number: 1,
      question: "What do you do to fruit?",
      choices: ["You peel it", "You pour it", "You open it"],
      answer: "You peel it",
    });
    expect(built[1]?.asker).toBe("B");
    expect(built[1]?.responder).toBe("A");
  });

  test("swaps duties between Student A and Student B across rounds", () => {
    const built = interactive.buildPartnerRounds(sample.rounds);
    expect(interactive.dutyInRound("A", built[0]!)).toBe("asker");
    expect(interactive.dutyInRound("B", built[0]!)).toBe("responder");
    expect(interactive.dutyInRound("A", built[1]!)).toBe("responder");
    expect(interactive.dutyInRound("B", built[1]!)).toBe("asker");
  });

  test("formats deterministic lobby slot and room PeerJS IDs", () => {
    expect(interactive.hostPeerId("kitchen", 1)).toBe("mh-p2-kitchen-lobby-1");
    expect(interactive.hostPeerId("kitchen", " 47-20! ")).toBe("mh-p2-kitchen-room-4720");
  });

  test("rejects malformed option brackets", () => {
    expect(() =>
      InteractiveSchema.parse({
        rounds: [{ id: "1", asker: "A", turns: [{ question: "Hi?", options: "[OnlyOne]" }] }],
      }),
    ).toThrow();
  });
});
