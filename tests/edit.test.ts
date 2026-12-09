import { expect, test } from "bun:test";
import { barFor, chosenWords } from "../src/edit.ts";

// Editing a list (issue #5): what the selection bar says, and which of its buttons show and work.

test("the bar says how many are chosen, and asks for some when none is", () => {
  expect(chosenWords(0)).toBe("Choose some");
  expect(chosenWords(1)).toBe("1 chosen");
  expect(chosenWords(12)).toBe("12 chosen");
});

test("an action for one item shows only with one chosen; the others work once any is chosen", () => {
  expect(barFor(0)).toEqual({ one: false, some: false });
  expect(barFor(1)).toEqual({ one: true, some: true });
  expect(barFor(3)).toEqual({ one: false, some: true });
});
