/** The grid of pages on a wide screen (desk.ts), as a tree, with what arranging it needs: where a page dropped
 *  at a point would go, and how big it would be. Pure: nothing here touches the page.
 *
 *  A node is a page's id (a leaf) or a split { id, dir, items }: dir "row" lays its items out left to right,
 *  "col" top to bottom, and an item is again a leaf or a split. So one page can take a whole column while
 *  others stack beside it. Each page is in it at most once. The tree is kept simple: no empty split, none with
 *  one item, none inside a split of the same direction.
 *
 *  Taken from Black Sun's grid view (github.com/jorgeper/black-sun, mods/side-by-side/model.js), where it
 *  arranges terminals, and arranging works the same way here. */

export type Split = { id: string; dir: "row" | "col"; items: GridNode[] };
export type GridNode = string | Split;
export type Grid = { root: GridNode | null };
export type Side = "left" | "right" | "top" | "bottom";
export type Target =
  /** Beside that page, that whole split, or some neighbouring items of that split (from one to another, by
   *  their keys), on that side, as tall (or wide) as it is. */
  | { kind: "side"; at: Beside; side: Side }
  /** The two change places (one not in the grid goes to its left). */
  | { kind: "swap"; at: string }
  /** Into an empty grid, or at its right edge. */
  | { kind: "new" };
export type Beside = { leaf: string } | { node: string } | { node: string; from: string; to: string };
export type Rect = { x: number; y: number; w: number; h: number };
export type Box = { pad: number; gap: number; top: number };
export type Tile = Rect & { page: string; path: string[] };
export type Gap = Rect & { kind: "col" | "row"; a: string; b: string; px: [number, number] };
export type Geometry = Rect & { tiles: Tile[]; splits: Record<string, Rect & { id: string; dir: Split["dir"] }>; gaps: Gap[]; gap: number };
/** half: the choice is offered only in that half of the tile's edge (0 the left or upper half, 1 the other). */
export type Choice = { target: Target; zone: Rect; mark: Rect; scope: Rect; count: number; whole: boolean; half?: 0 | 1 };
export type Zones = { tile: Tile; swap: { target: Target; zone: Rect } | null; sides: Record<Side, Choice[]> };
/** half: which half of the tile's edge the pointer is in (0 the left or upper half), for a drop beside. */
export type Hit = { target: Target; mark: Rect; scope: Rect | null; side?: Side; half?: 0 | 1; count?: number; whole?: boolean; level: number; levels: number };
/** How big each page and split is beside its neighbours, by its id: 1 unless dragged. */
export type Weights = Record<string, number>;

export const isSplit = (n: GridNode | null | undefined): n is Split => !!n && typeof n === "object";

/** Every page under a node, in reading order. */
export function leaves(node: GridNode | null): string[] {
  if (!node) return [];
  return isSplit(node) ? node.items.flatMap(leaves) : [node];
}

/** The id a node's size is kept under. */
export const nodeKey = (n: GridNode): string => (isSplit(n) ? n.id : n);

const splitIds = (node: GridNode | null): string[] => (isSplit(node) ? [node.id, ...node.items.flatMap(splitIds)] : []);
const lastId = (root: GridNode | null) => splitIds(root).reduce((m, id) => Math.max(m, Number(/^n(\d+)$/.exec(id)?.[1] ?? 0)), 0);
const newId = (root: GridNode | null) => `n${lastId(root) + 1}`;
const find = (node: GridNode | null, id: string): Split | null =>
  !isSplit(node) ? null : node.id === id ? node : node.items.reduce<Split | null>((got, c) => got ?? find(c, id), null);

/** The tree kept simple: empty splits go, a split with one item becomes that item, and a split inside one of
 *  the same direction gives its items to it. */
export function simplify(node: GridNode | null): GridNode | null {
  if (!isSplit(node)) return node || null;
  const items: GridNode[] = [];
  for (const child of node.items.map(simplify)) {
    if (!child) continue;
    if (isSplit(child) && child.dir === node.dir) items.push(...child.items);
    else items.push(child);
  }
  if (!items.length) return null;
  if (items.length === 1) return items[0]!;
  return { id: node.id, dir: node.dir, items };
}

/** The tree with only the pages `keep` says yes to. */
export function prune(node: GridNode | null, keep: (page: string) => boolean): GridNode | null {
  if (!node) return null;
  if (!isSplit(node)) return keep(node) ? node : null;
  return simplify({ ...node, items: node.items.map((c) => prune(c, keep)).filter((c): c is GridNode => !!c) });
}

