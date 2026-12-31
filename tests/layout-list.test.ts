import { expect, test } from "bun:test";
import { deleteLayout, type Layout, type LayoutChange, LayoutList, layoutPicture, layoutsFrom, renameLayout, saveLayout } from "../src/layout-list.ts";

// Layouts saved under names (issue #38): the list and what is done to it, its store, and the small pictures.

const arr = (...pages: string[]) => ({ root: { id: "n1", dir: "row" as const, items: ["main", ...pages] }, w: {}, stacks: Object.fromEntries(pages.map((p) => [p, [{ kind: p }]])), next: 5 });
const two: Layout[] = [{ name: "Morning", arrangement: arr("p1") }, { name: "Evening", arrangement: arr("p2") }];
const names = (list: Layout[]) => list.map((l) => l.name);

test("a new name goes last, and one that is there is saved over in its place, big letters or small", () => {
  expect(names(saveLayout(two, " Noon ", arr("p3")))).toEqual(["Morning", "Evening", "Noon"]);
  const over = saveLayout(two, "morning", arr("p3"));
  expect(names(over)).toEqual(["morning", "Evening"]);
  expect(over[0]!.arrangement).toEqual(arr("p3"));
  expect(two[0]!.arrangement).toEqual(arr("p1"));
});

test("a rename keeps the place and the arrangement; another layout of the new name goes", () => {
  expect(renameLayout(two, "Morning", "Early")).toEqual([{ name: "Early", arrangement: arr("p1") }, two[1]!]);
  expect(renameLayout(two, "Morning", "MORNING")).toEqual([{ name: "MORNING", arrangement: arr("p1") }, two[1]!]);
  expect(renameLayout(two, "Morning", "Evening")).toEqual([{ name: "Evening", arrangement: arr("p1") }]);
  expect(names(deleteLayout(two, "Morning"))).toEqual(["Evening"]);
});

test("what a store gives is cleaned, and an arrangement is kept as it is, with what is not known of it", () => {
  const more = { ...arr("p1"), later: { p1: true } };
  expect(layoutsFrom([null, 3, { name: " " }, { name: "No arrangement" }, { name: "A", arrangement: more }, { name: "a", arrangement: arr() }])).toEqual([{ name: "A", arrangement: more }] as Layout[]);
  for (const bad of [null, undefined, "x", {}]) expect(layoutsFrom(bad)).toEqual([]);
});

test("the picture has a box for each page where the desk has it, as big as it was dragged", () => {
  const kept = { root: { id: "n1", dir: "row", items: ["main", { id: "n2", dir: "col", items: ["p1", "p2"] }] }, w: { main: 3, p1: -1 } };
  expect(layoutPicture(kept, 42, 22)).toEqual([
    { x: 0, y: 0, w: 30, h: 22, main: true },
    { x: 32, y: 0, w: 10, h: 10, main: false },
    { x: 32, y: 12, w: 10, h: 10, main: false },
  ]);
  for (const bad of [null, {}, { root: 4, w: 7 }]) expect(layoutPicture(bad, 42, 22)).toEqual([{ x: 0, y: 0, w: 42, h: 22, main: true }]);
});

test("the store is given each save, rename and delete, with the whole list", async () => {
  const got: [string[], LayoutChange][] = [];
  const list = new LayoutList({ load: async () => two, save: (all, change) => void got.push([names(all), change]) }, () => {});
  await list.read();
  await list.save("Noon", arr("p3"));
  await list.rename("Noon", "Lunch");
  await list.delete("Morning");
  expect(got).toEqual([
    [["Morning", "Evening", "Noon"], { did: "save", name: "Noon" }],
    [["Morning", "Evening", "Lunch"], { did: "rename", name: "Lunch", was: "Noon" }],
    [["Evening", "Lunch"], { did: "delete", name: "Morning" }],
  ]);
  list.take([two[0]]);
  expect(names(list.all)).toEqual(["Morning"]);
  expect(got.length).toBe(3);
});

test("a change that could not be kept is taken back", async () => {
  const list = new LayoutList({ load: () => two, save: () => Promise.reject(new Error("offline")) }, () => {});
  await list.read();
  const done = list.delete("Morning");
  expect(names(list.all)).toEqual(["Evening"]);
  expect(await done).toBe(false);
  expect(names(list.all)).toEqual(["Morning", "Evening"]);
});

test("nothing is saved over a list that could not be read", async () => {
  let fails = true;
  let saves = 0;
  const list = new LayoutList({ load: () => { if (fails) throw new Error("offline"); return two; }, save: () => void saves++ }, () => {});
  await list.read();
  expect(list.state).toBe("failed");
  expect(await list.save("Noon", arr("p3"))).toBe(false);
  expect(saves).toBe(0);
  fails = false;
  await list.read();
  expect(list.state).toBe("ready");
  expect(names(list.all)).toEqual(["Morning", "Evening"]);
});

test("a list handed over while the store is still being read is not put back by the older one", async () => {
  let give = (_: Layout[]) => {};
  const list = new LayoutList({ load: () => new Promise<Layout[]>((r) => (give = r)), save: () => {} }, () => {});
  const reading = list.read();
  list.take([two[1]]);
  give(two);
  await reading;
  expect(names(list.all)).toEqual(["Evening"]);
});
