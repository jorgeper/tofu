import { expect, test } from "bun:test";
import { foldable } from "../src/fold.ts";

const b = (label: string, keep?: boolean) => ({ label, keep });
const names = (list: { label: string }[]) => list.map((x) => x.label);

test("the buttons not kept go under the dots, in their order", () => {
  expect(names(foldable([b("Download"), b("Copy link"), b("Full screen", true)]))).toEqual(["Download", "Copy link"]);
  expect(names(foldable([b("Download"), b("Copy link")]))).toEqual(["Download", "Copy link"]);
});

test("a single one stays in sight: the dots would take its room", () => {
  expect(foldable([b("Download")])).toEqual([]);
  expect(foldable([b("Download"), b("Full screen", true)])).toEqual([]);
});

test("with all of them kept, or none given, nothing folds", () => {
  expect(foldable([b("Star", true), b("Full screen", true)])).toEqual([]);
  expect(foldable([])).toEqual([]);
});
