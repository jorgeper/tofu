// The grid's model, with the cases of Black Sun's own tests (mods/side-by-side/tests/model.test.js), where it
// was first written for terminals.
import { expect, test } from "bun:test";
import { add, alike, gapAt, geometry, has, hit, landing, least, leaves, normalize, place, prune, remove, resize, share, simplify, snap, snug, STRIP, weigh, zones, type Beside, type Grid, type GridNode, type Target } from "../src/grid.ts";

// A tree written short: R(...) a row, C(...) a column; ids n1, n2, ... outermost first, in reading order.
type Short = string | { dir: "row" | "col"; items: Short[] };
const R = (...items: Short[]): Short => ({ dir: "row", items });
const C = (...items: Short[]): Short => ({ dir: "col", items });
const st = (make: () => Short): Grid => {
  let n = 0;
  const name = (x: Short): GridNode => (typeof x === "string" ? x : { id: `n${++n}`, dir: x.dir, items: x.items.map(name) });
  return { root: name(make()) };
};
// The same, read back: ["row", "a", ["col", "b", "c"]].
type Shape = string | Shape[] | null;
const shape = (x: GridNode | null): Shape => (x && typeof x === "object" ? [x.dir, ...x.items.map(shape)] : x);
const of = (s: Grid) => shape(s.root);
const empty: Grid = { root: null };
const box = { pad: 10, gap: 20, top: 24 };
// "a" down the whole left; to its right "b" over a row of "c" and "d".
const nested = () => st(() => R("a", C("b", R("c", "d"))));
const geo = (s: Grid) => geometry(s.root, {}, 420, 254, box);
const side = (at: Beside, where: "left" | "right" | "top" | "bottom"): Target => ({ kind: "side", at, side: where });

test("normalize: junk and repeats go; the tree is kept simple", () => {
  expect(normalize(undefined)).toBe(null);
  const root = normalize({ id: "n1", dir: "row", items: ["t1", 5, "t1", { id: "n1", dir: "col", items: ["t2", { id: "n3", dir: "col", items: ["t3", "t1"] }] }, { dir: "bad", items: [] }] });
  expect(shape(root)).toEqual(["row", "t1", ["col", "t2", "t3"]]);
  expect(normalize({ id: "n1", dir: "row", items: ["only"] })).toBe("only");
});

test("simplify and prune: empty splits go, one item stands alone, same-direction splits merge", () => {
  expect(shape(simplify(st(() => R("a", R("b", "c"), C("d"), C())).root))).toEqual(["row", "a", "b", "c", "d"]);
  const s = st(() => R("a", C("b", R("c", "d"))));
  expect(shape(prune(s.root, (x) => x !== "c"))).toEqual(["row", "a", ["col", "b", "d"]]);
  expect(shape(prune(s.root, (x) => x === "c"))).toBe("c");
  expect(prune(s.root, () => false)).toBe(null);
  expect(leaves(s.root)).toEqual(["a", "b", "c", "d"]);
});

test("add, remove, has", () => {
  let s = add(add(empty, "t1"), "t2");
  expect(of(s)).toEqual(["row", "t1", "t2"]);
  expect(add(s, "t1")).toBe(s);
  // A grid that isn't one row: the new one is a column of its own at the right.
  s = add(st(() => C("a", "b")), "c");
  expect(of(s)).toEqual(["row", ["col", "a", "b"], "c"]);
  expect(has(s, "b") && !has(s, "z")).toBe(true);
  expect(of(remove(s, "b"))).toEqual(["row", "a", "c"]);
  expect(remove(remove(remove(s, "a"), "b"), "c").root).toBe(null);
});

test("place: beside a page joins its line, or splits it when the line runs the other way", () => {
  const s = st(() => R("a", "b", "c"));
  const put = (t: string, leaf: string, where: "left" | "right" | "top" | "bottom") => of(place(s, t, side({ leaf }, where)));
  expect(put("c", "a", "left")).toEqual(["row", "c", "a", "b"]);
  expect(put("a", "c", "right")).toEqual(["row", "b", "c", "a"]);
  expect(put("x", "b", "right")).toEqual(["row", "a", "b", "x", "c"]);
  // Above or below one page in a row: the two share its place, stacked.
  expect(put("c", "a", "bottom")).toEqual(["row", ["col", "a", "c"], "b"]);
  expect(put("x", "b", "top")).toEqual(["row", "a", ["col", "x", "b"], "c"]);
});

