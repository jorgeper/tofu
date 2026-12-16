import { expect, test } from "bun:test";
import { chosen, FIT_MIN, FIT_WIDTH, fitOf, KEPT_MAX, keepSize, keptUnder, pulled, sizesOf, wanted, within } from "../src/fit.ts";

const room = { w: 1568, h: 868 };

test("a page that asks for nothing gets a moderate width and all the height", () => {
  expect(wanted(undefined)).toEqual({ w: FIT_WIDTH, h: null });
});

test("a page asks for the whole window, a width, or a box around its content", () => {
  expect(wanted("full")).toEqual({ w: null, h: null });
  expect(wanted({ width: 760 })).toEqual({ w: 760, h: null });
  expect(wanted({ width: 900, height: "content" })).toEqual({ w: 900, h: "content" });
  expect(wanted({ width: -3, height: Number.NaN })).toEqual({ w: null, h: null });
});

test("a size is kept under the page's kind, or the name the page gives", () => {
  expect(keptUnder("note", { width: 700 })).toBe("note");
  expect(keptUnder("note", { width: 700, keep: "text" })).toBe("text");
  expect(keptUnder("note", "full")).toBe("note");
});

test("what the person chose wins over what the page asks for, and filling the window over both", () => {
  expect(fitOf({ width: 760 }, undefined)).toEqual({ w: 760, h: null });
  expect(fitOf({ width: 760 }, { w: 900, h: 600 })).toEqual({ w: 900, h: 600 });
  expect(fitOf({ width: 760 }, { w: 900, h: 600, full: true })).toEqual({ w: null, h: null });
  expect(chosen({ full: true })).toBe(false);
  expect(chosen({ w: 900, h: 600 })).toBe(true);
});

test("an edge pulled moves the one across from it too, so the page stays centred", () => {
  expect(pulled({ w: 760, h: 868 }, "e", 50, 0, room)).toEqual({ w: 860, h: 868 });
  expect(pulled({ w: 760, h: 868 }, "w", 50, 0, room)).toEqual({ w: 660, h: 868 });
  expect(pulled({ w: 760, h: 600 }, "se", 10, -20, room)).toEqual({ w: 780, h: 560 });
  expect(pulled({ w: 760, h: 600 }, "sw", 10, 20, room)).toEqual({ w: 740, h: 640 });
});

test("a pull stops at the least size and at the room there is", () => {
  expect(pulled({ w: 760, h: 600 }, "e", -900, 0, room).w).toBe(FIT_MIN.w);
  expect(pulled({ w: 760, h: 600 }, "se", 900, 900, room)).toEqual(room);
  // A window smaller than the least size: the room wins.
  expect(within({ w: 500, h: 500 }, { w: 300, h: 150 })).toEqual({ w: 300, h: 150 });
});

test("only what is whole is taken from what was kept", () => {
  expect(sizesOf(null)).toEqual({});
  expect(sizesOf([1])).toEqual({});
  expect(sizesOf({ a: { w: 800.4, h: 600 }, b: { w: 800 }, c: { full: true }, d: "x", e: { w: -1, h: 5 }, "": { full: true } })).toEqual({
    a: { w: 800, h: 600 },
    c: { full: true },
  });
});

test("keeping a size puts it last, and keeping nothing forgets the name", () => {
  let s = keepSize({}, "note", { w: 800, h: 600 });
  s = keepSize(s, "picture", { full: true });
  s = keepSize(s, "note", { w: 700, h: 600 });
  expect(Object.keys(s)).toEqual(["picture", "note"]);
  expect(keepSize(s, "note", null)).toEqual({ picture: { full: true } });
  expect(keepSize(s, "note", {})).toEqual({ picture: { full: true } });
});

test("no more names are kept than KEPT_MAX: the oldest go", () => {
  let s = {};
  for (let i = 0; i < KEPT_MAX + 3; i++) s = keepSize(s, `k${i}`, { full: true });
  expect(Object.keys(s).length).toBe(KEPT_MAX);
  expect(Object.keys(s)[0]).toBe("k3");
});
