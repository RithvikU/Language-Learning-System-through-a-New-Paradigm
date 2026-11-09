import { describe, expect, test } from "vite-plus/test";
import * as seq from "../src/sequence.ts";

describe("sequence", () => {
  test("starts at the first item with one revealed", () => {
    expect(seq.createSequence(3)).toEqual({ length: 3, index: 0, revealed: 1 });
  });

  test("clamps the starting index", () => {
    expect(seq.createSequence(3, 99).index).toBe(2);
    expect(seq.createSequence(3, -4).index).toBe(0);
  });

  test("next/previous stay within bounds", () => {
    let s = seq.createSequence(2);
    s = seq.next(seq.next(seq.next(s)));
    expect(s.index).toBe(1);
    expect(seq.isAtEnd(s)).toBe(true);
    s = seq.previous(seq.previous(s));
    expect(s.index).toBe(0);
    expect(seq.isAtStart(s)).toBe(true);
  });

  test("revealed only grows, so going back keeps earlier reveals", () => {
    let s = seq.goTo(seq.createSequence(5), 3);
    expect(s.revealed).toBe(4);
    s = seq.first(s);
    expect(s).toMatchObject({ index: 0, revealed: 4 });
    expect(seq.progress(s)).toBeCloseTo(0.8);
  });

  test("returns the same object when nothing changes", () => {
    const s = seq.createSequence(4, 2);
    expect(seq.goTo(s, 2)).toBe(s);
  });

  test("handles empty sequences", () => {
    const s = seq.createSequence(0);
    expect(s).toEqual({ length: 0, index: 0, revealed: 0 });
    expect(seq.progress(seq.next(s))).toBe(0);
  });
});