test("place: beside a whole split takes its full height or width", () => {
  const s = st(() => C(R("a", "b"), R("c", "d")));
  expect(of(place(s, "x", side({ node: "n1" }, "left")))).toEqual(["row", "x", ["col", ["row", "a", "b"], ["row", "c", "d"]]]);
  // One already in the grid moves there; what it leaves behind is tidied.
  expect(of(place(s, "d", side({ node: "n1" }, "left")))).toEqual(["row", "d", ["col", ["row", "a", "b"], "c"]]);
  // Under a whole row: a new row; into the column they are already in, it just joins.
  expect(of(place(s, "x", side({ node: "n2" }, "bottom")))).toEqual(["col", ["row", "a", "b"], "x", ["row", "c", "d"]]);
  expect(of(place(s, "b", side({ node: "n3" }, "bottom")))).toEqual(["col", "a", ["row", "c", "d"], "b"]);
});

test("place: swap, new, and targets that aren't there", () => {
  const s = st(() => R("a", C("b", "c")));
  expect(of(place(s, "a", { kind: "swap", at: "c" }))).toEqual(["row", "c", ["col", "b", "a"]]);
  expect(of(place(s, "x", { kind: "swap", at: "b" }))).toEqual(["row", "a", ["col", ["row", "x", "b"], "c"]]);
  expect(of(place(s, "x", { kind: "new" }))).toEqual(["row", "a", ["col", "b", "c"], "x"]);
  expect(place(empty, "x", { kind: "new" }).root).toBe("x");
  expect(place(s, "a", { kind: "swap", at: "a" })).toBe(s);
  expect(place(s, "a", side({ leaf: "zz" }, "left"))).toBe(s);
  expect(place(s, "a", side({ node: "zz" }, "left"))).toBe(s);
  expect(place(s, "a", side({ leaf: "a" }, "left"))).toBe(s);
  expect(place(s, "a", null)).toBe(s);
  expect(place({ root: "a" }, "a", { kind: "new" }).root).toBe("a");
});

test("geometry: splits share their room among their items, by weight, to any depth", () => {
  const g = geo(nested());
  expect(g.tiles.map((t) => [t.page, t.x, t.y, t.w, t.h, t.path])).toEqual([
    ["a", 10, 24, 190, 220, ["n1"]],
    ["b", 220, 24, 190, 100, ["n1", "n2"]],
    ["c", 220, 144, 85, 100, ["n1", "n2", "n3"]],
    ["d", 325, 144, 85, 100, ["n1", "n2", "n3"]],
  ]);
  expect(g.splits.n2).toEqual({ id: "n2", dir: "col", x: 220, y: 24, w: 190, h: 220 });
  expect(g.gaps.map((x) => [x.kind, x.a, x.b, x.px])).toEqual([
    ["col", "a", "n2", [190, 190]],
    ["row", "b", "n3", [100, 100]],
    ["col", "c", "d", [85, 85]],
  ]);
  expect(geometry(st(() => R("a", "b")).root, { a: 3 }, 420, 254, box).tiles.map((t) => t.w)).toEqual([285, 95]);
  expect(geometry(null, {}, 420, 254, box).tiles).toEqual([]);
});

test("hit: a tile's middle swaps, its edges put the page on that side", () => {
  const s = st(() => R("a", "b"));
  const g = geo(s);
  const at = (x: number, y: number, carry = "x") => hit(g, { x, y }, carry, s)!;
  expect(at(105, 134).target).toEqual({ kind: "swap", at: "a" });
  expect(at(180, 134).target).toEqual(side({ leaf: "a" }, "right"));
  expect(at(240, 134).target).toEqual(side({ leaf: "b" }, "left"));
  // The strip sits in the gap, as tall as what it goes beside.
  expect(at(180, 134).mark).toEqual({ x: 210 - STRIP / 2, y: 24, w: STRIP, h: 220 });
  // In the gap or outside the grid: the nearest tile's edge.
  expect(at(205, 134).side).toBe("right");
  expect(at(2, 134).target).toEqual(side({ leaf: "a" }, "left"));
  // Nothing in the grid: anywhere is the first place.
  expect(hit(geometry(null, {}, 420, 254, box), { x: 5, y: 5 }, "x", empty)!.target).toEqual({ kind: "new" });
});

