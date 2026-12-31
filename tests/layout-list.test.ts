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

/** A store whose saves wait until they are let go, in the order they came. */
function slow() {
  const saves: { list: string[]; keep: () => void; fail: () => void }[] = [];
  const save = (all: Layout[]) => new Promise<void>((keep, fail) => void saves.push({ list: names(all), keep, fail: () => fail(new Error("offline")) }));
  return { saves, store: { load: () => two, save } };
}
const settle = () => new Promise((r) => setTimeout(r, 0));

test("a change made while another is being kept waits for it, so the newest list is the last one kept", async () => {
  const { saves, store } = slow();
  const list = new LayoutList(store, () => {});
  await list.read();
  const saved = list.save("Noon", arr("p3"));
  const renamed = list.rename("Noon", "Lunch");
  await settle();
  expect(saves.length).toBe(1);
  expect(names(list.all)).toEqual(["Morning", "Evening", "Lunch"]);
  saves[0]!.keep();
  await settle();
  expect(saves.map((s) => s.list)).toEqual([["Morning", "Evening", "Noon"], ["Morning", "Evening", "Lunch"]]);
  saves[1]!.keep();
  expect(await Promise.all([saved, renamed])).toEqual([true, true]);
});

test("a failed change is taken back alone: one after it is kept without it, and one about it fails too", async () => {
  const { saves, store } = slow();
  const list = new LayoutList(store, () => {});
  await list.read();
  const done = Promise.all([list.save("Noon", arr("p3")), list.rename("Noon", "Lunch"), list.delete("Morning")]);
  saves[0]!.fail();
  await settle();
  expect(saves.map((s) => s.list)).toEqual([["Morning", "Evening", "Noon"], ["Evening"]]);
  saves[1]!.keep();
  expect(await done).toEqual([false, false, true]);
  expect(names(list.all)).toEqual(["Evening"]);
});

test("the mark goes back when a save over another layout fails, unless one was chosen since", async () => {
  const { saves, store } = slow();
  const list = new LayoutList(store, () => {}, "Morning");
  await list.read();
  const first = list.save("Evening", arr("p3"));
  expect(list.used).toBe("Evening");
  expect(list.usedKept).toBe("Morning");
  saves[0]!.fail();
  await first;
  expect([list.used, list.usedKept]).toEqual(["Morning", "Morning"]);
  const second = list.save("Morning", arr("p3"));
  list.use(list.all[1]!);
  saves[1]!.fail();
  await second;
  expect([list.used, list.usedKept]).toEqual(["Evening", "Evening"]);
});

test("the mark follows a rename, and goes with a layout that a rename replaces or that is deleted", async () => {
  const marked = async (used: string, act: (l: LayoutList) => Promise<boolean>) => {
    const list = new LayoutList({ load: () => two, save: () => {} }, () => {}, used);
    await list.read();
    await act(list);
    return list.used;
  };
  expect(await marked("Morning", (l) => l.rename("Morning", "Early"))).toBe("Early");
  expect(await marked("Morning", (l) => l.rename("Evening", "Morning"))).toBe(null);
  expect(await marked("Evening", (l) => l.rename("Evening", "Morning"))).toBe("Morning");
  expect(await marked("Morning", (l) => l.delete("Morning"))).toBe(null);
  expect(await marked("Morning", (l) => l.delete("Evening"))).toBe("Morning");
});

test("a layout chosen under its new name keeps the mark when that rename fails", async () => {
  const { saves, store } = slow();
  const list = new LayoutList(store, () => {});
  await list.read();
  const renamed = list.rename("Morning", "Evening");
  list.use(list.all[0]!);
  expect(list.used).toBe("Evening");
  saves[0]!.fail();
  expect(await renamed).toBe(false);
  await settle();
  expect(list.used).toBe("Morning");
});

test("when a rename fails, what was asked for after it never touches the layout that gets its name back", async () => {
  // Morning is free once it is called Early, so saving under it asked nothing; and a deleted Evening was Morning.
  for (const [to, then] of [
    ["Early", (l: LayoutList) => l.save("Morning", arr("p3"))],
    ["Evening", (l: LayoutList) => l.delete("Evening")],
    ["Evening", (l: LayoutList) => l.rename("Evening", "Night")],
  ] as const) {
    const { saves, store } = slow();
    const list = new LayoutList(store, () => {});
    await list.read();
    const done = Promise.all([list.rename("Morning", to), then(list)]);
    saves[0]!.fail();
    expect(await done).toEqual([false, false]);
    expect(saves.length).toBe(1);
    expect(list.all).toEqual(two);
  }
});

test("a change the store sends back as another list while it is being kept is still that change", async () => {
  const { saves, store } = slow();
  const list = new LayoutList(store, () => {}, "Morning");
  await list.read();
  const saved = list.save("Noon", arr("p3"));
  list.take([...two, { name: "Noon", arrangement: arr("p3") }]);
  saves[0]!.keep();
  expect(await saved).toBe(true);
  expect(names(list.all)).toEqual(["Morning", "Evening", "Noon"]);
  expect(list.used).toBe("Noon");
});