/** A tree read back from storage: anything that is not one is dropped, a page named twice keeps its first
 *  place, and the tree is kept simple. */
export function normalize(raw: unknown): GridNode | null {
  const seen = new Set<string>();
  const ids = new Set<string>();
  let auto = 0;
  const clean = (n: unknown): GridNode | null => {
    if (typeof n === "string") return n && !seen.has(n) ? (seen.add(n), n) : null;
    if (!n || typeof n !== "object" || !Array.isArray((n as Split).items)) return null;
    const s = n as Split;
    let id = typeof s.id === "string" && s.id && !ids.has(s.id) ? s.id : null;
    while (!id || ids.has(id)) id = `x${++auto}`;
    ids.add(id);
    return { id, dir: s.dir === "col" ? "col" : "row", items: s.items.map(clean).filter((c): c is GridNode => !!c) };
  };
  return simplify(clean(raw));
}

export const has = (grid: Grid, page: string) => leaves(grid.root).includes(page);

/** At the right edge: the last of a grid that is one row, else a column of its own beside the rest. */
export function add<G extends Grid>(grid: G, page: string): G {
  if (has(grid, page)) return grid;
  const root = grid.root;
  if (!root) return { ...grid, root: page };
  if (isSplit(root) && root.dir === "row") return { ...grid, root: { ...root, items: [...root.items, page] } };
  return { ...grid, root: { id: newId(root), dir: "row", items: [root, page] } };
}

export function remove<G extends Grid>(grid: G, page: string): G {
  return { ...grid, root: prune(grid.root, (a) => a !== page) };
}

const matches = (n: GridNode, ref: Beside) =>
  isSplit(n) ? "node" in ref && n.id === ref.node : "leaf" in ref && n === ref.leaf;

/** Puts a page (in the grid already or not) where a drop says. A target that isn't there leaves the grid as
 *  it is. */
export function place<G extends Grid>(grid: G, page: string, target: Target | null | undefined): G {
  if (!target) return grid;
  if (target.kind === "new") return add(remove(grid, page), page);
  if (target.kind === "swap") {
    if (target.at === page || !has(grid, target.at)) return grid;
    if (!has(grid, page)) return place(grid, page, { kind: "side", at: { leaf: target.at }, side: "left" });
    const swap = (n: GridNode): GridNode =>
      isSplit(n) ? { ...n, items: n.items.map(swap) } : n === page ? target.at : n === target.at ? page : n;
    return { ...grid, root: swap(grid.root!) };
  }
  if (target.kind !== "side" || ("leaf" in target.at && target.at.leaf === page)) return grid;
  const dir = target.side === "left" || target.side === "right" ? "row" : "col";
  const before = target.side === "left" || target.side === "top";
  // Without the page, but not tidied yet: the target split keeps its id even with one item left.
  const strip = (n: GridNode): GridNode | null =>
    isSplit(n) ? { ...n, items: n.items.map(strip).filter((c): c is GridNode => c !== null) } : n === page ? null : n;
  const bare = grid.root === null ? null : strip(grid.root);
  if (bare === null) return grid;
  const id = newId(grid.root);
  let found = false;
  const put = (n: GridNode, parent: Split | null): GridNode | GridNode[] => {
    if (isSplit(n) && "from" in target.at && n.id === target.at.node) {
      const keys = n.items.map(nodeKey);
      const a = keys.indexOf(target.at.from);
      const b = keys.indexOf(target.at.to);
      if (a < 0 || b < a) return n;
      // Some of its items, not all (all of them is the split itself, below): they get a split of their own,
      // and the page goes beside that.
      if (b - a + 1 < n.items.length) {
        found = true;
        const run = n.items.slice(a, b + 1);
        const group: GridNode = run.length === 1 ? run[0]! : { id: `n${lastId(grid.root) + 2}`, dir: n.dir, items: run };
        const there: GridNode[] = n.dir === dir ? (before ? [page, ...run] : [...run, page]) : [{ id, dir, items: before ? [page, group] : [group, page] }];
        return { ...n, items: [...n.items.slice(0, a), ...there, ...n.items.slice(b + 1)] };
      }
    }
    if (matches(n, target.at)) {
      if (isSplit(n) && !leaves(n).length) return n;
      found = true;
      // In a split that already runs this way it joins the line; else the two get a split of their own.
      if (parent?.dir === dir) return before ? [page, n] : [n, page];
      return { id, dir, items: before ? [page, n] : [n, page] };
    }
    if (!isSplit(n)) return n;
    return { ...n, items: n.items.flatMap((c) => put(c, n)) };
  };
  const next = put(bare, null);
  if (!found) return grid;
  return { ...grid, root: simplify(Array.isArray(next) ? { id, dir, items: next } : next) };
}

