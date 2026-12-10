/** What a tree is, apart from how it is drawn: its rows, which are open, which row a key moves to, and what
 *  is chosen. <tofu-tree> (tree.ts) draws it; nothing here touches the page, so it is tested as it is. */

import type { IconName } from "./icons.ts";

/** One row, as the app hands it over. */
export type TreeRow = {
  /** Its name among the rows beside it: a row's path is the ids from the top down to it. */
  id: string;
  /** What it shows. */
  name: string;
  /** Whether it holds rows, and so can be opened. */
  folder?: boolean;
  /** Its picture. Left out, a folder shows a folder and anything else a file. */
  icon?: IconName;
  /** Words at its end: a size, a date, a count. */
  end?: string;
  /** It can be seen and opened, and not chosen. */
  disabled?: boolean;
};

/** Where a row that can be opened stands: never opened, waiting for its rows, open, or it could not be read. */
export type TreeState = "closed" | "loading" | "open" | "failed";

/** A row in the tree, with what was read of its inside. The top of the tree is a node too: one with no row
 *  to show, whose children are the first rows. */
export type TreeNode = {
  row: TreeRow;
  path: string[];
  /** 1 for the first rows, as aria-level counts; 0 for the top. */
  level: number;
  parent: TreeNode | null;
  state: TreeState;
  /** Whether its rows were read: then they are kept while it is closed too, and opening it again does not ask again. */
  read: boolean;
  children: TreeNode[];
  /** Whether there are more rows inside than were read so far. */
  more: boolean;
};

/** The top of a tree: open by nature, with nothing read yet. */
export function treeTop(): TreeNode {
  return { row: { id: "", name: "", folder: true }, path: [], level: 0, parent: null, state: "closed", read: false, children: [], more: false };
}

/** A node for `row` inside `parent`. */
export function treeNode(row: TreeRow, parent: TreeNode): TreeNode {
  return { row, path: [...parent.path, row.id], level: parent.level + 1, parent, state: "closed", read: false, children: [], more: false };
}

/** A path as one string, to keep in a set or on an element. Ids may hold any character. */
export function pathKey(path: readonly string[]): string {
  return JSON.stringify(path);
}

/** Puts `rows` inside `node`, after what is there when `add` is set. A row that was there before under the
 *  same id keeps what was read of its own inside, so a folder read again does not close the ones open in it. */
export function setRows(node: TreeNode, rows: readonly TreeRow[], more: boolean, add = false): void {
  const before = new Map(node.children.map((child) => [child.row.id, child]));
  const next = rows.map((row) => {
    const was = before.get(row.id);
    if (!was || add) return treeNode(row, node);
    was.row = row;
    if (!row.folder) Object.assign(was, { state: "closed", read: false, children: [], more: false });
    return was;
  });
  node.children = add ? [...node.children, ...next.filter((n) => !before.has(n.row.id))] : next;
  node.more = more;
  node.read = true;
  node.state = "open";
}

/** The node at `path` under `top`, when it was read; null when not. */
export function findNode(top: TreeNode, path: readonly string[]): TreeNode | null {
  let node: TreeNode | null = top;
  for (const id of path) {
    node = node.children.find((child) => child.row.id === id) ?? null;
    if (!node) return null;
  }
  return node;
}

/** The folders from the top down to `node`, itself last: what a path shown above it names. */
export function treeChain(node: TreeNode): TreeNode[] {
  const chain: TreeNode[] = [];
  for (let at: TreeNode | null = node; at; at = at.parent) chain.unshift(at);
  return chain;
}

/** The rows that show under `from`, in order from top to bottom: each row, and under an open one its rows. */
export function shownNodes(from: TreeNode): TreeNode[] {
  const out: TreeNode[] = [];
  const walk = (node: TreeNode) => {
    for (const child of node.children) {
      out.push(child);
      if (child.state === "open") walk(child);
    }
  };
  walk(from);
  return out;
}

/** What a key does with the row at `at` among the rows that show: go to another row, open a row, or close
 *  one. Nothing for a key the tree does not take, or one with nowhere to go. */
export type TreeMove = { to: number } | { open: TreeNode } | { close: TreeNode } | null;

export function treeMove(nodes: readonly TreeNode[], at: number, key: string): TreeMove {
  const node = nodes[at];
  if (!node) return nodes.length && (key === "ArrowDown" || key === "Home") ? { to: 0 } : null;
  switch (key) {
    case "ArrowDown":
      return at + 1 < nodes.length ? { to: at + 1 } : null;
    case "ArrowUp":
      return at > 0 ? { to: at - 1 } : null;
    case "Home":
      return at === 0 ? null : { to: 0 };
    case "End":
      return at === nodes.length - 1 ? null : { to: nodes.length - 1 };
    case "ArrowRight":
      // A closed folder opens; an open one gives way to its first row.
      if (!node.row.folder) return null;
      if (node.state !== "open") return node.state === "loading" ? null : { open: node };
      return nodes[at + 1]?.parent === node ? { to: at + 1 } : null;
    case "ArrowLeft": {
      // An open folder closes; anything else gives way to the folder it is in.
      if (node.row.folder && node.state === "open") return { close: node };
      const up = node.parent ? nodes.indexOf(node.parent) : -1;
      return up >= 0 ? { to: up } : null;
    }
    default:
      return null;
  }
}

/** The row typed letters go to: the next one after `at` whose name starts with them, going round once. The
 *  same letter typed again goes on to the next such row. -1 when no row starts so. */
export function typeAhead(nodes: readonly TreeNode[], at: number, letters: string): number {
  const wanted = letters.toLowerCase();
  if (!wanted || !nodes.length) return -1;
  const starts = (i: number) => nodes[i]!.row.name.toLowerCase().startsWith(wanted);
  // More than one letter: the row the first letter found stays, while it still fits.
  if (wanted.length > 1 && at >= 0 && starts(at)) return at;
  for (let step = 1; step <= nodes.length; step++) {
    const i = (Math.max(at, -1) + step) % nodes.length;
    if (starts(i)) return i;
  }
  return -1;
}

/** How rows are chosen: not at all, one at a time, or several. */
export type TreeChoose = "none" | "one" | "many";

/** What is chosen after a press on the row with this key. One: that row, and a second press leaves it chosen
 *  (another row is chosen in its place, not none). Many: it is added, or taken out when it was in. */
export function chooseRow(chosen: readonly string[], key: string, mode: TreeChoose): string[] {
  if (mode === "none") return [];
  if (mode === "one") return [key];
  return chosen.includes(key) ? chosen.filter((k) => k !== key) : [...chosen, key];
}