test("hit: the closer to an edge, the bigger the group it goes beside", () => {
  const s = nested();
  const g = geo(s);
  const at = (x: number, y: number, carry = "x") => hit(g, { x, y }, carry, s)!;
  let h = at(390, 194);
  expect([h.target, h.level, h.levels]).toEqual([side({ leaf: "d" }, "right"), 0, 2]);
  expect(h.mark.h).toBe(100);
  h = at(405, 194);
  expect([h.target, h.level, h.levels]).toEqual([side({ node: "n2" }, "right"), 1, 2]);
  expect([h.mark.y, h.mark.h]).toEqual([24, 220]);
  expect(at(260, 215).target).toEqual(side({ leaf: "c" }, "bottom"));
  expect(at(260, 228).target).toEqual(side({ node: "n3" }, "bottom"));
  h = at(260, 243);
  expect([h.target, h.level, h.levels]).toEqual([side({ node: "n1" }, "bottom"), 2, 3]);
  expect([h.mark.x, h.mark.w, h.mark.h]).toEqual([10, 400, STRIP]);
  expect(at(225, 60).levels).toBe(2);
  expect(at(225, 60).target).toEqual(side({ node: "n2" }, "left"));
});

test("hit: drops that would change nothing give null", () => {
  const s = st(() => R("a", "b"));
  const g = geo(s);
  const at = (x: number, y: number, carry: string) => hit(g, { x, y }, carry, s);
  expect(at(105, 134, "a")).toBe(null);
  expect(at(240, 134, "a")).toBe(null);
  expect(at(180, 134, "b")).toBe(null);
  expect(at(105, 134, "b")!.target).toEqual({ kind: "swap", at: "a" });
  expect(at(300, 75, "a")!.target).toEqual(side({ leaf: "b" }, "top"));
  expect(at(300, 30, "a")!.target).toEqual(side({ node: "n1" }, "top"));
  expect(hit(geo({ root: "a" }), { x: 20, y: 100 }, "a", { root: "a" })).toBe(null);
});

test("zones: what a tile offers, each choice with its part of the tile, inner to outer", () => {
  const s = nested();
  const g = geo(s);
  const z = zones(g, { x: 360, y: 190 }, "x", s)!;
  expect(z.tile.page).toBe("d");
  expect(z.sides.right.map((c) => [c.target, c.count, c.whole])).toEqual([[side({ leaf: "d" }, "right"), 1, false], [side({ node: "n2" }, "right"), 3, false]]);
  expect(z.sides.bottom.map((c) => [c.count, c.whole])).toEqual([[1, false], [2, false], [4, true]]);
  expect(z.sides.left.length).toBe(1);
  const [inner, outer] = z.sides.right.map((c) => c.zone);
  expect(Math.abs(inner!.x + inner!.w - outer!.x) < 1e-9 && Math.abs(outer!.x + outer!.w - 410) < 1e-9 && inner!.h === 100).toBe(true);
  // Every zone's own middle picks that zone's target.
  for (const c of [...Object.values(z.sides).flat(), z.swap!]) {
    expect(hit(g, { x: c.zone.x + c.zone.w / 2, y: c.zone.y + c.zone.h / 2 }, "x", s)!.target).toEqual(c.target);
  }
  const own = zones(g, { x: 360, y: 190 }, "d", s)!;
  expect(own.swap).toBe(null);
  expect(own.sides.left).toEqual([]);
  expect(zones(geometry(null, {}, 420, 254, box), { x: 1, y: 1 }, "x", empty)).toBe(null);
});

test("place: beside some of a split's items, which get a split of their own", () => {
  const s = st(() => R("a", "b", "c", "d"));
  const run = (from: string, to: string) => ({ node: "n1", from, to });
  expect(of(place(s, "x", side(run("a", "b"), "bottom")))).toEqual(["row", ["col", ["row", "a", "b"], "x"], "c", "d"]);
  expect(of(place(s, "x", side(run("b", "d"), "top")))).toEqual(["row", "a", ["col", "x", ["row", "b", "c", "d"]]]);
  // One of the grid's own pages: it leaves its place first, and may be in the middle of what it goes below.
  expect(of(place(s, "b", side(run("a", "c"), "bottom")))).toEqual(["row", ["col", ["row", "a", "c"], "b"], "d"]);
  expect(of(place(s, "d", side(run("a", "b"), "bottom")))).toEqual(["row", ["col", ["row", "a", "b"], "d"], "c"]);
  // All of its items is the split itself; one item is that item; along the split's own line it just joins.
  expect(of(place(s, "x", side(run("a", "d"), "bottom")))).toEqual(of(place(s, "x", side({ node: "n1" }, "bottom"))));
  expect(of(place(s, "x", side(run("c", "c"), "bottom")))).toEqual(of(place(s, "x", side({ leaf: "c" }, "bottom"))));
  expect(of(place(s, "x", side(run("b", "c"), "right")))).toEqual(["row", "a", "b", "c", "x", "d"]);
  // Items that are not there, or the wrong way round, leave the grid as it is.
  expect(place(s, "x", side(run("a", "z"), "bottom"))).toBe(s);
  expect(place(s, "x", side(run("c", "a"), "bottom"))).toBe(s);
  // A column's items the same way, and an item that is itself a split.
  const t = st(() => C("a", R("b", "c"), "d"));
  expect(of(place(t, "x", side({ node: "n1", from: "n2", to: "d" }, "left")))).toEqual(["col", "a", ["row", "x", ["col", ["row", "b", "c"], "d"]]]);
});