/** The weights after place(grid, page, target): pages dropped beside some of a split's items make a group
 *  that takes the room those items had, so the items beside the group stay as wide (or tall) as they were. */
export function weigh(grid: Grid, page: string, target: Target | null | undefined, w: Weights): Weights {
  if (target?.kind !== "side" || !("from" in target.at)) return w;
  const split = find(grid.root, target.at.node);
  if (!split || split.dir === (target.side === "left" || target.side === "right" ? "row" : "col")) return w;
  const keys = split.items.map(nodeKey).filter((k) => k !== page);
  const a = keys.indexOf(target.at.from);
  const b = keys.indexOf(target.at.to);
  if (a < 0 || b < a || b - a + 1 >= keys.length) return w;
  return { ...w, [newId(grid.root)]: keys.slice(a, b + 1).reduce((t, k) => t + (w[k] ?? 1), 0) };
}

/** How much of its split's room a page or a split takes, beside its neighbours: the share it was given by
 *  dragging a gap, or 1. The root has no neighbour to share with, so it takes it all, whatever share it kept
 *  from when it had one (a page resized, then left alone, would otherwise stop short of the grid's edge). */
export function share(root: GridNode | null, w: Weights, key: string): number {
  if (root === null || nodeKey(root) === key) return 1;
  return w[key] ?? 1;
}

/** Whether a page or a split is only as high as what is on it: a compact page, or a split with no other pages
 *  in it. In a column it takes no share of the height, and what is above and below it gets the rest. */
export function snug(n: GridNode, compact: (id: string) => boolean): boolean {
  return leaves(n).every(compact);
}

/** The least size of a page or a split along `dir` ("row": its width, "col": its height), as a CSS length, so
 *  that nothing in it sticks out, however deep: along its own direction a split needs the sum of its items and
 *  the gaps between them, across it as much as the item that needs the most. page, gap: the least size of a
 *  page (one for all, or each its own, by its id), and the size of a gap, as CSS lengths. */
export function least(n: GridNode, dir: Split["dir"], page: string | ((id: string) => string), gap: string): string {
  if (!isSplit(n)) return typeof page === "string" ? page : page(n);
  const items = n.items.map((c) => least(c, dir, page, gap));
  return n.dir === dir ? `calc(${items.join(` + ${gap} + `)})` : `max(${items.join(", ")})`;
}

/** The arrange view's picture of the grid in a box `width` × `height`: each page's tile (with the splits it
 *  is in, outermost first), each split, and the gaps between neighbours. */
export function geometry(root: GridNode | null, w: Weights, width: number, height: number, box: Box): Geometry {
  const { pad, gap, top } = box;
  const out: Geometry = { tiles: [], splits: {}, gaps: [], x: pad, y: top, w: Math.max(0, width - 2 * pad), h: Math.max(0, height - top - pad), gap };
  const lay = (n: GridNode, r: Rect, path: string[]) => {
    if (!isSplit(n)) {
      out.tiles.push({ page: n, ...r, path });
      return;
    }
    out.splits[n.id] = { id: n.id, dir: n.dir, ...r };
    const row = n.dir === "row";
    const sum = n.items.reduce((t, c) => t + (w[nodeKey(c)] ?? 1), 0) || 1;
    const room = Math.max(0, (row ? r.w : r.h) - gap * (n.items.length - 1));
    let at = row ? r.x : r.y;
    n.items.forEach((c, i) => {
      const size = (room * (w[nodeKey(c)] ?? 1)) / sum;
      lay(c, row ? { x: at, y: r.y, w: size, h: r.h } : { x: r.x, y: at, w: r.w, h: size }, [...path, n.id]);
      at += size;
      const after = n.items[i + 1];
      if (after !== undefined) {
        const next = (room * (w[nodeKey(after)] ?? 1)) / sum;
        out.gaps.push({ kind: row ? "col" : "row", a: nodeKey(c), b: nodeKey(after), px: [size, next], ...(row ? { x: at, y: r.y, w: gap, h: r.h } : { x: r.x, y: at, w: r.w, h: gap }) });
        at += gap;
      }
    });
  };
  if (root) lay(root, { x: out.x, y: out.y, w: out.w, h: out.h }, []);
  return out;
}

