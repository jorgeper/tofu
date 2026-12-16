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

import { eachWords, formWords, matches, orderWords, slotWords } from "../src/answer.ts";

test("slots say their heading and time, in the grid's order", () => {
  const cols = [{ name: "Tue 17", slots: ["9:30", "13:00"] }, { name: "Wed 18", slots: ["14:30"] }];
  expect(slotWords(cols, [[1, 0], [0, 0]])).toBe("Tue 17 at 9:30 and Wed 18 at 14:30");
  expect(slotWords(cols, [[5, 5]])).toBe("none");
});

test("a form says each field that has a value, and leaves out the empty ones", () => {
  expect(formWords([{ label: "Day" }, { label: "Time" }, { label: "People" }], ["Friday", "", " 4 "])).toBe("Day: Friday; People: 4");
});

test("one choice for each row says the rows set", () => {
  const rows = [{ text: "Ana" }, { text: "IT" }, { text: "Newsletter" }];
  expect(eachWords(rows, ["Reply", "Later", "Archive"], [0, null, 2])).toBe("Ana: Reply; Newsletter: Archive");
  expect(eachWords(rows, ["Reply"], [null, null, null], "nothing yet")).toBe("nothing yet");
});

test("an order is said first to last", () => {
  expect(orderWords([{ text: "a" }, { text: "b" }, { text: "c" }], [2, 0, 1])).toBe("c, then a, then b");
});

test("the filter matches every word typed, anywhere in a row's words", () => {
  expect(matches({ text: "Alex Moreno", sub: "Design systems" }, "design alex")).toBe(true);
  expect(matches({ text: "Alex Chen", sub: "Sales" }, "design")).toBe(false);
  expect(matches({ text: "Anyone" }, "  ")).toBe(true);
});
