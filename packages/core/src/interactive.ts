import type { InteractiveRound, PartnerRole } from "./schema/interactive.ts";
import { parseParticle } from "./schema/phrasal.ts";

/**
 * Level 6 — partner Q&A pure logic and deterministic PeerJS lobby addressing.
 *
 * Keeping the slot-addressing and turn state pure here means both connected
 * browsers agree on roles, turn order, and slot rollover without a server.
 */

export const LOBBY_SLOT_COUNT = 5;

export interface PartnerTurn {
  /** 1-based number within the round, matching MH's worksheet ("1..10"). */
  number: number;
  question: string;
  choices: string[];
  answer: string;
}

export interface PartnerRound {
  id: string;
  asker: PartnerRole;
  responder: PartnerRole;
  turns: PartnerTurn[];
}

export const otherRole = (role: PartnerRole): PartnerRole => (role === "A" ? "B" : "A");

/** Parses a module's interactive rounds into ready-to-play turns. */
export function buildPartnerRounds(rounds: readonly InteractiveRound[]): PartnerRound[] {
  return rounds.map((round) => ({
    id: round.id,
    asker: round.asker,
    responder: otherRole(round.asker),
    turns: round.turns.map((turn, index) => {
      const { choices, answer } = parseParticle(turn.options);
      return {
        number: index + 1,
        question: turn.question,
        choices,
        answer,
      };
    }),
  }));
}

/** Whether `role` speaks the questions or clicks the answers in `round`. */
export function dutyInRound(role: PartnerRole, round: PartnerRound): "asker" | "responder" {
  return round.asker === role ? "asker" : "responder";
}

/** Normalizes a user-typed room code into a safe alphanumeric slug. */
export function normalizeRoomCode(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 12);
}

/**
 * Deterministic PeerJS host ID for auto-matchmaking slots (`slot` 1..N) or a
 * private room code. The first learner claims this ID as Student A; the second
 * sees `unavailable-id` and connects to it as Student B.
 */
export function hostPeerId(moduleId: string, slotOrRoom: number | string): string {
  if (typeof slotOrRoom === "number") {
    return `mh-p2-${moduleId}-lobby-${slotOrRoom}`;
  }
  const clean = normalizeRoomCode(slotOrRoom);
  return `mh-p2-${moduleId}-room-${clean || "default"}`;
}