test("weigh: the group made of some items takes the room they had", () => {
  const s = st(() => R("a", "b", "c", "d"));
  const target = side({ node: "n1", from: "a", to: "b" }, "bottom");
  expect(weigh(s, "x", target, { a: 2 })).toEqual({ a: 2, n2: 3 });
  expect(weigh(s, "x", side({ leaf: "a" }, "bottom"), { a: 2 })).toEqual({ a: 2 });
  // Under two of four columns: half the columns' room, as the two had, and the lower half of the height.
  expect(landing(s, "x", target, {}, 420, 254, box)).toEqual({ x: 10, y: 144, w: 180, h: 100 });
});

test("zones and hit: below one, two, three or all of four columns, counted from either end", () => {
  const s = st(() => R("a", "b", "c", "d"));
  const g = geo(s);
  // Tiles are 85 wide (a from 10, b from 115, c from 220, d from 325) and 220 tall; an edge's band is 66 deep.
  const under = (x: number, carry = "x") => zones(g, { x, y: 230 }, carry, s)!.sides.bottom.map((c) => [(c.target.kind === "side" && "from" in c.target.at ? `${c.target.at.from}-${c.target.at.to}` : c.whole ? "all" : "one"), c.count, c.half]);
  // The first and the last column have neighbours on one side: the whole edge offers them.
  expect(under(50)).toEqual([["one", 1, undefined], ["a-b", 2, undefined], ["a-c", 3, undefined], ["all", 4, undefined]]);
  expect(under(360)).toEqual([["one", 1, undefined], ["c-d", 2, undefined], ["b-d", 3, undefined], ["all", 4, undefined]]);
  // One in the middle: the left half of its edge takes in those before it, the right half those after it.
  expect(under(150)).toEqual([["one", 1, 0], ["a-b", 2, 0], ["all", 4, 0], ["one", 1, 1], ["b-c", 2, 1], ["b-d", 3, 1], ["all", 4, 1]]);
  // Carrying one of the four: it is not counted, and what would change nothing is not offered.
  expect(under(50, "d")).toEqual([["one", 1, undefined], ["a-b", 2, undefined], ["all", 4, undefined]]);
  expect(under(150, "a")).toEqual([["one", 1, undefined], ["b-c", 2, undefined], ["all", 4, undefined]]);
  // Every zone's own middle picks that zone's target, and no two zones of an edge overlap.
  for (const x of [50, 150, 250, 360]) {
    const z = zones(g, { x, y: 230 }, "x", s)!;
    for (const c of Object.values(z.sides).flat()) {
      expect(hit(g, { x: c.zone.x + c.zone.w / 2, y: c.zone.y + c.zone.h / 2 }, "x", s)!.target).toEqual(c.target);
    }
  }
  const h = hit(g, { x: 180, y: 200 }, "x", s)!;
  expect([h.target, h.count, h.level, h.levels]).toEqual([side({ node: "n1", from: "b", to: "c" }, "bottom"), 2, 1, 4]);
  // The strip runs under what the page goes below.
  expect([h.mark.x, h.mark.w]).toEqual([115, 190]);
  // The same down a column: left of the first two of three.
  const col = st(() => C("a", "b", "c"));
  const left = hit(geometry(col.root, {}, 420, 254, box), { x: 60, y: 50 }, "x", col)!;
  expect(left.target).toEqual(side({ node: "n1", from: "a", to: "b" }, "left"));
});

