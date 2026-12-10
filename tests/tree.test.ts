import { expect, test } from "bun:test";
import { chooseRow, findNode, pathKey, setRows, shownNodes, treeChain, treeMove, treeTop, typeAhead, type TreeNode } from "../src/tree-model.ts";

// The tree (issue #6): which rows show, where a key goes, what typing finds, and what a press chooses.

const folder = (id: string) => ({ id, name: id, folder: true });
const file = (id: string) => ({ id, name: id });

/** Photos (open: 2025, 2026 (open: beach.jpg)), Music (closed, read: a.mp3), notes.md */
function sample(): { top: TreeNode; names: () => string[] } {
  const top = treeTop();
  setRows(top, [folder("Photos"), folder("Music"), file("notes.md")], false);
  const [photos, music] = top.children as [TreeNode, TreeNode];
  setRows(photos, [folder("2025"), folder("2026")], false);
  setRows(photos.children[1]!, [file("beach.jpg")], false);
  setRows(music, [file("a.mp3")], false);
  music.state = "closed";
  expect(music.read).toBe(true);
  return { top, names: () => shownNodes(top).map((n) => n.row.name) };
}

test("the rows that show are each row and, under an open one, its rows", () => {
  const { top, names } = sample();
  expect(names()).toEqual(["Photos", "2025", "2026", "beach.jpg", "Music", "notes.md"]);
  expect(shownNodes(top).map((n) => n.level)).toEqual([1, 2, 2, 3, 1, 1]);
  // A closed folder keeps what was read of it, and shows none of it.
  top.children[0]!.state = "closed";
  expect(names()).toEqual(["Photos", "Music", "notes.md"]);
  expect(findNode(top, ["Photos", "2026", "beach.jpg"])?.path).toEqual(["Photos", "2026", "beach.jpg"]);
  expect(findNode(top, ["Photos", "2024"])).toBeNull();
});

test("up, down, Home and End go from row to row, and stop at the ends", () => {
  const nodes = shownNodes(sample().top);
  expect(treeMove(nodes, 0, "ArrowDown")).toEqual({ to: 1 });
  expect(treeMove(nodes, 5, "ArrowDown")).toBeNull();
  expect(treeMove(nodes, 0, "ArrowUp")).toBeNull();
  expect(treeMove(nodes, 3, "ArrowUp")).toEqual({ to: 2 });
  expect(treeMove(nodes, 3, "Home")).toEqual({ to: 0 });
  expect(treeMove(nodes, 3, "End")).toEqual({ to: 5 });
  // With no row yet, down goes to the first.
  expect(treeMove(nodes, -1, "ArrowDown")).toEqual({ to: 0 });
  expect(treeMove(nodes, 0, "a")).toBeNull();
});

test("right opens a folder, then goes into it; left closes it, or goes to the folder a row is in", () => {
  const { top } = sample();
  const nodes = shownNodes(top);
  const at = (name: string) => nodes.findIndex((n) => n.row.name === name);
  expect(treeMove(nodes, at("Music"), "ArrowRight")).toEqual({ open: nodes[at("Music")]! });
  expect(treeMove(nodes, at("Photos"), "ArrowRight")).toEqual({ to: at("2025") });
  expect(treeMove(nodes, at("notes.md"), "ArrowRight")).toBeNull();
  expect(treeMove(nodes, at("Photos"), "ArrowLeft")).toEqual({ close: nodes[at("Photos")]! });
  expect(treeMove(nodes, at("beach.jpg"), "ArrowLeft")).toEqual({ to: at("2026") });
  expect(treeMove(nodes, at("2025"), "ArrowLeft")).toEqual({ to: at("Photos") });
  expect(treeMove(nodes, at("notes.md"), "ArrowLeft")).toBeNull();
  // A folder still waiting for its rows is not asked twice; an open one with nothing in it has nowhere to go.
  nodes[at("Music")]!.state = "loading";
  expect(treeMove(nodes, at("Music"), "ArrowRight")).toBeNull();
  expect(treeMove(nodes, at("2025"), "ArrowRight")).toEqual({ open: nodes[at("2025")]! });
  setRows(nodes[at("2025")]!, [], false);
  expect(treeMove(shownNodes(top), at("2025"), "ArrowRight")).toBeNull();
});

test("typing goes to the next row that starts so, round the end, and the same letter again goes on", () => {
  const nodes = shownNodes(sample().top);
  const name = (i: number) => nodes[i]?.row.name;
  expect(name(typeAhead(nodes, 0, "m"))).toBe("Music");
  expect(name(typeAhead(nodes, 0, "2"))).toBe("2025");
  expect(name(typeAhead(nodes, 1, "2"))).toBe("2026");
  expect(name(typeAhead(nodes, 2, "2"))).toBe("2025");
  expect(name(typeAhead(nodes, 5, "P"))).toBe("Photos");
  // More letters narrow it, and the row found stays while it fits.
  expect(name(typeAhead(nodes, 1, "202"))).toBe("2025");
  expect(name(typeAhead(nodes, 1, "2026"))).toBe("2026");
  expect(typeAhead(nodes, 0, "x")).toBe(-1);
  expect(typeAhead([], -1, "a")).toBe(-1);
});

test("a press chooses: one at a time, or several, where a second press takes it back", () => {
  const a = pathKey(["Photos"]);
  const b = pathKey(["Photos", "2026"]);
  expect(chooseRow([], a, "none")).toEqual([]);
  expect(chooseRow([], a, "one")).toEqual([a]);
  expect(chooseRow([a], b, "one")).toEqual([b]);
  expect(chooseRow([a], a, "one")).toEqual([a]);
  expect(chooseRow([a], b, "many")).toEqual([a, b]);
  expect(chooseRow([a, b], a, "many")).toEqual([b]);
  // An id may hold what a path is written with.
  expect(pathKey(["a/b", "c"])).not.toBe(pathKey(["a", "b/c"]));
});

test("a folder read again keeps the folders open in it, and more rows are added after the ones there", () => {
  const { top, names } = sample();
  const photos = top.children[0]!;
  setRows(photos, [folder("2024"), folder("2026")], false);
  expect(names()).toEqual(["Photos", "2024", "2026", "beach.jpg", "Music", "notes.md"]);
  // What was a folder and is a file now has nothing inside.
  setRows(photos, [file("2026")], false);
  expect(names()).toEqual(["Photos", "2026", "Music", "notes.md"]);
  // The next lot of a long folder.
  setRows(photos, [file("a"), file("b")], true);
  setRows(photos, [file("c"), file("b")], false, true);
  expect(photos.children.map((n) => n.row.id)).toEqual(["a", "b", "c"]);
  expect(photos.more).toBe(false);
});

test("the way to a folder is every folder from the top down to it, so a path above it can name each", () => {
  const { top } = sample();
  const deep = findNode(top, ["Photos", "2026"])!;
  expect(treeChain(deep).map((n) => pathKey(n.path))).toEqual(["[]", '["Photos"]', '["Photos","2026"]']);
  expect(treeChain(top)).toEqual([top]);
});
