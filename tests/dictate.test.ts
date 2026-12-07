// Dictated words go in at the cursor, between what is there, with a space where they would run together.
import { expect, test } from "bun:test";
import { placeWords } from "../src/dictate-words.ts";

test("into an empty box", () => {
  expect(placeWords("", "hello there", "")).toEqual({ value: "hello there", caret: 11 });
});

test("after words, with a space", () => {
  expect(placeWords("Dear Ada,", "thank you", "")).toEqual({ value: "Dear Ada, thank you", caret: 19 });
});

test("no second space after one already there", () => {
  expect(placeWords("Dear Ada, ", "thank you", "")).toEqual({ value: "Dear Ada, thank you", caret: 19 });
  expect(placeWords("Line one\n", "two", "")).toEqual({ value: "Line one\ntwo", caret: 12 });
});

test("in the middle, kept apart from what follows", () => {
  expect(placeWords("one", "two", "three")).toEqual({ value: "one two three", caret: 7 });
  expect(placeWords("one ", "two", " three")).toEqual({ value: "one two three", caret: 7 });
});

test("nothing said leaves the box as it was", () => {
  expect(placeWords("one", "  ", " three")).toEqual({ value: "one three", caret: 3 });
});

test("the words are trimmed", () => {
  expect(placeWords("a", " b ", "")).toEqual({ value: "a b", caret: 3 });
});