test("landing: the place the carried page would take after the drop", () => {
  const s = st(() => R("a", "b"));
  const at = (carry: string, target: Target) => landing(s, carry, target, {}, 420, 254, box);
  expect(at("x", side({ leaf: "a" }, "left"))).toEqual({ x: 10, y: 24, w: 120, h: 220 });
  expect(at("x", side({ leaf: "b" }, "bottom"))).toEqual({ x: 220, y: 144, w: 190, h: 100 });
  expect(at("a", side({ leaf: "b" }, "bottom"))).toEqual({ x: 10, y: 144, w: 400, h: 100 });
  expect(at("a", { kind: "swap", at: "b" })).toEqual({ x: 220, y: 24, w: 190, h: 220 });
  expect(landing(empty, "x", { kind: "new" }, {}, 420, 254, box)).toEqual({ x: 10, y: 24, w: 400, h: 220 });
});

test("three columns, the outer two split in two: built one drop at a time", () => {
  let s = st(() => R("a", "c", "d"));
  const drop = (page: string, x: number, y: number) => {
    const h = hit(geo(s), { x, y }, page, s)!;
    s = place(s, page, h.target);
    return h;
  };
  expect(drop("b", 70, 190).target).toEqual(side({ leaf: "a" }, "bottom"));
  expect(drop("e", 350, 190).target).toEqual(side({ leaf: "d" }, "bottom"));
  expect(of(s)).toEqual(["row", ["col", "a", "b"], "c", ["col", "d", "e"]]);
  s = st(() => R("a", "b", "c", "d", "e"));
  drop("b", 30, 185);
  expect(of(s)).toEqual(["row", ["col", "a", "b"], "c", "d", "e"]);
});

test("least: a split needs room for what is in it, at any depth", () => {
  const row = (id: string, ...items: GridNode[]): GridNode => ({ id, dir: "row", items });
  const col = (id: string, ...items: GridNode[]): GridNode => ({ id, dir: "col", items });
  // The CSS length worked out, with a gap of 8px.
  const px = (n: GridNode, dir: "row" | "col", page: number) => new Function("max", `return ${least(n, dir, `${page}`, "8").replaceAll("calc", "")}`)(Math.max) as number;
  expect(least("a", "row", "320px", "8px")).toBe("320px");
  // A column is as wide as one page, and as high as its pages and the gap.
  const two = col("s1", "a", "b");
  expect([px(two, "row", 320), px(two, "col", 160)]).toEqual([320, 328]);
  // A row inside a column inside a row.
  const deep = row("s1", "m", col("s2", "a", row("s3", "b", "c")), "d");
  expect(px(deep, "row", 320)).toBe(320 + 8 + (320 + 8 + 320) + 8 + 320);
  expect(px(deep, "col", 160)).toBe(328);
  // An app that lets its pages be narrower gets narrower columns and rows with them.
  expect([px(two, "row", 240), px(deep, "row", 240)]).toEqual([240, 4 * 240 + 3 * 8]);
});

test("snug: only as high as what is on it, when every page in it is compact", () => {
  const compact = (id: string) => id === "a" || id === "b";
  expect(["a", "c"].map((id) => snug(id, compact))).toEqual([true, false]);
  expect(snug(st(() => C("a", "b")).root!, compact)).toBe(true);
  expect(snug(st(() => R("a", C("b", "a"))).root!, compact)).toBe(true);
  expect(snug(st(() => C("a", R("b", "c"))).root!, compact)).toBe(false);
});

test("least: a compact page needs the room it has, the others theirs", () => {
  const high = (id: string) => (id === "a" ? "70px" : "160px");
  expect(least(st(() => C("a", "b")).root!, "col", high, "8px")).toBe("calc(70px + 8px + 160px)");
  expect(least(st(() => R("a", "b")).root!, "col", high, "8px")).toBe("max(70px, 160px)");
});