export const inside = (r: Rect, p: { x: number; y: number }) => p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;
const near = (a: number, b: number) => Math.abs(a - b) < 0.5;
/** How wide the strip showing a drop is, and how deep into a tile its edges reach (a share of the tile, at most
 *  EDGE px). */
export const STRIP = 8;
const EDGE = 110;

/** The tile a drop at p is about: the one under it, else the nearest. */
function tileAt(geo: Geometry, p: { x: number; y: number }): Tile {
  const dist = (t: Tile) => Math.max(t.x - p.x, 0, p.x - (t.x + t.w)) + Math.max(t.y - p.y, 0, p.y - (t.y + t.h));
  return geo.tiles.find((t) => inside(t, p)) ?? geo.tiles.reduce((best, t) => (dist(t) < dist(best) ? t : best));
}
const bands = (tile: Rect) => ({ x: Math.min(tile.w * 0.33, EDGE), y: Math.min(tile.h * 0.3, EDGE) });
const same = (a: Grid, b: Grid) => JSON.stringify(a.root) === JSON.stringify(b.root);

/** Every drop the tile under p offers `carry`, and the part of the tile that picks each: what the arrange view
 *  outlines faintly, so the places to drop are seen before the pointer is on them. An edge's choices go from
 *  the tile alone (first, furthest from the edge) to ever bigger groups that end at that same edge (last,
 *  right at the edge), sharing the edge's band equally. Between the tile alone and the whole split it is in
 *  come that split's items taken a few at a time, the tile first and then its neighbours one by one: those
 *  before it in the half of the edge nearer them, those after it in the other half. So under four columns a
 *  page can go below one, two, three or all of them, counted from either end. A tile with neighbours on one
 *  side only offers them along its whole edge. Choices that would change nothing are left out. */
