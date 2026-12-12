// What leaves with a page when it pops out: the pages of its class.
import { expect, test } from "bun:test";
import { classTail } from "../src/page-class.ts";

type PageRef = { kind: string };

// Kinds and their classes: a menu of no class, tasks and one task, a document, and a note of no class.
const CLASSES: Record<string, string | undefined> = { home: undefined, tasks: "tasks", task: "tasks", doc: "docs", note: undefined };
const pages = (ref: PageRef) => (ref.kind in CLASSES ? { class: CLASSES[ref.kind] } : null);
const stack = (...kinds: string[]): PageRef[] => kinds.map((kind) => ({ kind }));
const kinds = (refs: PageRef[]) => refs.map((r) => r.kind);

test("a stack of no class goes whole", () => {
  expect(kinds(classTail(pages, stack("home", "note")))).toEqual(["home", "note"]);
});

test("the pages of the last page's class go, and what is under them stays", () => {
  expect(kinds(classTail(pages, stack("home", "tasks", "task")))).toEqual(["tasks", "task"]);
  expect(kinds(classTail(pages, stack("home", "tasks")))).toEqual(["tasks"]);
});

test("a page of another class under them stays behind", () => {
  expect(kinds(classTail(pages, stack("tasks", "doc", "tasks", "task")))).toEqual(["tasks", "task"]);
});

test("a page of no class opened among them goes with them", () => {
  expect(kinds(classTail(pages, stack("home", "tasks", "note", "task")))).toEqual(["tasks", "note", "task"]);
  expect(kinds(classTail(pages, stack("home", "tasks", "task", "note")))).toEqual(["tasks", "task", "note"]);
});

test("a page that is no longer there counts as one of no class", () => {
  expect(kinds(classTail(pages, stack("tasks", "gone", "task")))).toEqual(["tasks", "gone", "task"]);
});