test("gapAt and resize: the gap under the pointer, and two neighbours' weights after it moves", () => {
  const g = geo(nested());
  expect([gapAt(g, { x: 205, y: 74 })!.a, gapAt(g, { x: 205, y: 74 })!.b]).toEqual(["a", "n2"]);
  expect([gapAt(g, { x: 300, y: 130 })!.kind, gapAt(g, { x: 300, y: 130 })!.b]).toEqual(["row", "n3"]);
  expect(gapAt(g, { x: 315, y: 200 })!.px).toEqual([85, 85]);
  expect(gapAt(g, { x: 100, y: 74 })).toBe(null);
  expect(resize([190, 190], [1, 1], 95)).toEqual([1.5, 0.5]);
  expect(resize([190, 190], [1, 1], -500)).toEqual([0.31579, 1.68421]);
  expect(resize([50, 50], [1, 1], 30)).toEqual([1, 1]);
  // One number is the least size of both; a pair gives each its own.
  expect(resize([200, 200], [1, 1], -500, 100)).toEqual([0.5, 1.5]);
  expect(resize([200, 200], [1, 1], 500, 100)).toEqual([1.5, 0.5]);
  expect(resize([600, 400], [1, 1], -500, [500, 100])).toEqual([1, 1]);
  expect(resize([600, 400], [3, 2], -500, [500, 100])).toEqual([2.5, 2.5]);
  expect(resize([600, 400], [3, 2], 500, [500, 100])).toEqual([4.5, 0.5]);
});

test("a page left alone fills the grid, whatever share it kept from when it had a neighbour", () => {
  // The main page was dragged narrower than its neighbour, and the neighbour was closed.
  const w = { main: 0.92 };
  expect(share("main", w, "main")).toBe(1);
  expect(share(null, w, "main")).toBe(1);
  // Beside a neighbour, each has the share it was given; one never resized has 1.
  const two = st(() => R("main", "a")).root;
  expect(share(two, { main: 0.92, a: 1.08 }, "main")).toBe(0.92);
  expect(share(two, { main: 0.92, a: 1.08 }, "a")).toBe(1.08);
  expect(share(two, {}, "a")).toBe(1);
  // The outermost split is the root, and fills the grid too.
  expect(share(two, { n1: 0.5 }, "n1")).toBe(1);
});

test("snap: a dragged gap takes the line of another gap it comes near, and leaves it when dragged on", () => {
  // The gap began at 300; other gaps that run the same way are at 420 and 150.
  const lines = [420, 150];
  expect(snap(50, 300, lines)).toBe(50);
  expect(snap(113, 300, lines)).toBe(120);
  expect(snap(120, 300, lines)).toBe(120);
  expect(snap(128, 300, lines)).toBe(120);
  expect(snap(129, 300, lines)).toBe(129);
  expect(snap(-145, 300, lines)).toBe(-150);
  // Between two lines within reach, the nearer one.
  expect(snap(5, 0, [0, 10])).toBe(10);
  expect(snap(4, 0, [0, 10])).toBe(0);
  // No other gap: the pointer alone decides.
  expect(snap(37, 300, [])).toBe(37);
  // A gap brought into line is in line to well under a pixel, whatever the room.
  const [x] = resize([811, 1203], [1, 1], snap(-97, 811, [707.3]));
  expect(Math.abs((x / 2) * 2014 - 707.3)).toBeLessThan(0.05);
});

test("alike: the moves of a gap that make its neighbours the same size as others in the split", () => {
  const by = (sizes: number[], i: number) => alike(sizes, i).map((s) => [Math.round(s.by * 10) / 10, s.like]);
  // Two columns: only the middle, where both are the same.
  expect(by([300, 500], 0)).toEqual([[100, [0, 1]]]);
  // Three, dragging the first gap: the two as big as each other, either as big as the third, and either at a
  // third of the whole.
  expect(by([300, 500, 400], 0)).toEqual([
    [100, [0, 1]],
    [100, [2]],
    [100, [2]],
    [100, [0]],
    [100, [1]],
  ]);
  expect(by([200, 500, 350], 0)).toEqual([
    [150, [0, 1]],
    [150, [2]],
    [150, [2]],
    [150, [0]],
    [150, [1]],
  ]);
  expect(by([200, 600, 400], 1)).toEqual([
    [-100, [1, 2]],
    [-400, [0]],
    [200, [0]],
    [-200, [1]],
    [0, [2]],
  ]);
  // The first step to three equal columns: the first takes a third, then the second gap finds the middle.
  const third = alike([200, 600, 400], 0).find((s) => s.like.length === 1 && s.like[0] === 0 && s.by === 200);
  expect(third).toBeDefined();
  expect(by([400, 400, 400], 1)[0]).toEqual([0, [1, 2]]);
  // Used with snap(): the gap takes the nearest of them within reach.
  const stops = alike([300, 500, 420], 0).map((s) => 300 + s.by);
  expect(snap(99, 300, stops)).toBe(100);
  expect(snap(117, 300, stops)).toBe(120);
  expect(alike([300], 0)).toEqual([]);
});
