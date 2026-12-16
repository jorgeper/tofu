import { expect, test } from "bun:test";
import { answerOf, joinWords } from "../src/answer.ts";

// Answer parts (issue #18): the line of words an answer gives back, the same as a person could have typed.

test("words are joined as a sentence lists them", () => {
  expect(joinWords([])).toBe("");
  expect(joinWords(["a"])).toBe("a");
  expect(joinWords(["a", "b"])).toBe("a and b");
  expect(joinWords(["a", "b", "c"])).toBe("a, b and c");
  expect(joinWords(["a", "b"], "y")).toBe("a y b");
});

const items = [{ text: "Weekly review", sub: "9:00" }, { text: "Design crit", words: "the crit" }, { text: "Planning" }];

test("an answer is the places ticked, in order and once each, with their words", () => {
  expect(answerOf(items, [2, 0, 2])).toEqual({ picked: [0, 2], words: "Weekly review and Planning" });
  expect(answerOf(items, [1])).toEqual({ picked: [1], words: "the crit" });
});

test("places past the list, or not whole, are left out", () => {
  expect(answerOf(items, [5, -1, 1.5, 0]).picked).toEqual([0]);
});

test("none ticked is an answer of its own", () => {
  expect(answerOf(items, [])).toEqual({ picked: [], words: "none" });
  expect(answerOf(items, [], { none: "ninguna" }).words).toBe("ninguna");
});