export function zones(geo: Geometry, p: { x: number; y: number }, carry: string, grid: Grid): Zones | null {
  if (!geo.tiles.length) return null;
  const tile = tileAt(geo, p);
  const band = bands(tile);
  const g = geo.gap;
  const sides = {} as Record<Side, Choice[]>;
  const rectOf = (key: string): Rect => geo.splits[key] ?? geo.tiles.find((t) => t.page === key) ?? tile;
  const around = (rs: Rect[]): Rect => {
    const x = Math.min(...rs.map((r) => r.x));
    const y = Math.min(...rs.map((r) => r.y));
    return { x, y, w: Math.max(...rs.map((r) => r.x + r.w)) - x, h: Math.max(...rs.map((r) => r.y + r.h)) - y };
  };
  for (const side of ["left", "right", "top", "bottom"] as const) {
    const dir = side === "left" || side === "right" ? "row" : "col";
    const edge = (r: Rect) => (side === "left" ? r.x : side === "right" ? r.x + r.w : side === "top" ? r.y : r.y + r.h);
    // The tile, then each split around it that ends at this same edge and doesn't already run this way
    // (beside such a one is the same as beside its first or last item).
    const scopes: { at: Beside; r: Rect; count: number; whole: boolean; half?: 0 | 1 }[] = [
      { at: { leaf: tile.page }, r: tile, count: 1, whole: geo.tiles.length === 1 },
    ];
    for (let k = tile.path.length - 1; k >= 0; k--) {
      const id = tile.path[k]!;
      const s = geo.splits[id]!;
      if (!near(edge(s), edge(tile))) break;
      if (s.dir === dir) continue;
      // Its items a few at a time, without the carried page: from the one the tile is in towards the start
      // (the first half of the edge), then towards the end (the other half).
      const items = (find(grid.root, id)?.items ?? []).map(nodeKey).filter((key) => key !== carry);
      const i = items.indexOf(tile.path[k + 1] ?? tile.page);
      for (const half of i < 0 ? [] : ([0, 1] as const)) {
        for (let n = 2; n < items.length; n++) {
          const a = half === 0 ? i - n + 1 : i;
          if (a < 0 || a + n > items.length) break;
          const run = items.slice(a, a + n);
          const under = (t: Tile) => t.page !== carry && run.some((key) => t.page === key || t.path.includes(key));
          scopes.push({ at: { node: id, from: run[0]!, to: run[n - 1]! }, r: around(run.map(rectOf)), count: geo.tiles.filter(under).length, whole: false, half });
        }
      }
      scopes.push({ at: { node: id }, r: s, count: geo.tiles.filter((t) => t.path.includes(id)).length, whole: id === tile.path[0] });
    }
    const real = scopes
      .map((s) => ({ ...s, target: { kind: "side", at: s.at, side } as Target }))
      .filter((s) => !same(grid, place(grid, carry, s.target)));
    // Neighbours on both sides: each half of the edge has its own choices. On one side only: the whole edge.
    const halves = ([0, 1] as const).filter((h) => real.some((s) => s.half === h));
    const lists = halves.length === 2 ? halves.map((h) => ({ half: h as 0 | 1 | undefined, of: real.filter((s) => s.half === undefined || s.half === h) })) : [{ half: undefined, of: real }];
    sides[side] = lists.flatMap(({ half, of }) =>
      of.map(({ r, target, count, whole }, i): Choice => {
        const from = 1 - (i + 1) / of.length;
        const to = 1 - i / of.length;
        const full: Rect =
          dir === "row"
            ? { x: side === "left" ? tile.x + band.x * from : tile.x + tile.w - band.x * to, y: tile.y, w: band.x * (to - from), h: tile.h }
            : { x: tile.x + band.x, y: side === "top" ? tile.y + band.y * from : tile.y + tile.h - band.y * to, w: Math.max(0, tile.w - 2 * band.x), h: band.y * (to - from) };
        // Half an edge: the part of the zone on that side of the tile's middle.
        const mid = dir === "row" ? tile.y + tile.h / 2 : tile.x + tile.w / 2;
        const zone: Rect =
          half === undefined
            ? full
            : dir === "row"
              ? { ...full, y: half ? mid : full.y, h: full.h / 2 }
              : { ...full, x: half ? mid : full.x, w: Math.max(0, half ? full.x + full.w - mid : mid - full.x) };
        const mark =
          dir === "row"
            ? { x: (side === "left" ? r.x - g / 2 : r.x + r.w + g / 2) - STRIP / 2, y: r.y, w: STRIP, h: r.h }
            : { x: r.x, y: (side === "top" ? r.y - g / 2 : r.y + r.h + g / 2) - STRIP / 2, w: r.w, h: STRIP };
        return { target, zone, mark, scope: { x: r.x, y: r.y, w: r.w, h: r.h }, count, whole, ...(half === undefined ? {} : { half }) };
      }),
    );
  }
  const target: Target = { kind: "swap", at: tile.page };
  const swap =
    tile.page === carry || same(grid, place(grid, carry, target))
      ? null
      : { target, zone: { x: tile.x + band.x, y: tile.y + band.y, w: Math.max(0, tile.w - 2 * band.x), h: Math.max(0, tile.h - 2 * band.y) } };
  return { tile, swap, sides };
}

/** Where a drop at p would put `carry`, or null when it would change nothing. The middle of a tile swaps. Near
 *  one of its edges, the page goes on that side: beside the tile alone, or beside a bigger group that ends at
 *  that same edge, up to the whole grid; the closer to the edge, the bigger the group. Where the tile has
 *  neighbours on both sides, the half of the edge the pointer is in says which of them the group takes in. */
export function hit(geo: Geometry, p: { x: number; y: number }, carry: string, grid: Grid): Hit | null {
  if (!geo.tiles.length) return { target: { kind: "new" }, mark: { x: geo.x, y: geo.y, w: geo.w, h: geo.h }, scope: null, level: 0, levels: 1 };
  const z = zones(geo, p, carry, grid)!;
  const { tile } = z;
  const band = bands(tile);
  // How far into each edge's band the pointer is: 0 at the edge (or beyond it), 1 at the band's end.
  const depth: Record<Side, number> = {
    left: (p.x - tile.x) / (band.x || 1),
    right: (tile.x + tile.w - p.x) / (band.x || 1),
    top: (p.y - tile.y) / (band.y || 1),
    bottom: (tile.y + tile.h - p.y) / (band.y || 1),
  };
  const side = (Object.keys(depth) as Side[]).filter((s) => depth[s] < 1).sort((a, b) => depth[a] - depth[b])[0];
  if (!side) return z.swap ? { target: z.swap.target, mark: { x: tile.x, y: tile.y, w: tile.w, h: tile.h }, scope: null, level: 0, levels: 1 } : null;
  const half = (side === "left" || side === "right" ? p.y < tile.y + tile.h / 2 : p.x < tile.x + tile.w / 2) ? 0 : 1;
  const real = z.sides[side].filter((c) => c.half === undefined || c.half === half);
  if (!real.length) return null;
  const d = Math.min(1, Math.max(0, depth[side]));
  const level = Math.min(real.length - 1, Math.floor((1 - d) * real.length));
  const { target, mark, scope, count, whole } = real[level]!;
  return { target, mark, scope, side, half, count, whole, level, levels: real.length };
}

/** Where `carry` would be after a drop on `target`, in the same picture as geometry(), or null. Sizes dragged
 *  before stay; anything new takes an equal share. */
export function landing(grid: Grid, carry: string, target: Target, w: Weights, width: number, height: number, box: Box): Rect | null {
  const t = geometry(place(grid, carry, target).root, weigh(grid, carry, target, w), width, height, box).tiles.find((x) => x.page === carry);
  return t ? { x: t.x, y: t.y, w: t.w, h: t.h } : null;
}

/** The gap under point p, to resize by, or null. */
export function gapAt(geo: Geometry, p: { x: number; y: number }): Gap | null {
  return geo.gaps.find((g) => inside(g, p)) ?? null;
}

/** Two neighbours' weights after the gap between them moved by `delta` px: their sum stays, each keeps at
 *  least `min` px (a pair: each its own). px: their sizes now; w: their weights now. */
export function resize(px: [number, number], w: [number, number], delta: number, min: number | [number, number] = 60): [number, number] {
  const [minA, minB] = typeof min === "number" ? [min, min] : min;
  const total = px[0] + px[1];
  if (total <= minA + minB) return w;
  const a = Math.min(total - minB, Math.max(minA, px[0] + delta));
  const sum = w[0] + w[1];
  // Kept fine enough that a gap brought into line with another (snap) is in line to the eye, on any screen.
  const round = (n: number) => Math.round(n * 100000) / 100000;
  return [round((sum * a) / total), round((sum * (total - a)) / total)];
}

/** How near (px) a dragged gap comes to another gap's line before it takes that line. */
export const SNAP = 8;

/** How far a dragged gap moves when the pointer has moved `delta` px: onto the nearest of `lines` (where the
 *  other gaps that run the same way are) when it would be within `reach` px of it, so neighbours' edges end
 *  up in line; else `delta` as it is. Dragging on past the reach leaves the line. at: where the gap was when
 *  the drag began, measured as the lines are. */
export function snap(delta: number, at: number, lines: number[], reach = SNAP): number {
  let best = delta;
  let off = reach;
  for (const line of lines) {
    const d = Math.abs(at + delta - line);
    if (d <= off) {
      off = d;
      best = line - at;
    }
  }
  return best;
}

/** A move of a dragged gap that leaves one of its two neighbours as big as others: by, how far the gap moves
 *  from where the drag began; like, which of the split's items are then the same size (by their place in it). */
export type Alike = { by: number; like: number[] };

/** The moves of the gap between items i and i + 1 of a split that make sizes equal, so its items are easily
 *  made the same width (or height). sizes: every item's size (px) when the drag begins; only the two beside
 *  the gap change, and their sum stays. One of the two becomes as big as another item (like: that item), the
 *  two become as big as each other (like: both), or, with three items or more, one of the two takes an equal
 *  share of the whole split (like: itself), which is the first step to making them all the same. */
export function alike(sizes: number[], i: number): Alike[] {
  const a = sizes[i];
  const b = sizes[i + 1];
  if (a === undefined || b === undefined) return [];
  const out: Alike[] = [{ by: (b - a) / 2, like: [i, i + 1] }];
  sizes.forEach((s, j) => {
    if (j === i || j === i + 1) return;
    out.push({ by: s - a, like: [j] }, { by: b - s, like: [j] });
  });
  if (sizes.length > 2) {
    const even = sizes.reduce((t, s) => t + s, 0) / sizes.length;
    out.push({ by: even - a, like: [i] }, { by: b - even, like: [i + 1] });
  }
  return out;
}
