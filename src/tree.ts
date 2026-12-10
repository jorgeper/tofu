/** <tofu-tree>: rows that hold rows. A row with something inside opens in place, and what is inside is asked
 *  of the app when it is first opened. Tofu knows nothing of files: the app hands over rows.
 *
 *    <tofu-tree id="files" label="Files"></tofu-tree>
 *
 *    files.load = async (path, from) => {
 *      const rows = await myRows(path);           // path: the ids from the top down to the folder opened
 *      return rows.map((r) => ({ id: r.name, name: r.name, folder: r.isFolder, end: r.size }));
 *    };
 *    files.addEventListener("tree-open", (e) => show(e.detail.path));
 *
 *  A long folder may answer { rows, more: true }: a Load more row then asks again with `from`, the number of
 *  rows it has. A load that throws shows "Could not open this" with Try again.
 *
 *  choose="one" makes it a picker: a press on a row chooses it, and its chevron (or a double press) opens it.
 *  choose="many" gives each row a round circle. A row with `disabled` cannot be chosen. `chosen` is the paths
 *  chosen, and `tree-choose` says when they change.
 *
 *  Where it is narrow (a phone, a narrow dialog) it shows one folder at a time, with the way back on top; the
 *  same rows, the same keys. view="tree" or view="column" picks one whatever the width.
 *
 *  Keys: up and down, Home and End, right to open or go in, left to close or go out, Enter or Space to press,
 *  and letters to go to the next row that starts with them. */

import { icon } from "./icon.ts";
import { chooseRow, findNode, pathKey, setRows, shownNodes, treeChain, treeMove, treeTop, typeAhead, type TreeChoose, type TreeNode, type TreeRow } from "./tree-model.ts";

export type { TreeChoose, TreeRow };

/** What a folder holds: its rows, and whether there are more after them. */
export type TreeRows = TreeRow[] | { rows: TreeRow[]; more?: boolean };

/** Asked for the rows in the folder at `path` ([] is the top), starting after the first `from` of them. */
export type TreeLoad = (path: string[], from: number) => TreeRows | Promise<TreeRows>;

/** Narrower than this, a tree shows one folder at a time. */
const NARROW = 420;
/** Letters typed closer together than this are one word to look for. */
const TYPING_MS = 700;

export class TofuTree extends HTMLElement {
  static observedAttributes = ["choose", "view", "label"];

  #top = treeTop();
  #load: TreeLoad | null = null;
  /** The keys of the rows chosen, in the order they were, and each one's path. */
  #chosen: string[] = [];
  #paths = new Map<string, string[]>();
  /** The row the keys go to. */
  #focus: string | null = null;
  /** One folder at a time: the folder in front. */
  #at: TreeNode = this.#top;
  #narrow = false;
  #sizes: ResizeObserver | null = null;
  #wired = false;
  /** Folders reading their next rows, and those where that failed. */
  #adding = new WeakSet<TreeNode>();
  #addFailed = new WeakSet<TreeNode>();
  /** What the last draw made, by key. */
  #nodes = new Map<string, TreeNode>();
  #rows = new Map<string, HTMLElement>();
  #typed = "";
  #typedAt = 0;

  /** The app's way of reading a folder. Setting it starts the tree again from the top. */
  get load(): TreeLoad | null {
    return this.#load;
  }

  set load(load: TreeLoad | null) {
    this.#load = load;
    this.#top = treeTop();
    this.#at = this.#top;
    this.#focus = null;
    this.#chosen = [];
    this.#paths.clear();
    if (this.isConnected) void this.#read(this.#top);
  }

  /** The paths chosen. */
  get chosen(): string[][] {
    return this.#chosen.map((key) => this.#paths.get(key)!);
  }

  set chosen(paths: string[][]) {
    this.#paths = new Map(paths.map((path) => [pathKey(path), [...path]]));
    this.#chosen = [...this.#paths.keys()];
    this.#draw();
  }

  /** The path of the row the keys go to; null with no rows. */
  get current(): string[] | null {
    return this.#focus === null ? null : [...(this.#nodes.get(this.#focus)?.path ?? [])];
  }

  /** The folder in front: the one shown, or in a tree the open folder the current row is, or is in. Where a
   *  new folder made by the app would go. */
  get folder(): string[] {
    if (this.#column) return [...this.#at.path];
    const node = this.#focus === null ? undefined : this.#nodes.get(this.#focus);
    if (!node) return [];
    return [...(node.row.folder && node.state === "open" ? node : (node.parent ?? this.#top)).path];
  }

  /** Opens every folder on the way to `path` and goes to its row. False when a row on the way is not there. */
  async reveal(path: string[]): Promise<boolean> {
    let node = this.#top;
    for (const [i, id] of path.entries()) {
      if (!node.read) await this.#read(node);
      else if (node !== this.#top) node.state = "open";
      const next = node.children.find((child) => child.row.id === id);
      if (!next) {
        this.#draw();
        return false;
      }
      if (i === path.length - 1) this.#at = node;
      node = next;
    }
    this.#focus = path.length ? pathKey(path) : this.#focus;
    this.#draw();
    this.#rows.get(pathKey(path))?.scrollIntoView({ block: "nearest" });
    return true;
  }

  /** Reads the folder at `path` again, after the app changed what is in it. Folders open in it stay open. */
  async refresh(path: string[] = []): Promise<void> {
    const node = findNode(this.#top, path);
    if (!node || !node.read) return;
    const closed = node.state === "closed";
    await this.#read(node);
    if (closed && node !== this.#top && node !== this.#at) node.state = "closed";
    this.#draw();
  }

  connectedCallback() {
    this.classList.add("t-tree");
    if (!this.#wired) {
      this.#wired = true;
      this.addEventListener("click", (event) => this.#onClick(event));
      this.addEventListener("keydown", (event) => this.#onKey(event));
    }
    this.#sizes = new ResizeObserver(() => {
      const narrow = this.clientWidth > 0 && this.clientWidth < NARROW;
      if (narrow === this.#narrow) return;
      const before = this.#column;
      this.#narrow = narrow;
      this.#viewChanged(before);
    });
    this.#sizes.observe(this);
    this.#draw();
    if (this.#load && !this.#top.read && this.#top.state !== "loading") void this.#read(this.#top);
  }

  disconnectedCallback() {
    this.#sizes?.disconnect();
    this.#sizes = null;
  }

  attributeChangedCallback(name: string, was: string | null) {
    if (!this.isConnected) return;
    if (name === "view") {
      const before = was === "column" || (was !== "tree" && this.#narrow);
      this.#viewChanged(before);
    } else this.#draw();
  }

  get #mode(): TreeChoose {
    const mode = this.getAttribute("choose");
    return mode === "one" || mode === "many" ? mode : "none";
  }

  /** Whether one folder shows at a time. */
  get #column(): boolean {
    const view = this.getAttribute("view");
    return view === "column" || (view !== "tree" && this.#narrow);
  }

  /** Going between the two views keeps the place: the folder in front is the one the current row is in. */
  #viewChanged(wasColumn: boolean) {
    const column = this.#column;
    if (column && !wasColumn) {
      const node = this.#focus === null ? undefined : this.#nodes.get(this.#focus);
      this.#at = node?.parent ?? this.#top;
    } else if (!column && wasColumn) {
      for (let node = this.#at; node.parent; node = node.parent) if (node.read) node.state = "open";
    }
    this.#draw();
  }

  /** The rows the keys move among: every row that shows, or the folder in front's. */
  #shown(): TreeNode[] {
    return this.#column ? this.#at.children : shownNodes(this.#top);
  }

  async #read(node: TreeNode, add = false): Promise<void> {
    const load = this.#load;
    if (!load) return;
    const top = this.#top;
    if (add) {
      this.#adding.add(node);
      this.#addFailed.delete(node);
    } else node.state = "loading";
    this.#draw();
    try {
      const got = await load([...node.path], add ? node.children.length : 0);
      // The tree was started again meanwhile: this answer is for the one before.
      if (top !== this.#top) return;
      const rows = Array.isArray(got) ? got : got.rows;
      setRows(node, rows, !Array.isArray(got) && got.more === true, add);
    } catch {
      if (top !== this.#top) return;
      if (add) this.#addFailed.add(node);
      else node.state = "failed";
    }
    this.#adding.delete(node);
    this.#draw();
  }

  /** Opens a folder in place, reading it the first time. */
  #open(node: TreeNode) {
    if (!node.row.folder || node.state === "loading" || node.state === "open") return;
    if (node.read) {
      node.state = "open";
      this.#draw();
    } else void this.#read(node);
  }

  #close(node: TreeNode) {
    if (node.state !== "open") return;
    node.state = "closed";
    // The current row went with it: the folder is the current row.
    const focus = this.#focus === null ? undefined : this.#nodes.get(this.#focus);
    for (let up = focus?.parent; up; up = up.parent) if (up === node) this.#focus = pathKey(node.path);
    this.#draw();
  }

  /** One folder at a time: puts `node` in front. */
  #enter(node: TreeNode) {
    const from = this.#at;
    this.#at = node;
    // Coming back out, the current row is the folder that was left.
    let left: TreeNode | null = from;
    while (left && left.parent !== node) left = left.parent;
    this.#focus = left ? pathKey(left.path) : node.children[0] ? pathKey(node.children[0].path) : null;
    if (node.read) {
      if (node !== this.#top) node.state = "open";
      this.#draw();
    } else void this.#read(node);
  }

  /** What a press on a folder's chevron, or a double press, does: opens or closes it, or goes into it. */
  #twist(node: TreeNode) {
    if (!node.row.folder) return;
    if (this.#column) this.#enter(node);
    else if (node.state === "open") this.#close(node);
    else this.#open(node);
  }

  /** What a press on a row does. */
  #press(node: TreeNode) {
    const mode = this.#mode;
    if (mode === "none" || node.row.disabled) {
      if (node.row.folder) this.#twist(node);
      else if (mode === "none") this.#emit("tree-open", { path: [...node.path], row: node.row });
      return;
    }
    const key = pathKey(node.path);
    this.#chosen = chooseRow(this.#chosen, key, mode);
    this.#paths.set(key, [...node.path]);
    for (const k of this.#paths.keys()) if (!this.#chosen.includes(k)) this.#paths.delete(k);
    this.#draw();
    this.#emit("tree-choose", { chosen: this.chosen });
  }

  #emit(type: string, detail: unknown) {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true }));
  }

  #nodeOf(el: Element | null): TreeNode | undefined {
    const holder = el?.closest<HTMLElement>("[data-key]");
    return holder && this.contains(holder) ? this.#nodes.get(holder.dataset.key!) : undefined;
  }

  #onClick(event: MouseEvent) {
    const target = event.target as Element;
    const act = target.closest<HTMLElement>("[data-act]");
    const node = this.#nodeOf(act ?? target);
    if (!node) return;
    if (act && this.contains(act)) {
      if (act.dataset.act === "twist") {
        this.#focus = pathKey(node.path);
        this.#twist(node);
      } else if (act.dataset.act === "retry") void this.#read(node);
      else if (act.dataset.act === "more") void this.#read(node, true);
      else if (act.dataset.act === "go") this.#enter(node);
      return;
    }
    if (!target.closest(".t-tree-row")) return;
    const key = pathKey(node.path);
    this.#focus = key;
    // A double press opens a folder that a single press chooses: its first press chose it, and the second,
    // which the browser counts, opens it. (Not `dblclick`: the first press drew the row again, and a double
    // click is only told to an element that took both.)
    if (event.detail === 2 && this.#mode !== "none" && node.row.folder && !node.row.disabled) this.#twist(node);
    else this.#press(node);
    this.#rows.get(key)?.focus();
  }

  #onKey(event: KeyboardEvent) {
    const target = event.target as Element;
    if (event.altKey || event.ctrlKey || event.metaKey || !target.classList?.contains("t-tree-row")) return;
    const nodes = this.#shown();
    const at = nodes.findIndex((n) => pathKey(n.path) === this.#focus);
    const node = nodes[at];
    const key = event.key;
    if (key === "Enter" || key === " ") {
      event.preventDefault();
      if (node) this.#press(node);
      return;
    }
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"].includes(key)) {
      event.preventDefault();
      // One folder at a time: right goes in, left goes out.
      if (this.#column && key === "ArrowRight") return void (node?.row.folder && this.#enter(node));
      if (this.#column && key === "ArrowLeft") return void (this.#at.parent && this.#enter(this.#at.parent));
      const move = treeMove(nodes, at, key);
      if (!move) return;
      if ("to" in move) this.#go(nodes[move.to]!);
      else if ("open" in move) this.#open(move.open);
      else this.#close(move.close);
      return;
    }
    if (key.length !== 1) return;
    const now = Date.now();
    this.#typed = now - this.#typedAt < TYPING_MS ? this.#typed + key : key;
    this.#typedAt = now;
    const found = typeAhead(nodes, at, this.#typed);
    if (found >= 0) this.#go(nodes[found]!);
  }

  /** Makes `node`'s row the current one, without drawing the rows again. */
  #go(node: TreeNode) {
    const key = pathKey(node.path);
    if (this.#focus !== null) this.#rows.get(this.#focus)?.setAttribute("tabindex", "-1");
    this.#focus = key;
    const row = this.#rows.get(key);
    if (!row) return;
    row.setAttribute("tabindex", "0");
    row.focus();
    row.scrollIntoView({ block: "nearest" });
  }

  #draw() {
    if (!this.isConnected) return;
    const mode = this.#mode;
    const column = this.#column;
    const from = column ? this.#at : this.#top;
    const active = document.activeElement;
    const held = active instanceof HTMLElement && active !== this && this.contains(active);

    this.setAttribute("role", "tree");
    const label = this.getAttribute("label");
    if (label) this.setAttribute("aria-label", label);
    if (mode === "many") this.setAttribute("aria-multiselectable", "true");
    else this.removeAttribute("aria-multiselectable");
    this.toggleAttribute("data-column", column);

    const shown = this.#shown();
    if (this.#focus === null || !shown.some((n) => pathKey(n.path) === this.#focus)) {
      this.#focus = shown[0] ? pathKey(shown[0].path) : null;
    }
    // What a press can name: the rows drawn below, and with one folder at a time every folder on the way to
    // the one in front, which the path above it names.
    this.#nodes = new Map((column ? treeChain(this.#at) : [this.#top]).map((node) => [pathKey(node.path), node]));
    this.#rows = new Map();
    const out: HTMLElement[] = [];
    if (column) out.push(this.#pathBar());

    const walk = (node: TreeNode) => {
      for (const [i, child] of node.children.entries()) {
        out.push(this.#row(child, i, node.children.length, mode, column));
        if (column || !child.row.folder) continue;
        if (child.state === "open") {
          walk(child);
          out.push(...this.#notes(child, child.level));
        } else if (child.state === "failed") out.push(...this.#notes(child, child.level));
      }
    };
    walk(from);
    out.push(...this.#notes(from, column ? 0 : from.level));
    this.replaceChildren(...out);
    if (held && this.#focus !== null) this.#rows.get(this.#focus)?.focus();
  }

  #row(node: TreeNode, index: number, of: number, mode: TreeChoose, column: boolean): HTMLElement {
    const { row } = node;
    const key = pathKey(node.path);
    this.#nodes.set(key, node);
    const el = document.createElement("div");
    el.className = "t-item t-tree-row";
    el.dataset.key = key;
    el.setAttribute("role", "treeitem");
    el.setAttribute("aria-level", String(column ? 1 : node.level));
    el.setAttribute("aria-posinset", String(index + 1));
    el.setAttribute("aria-setsize", String(of + (node.parent?.more ? 1 : 0)));
    el.setAttribute("tabindex", key === this.#focus ? "0" : "-1");
    el.style.setProperty("--depth", String(column ? 0 : node.level - 1));
    if (row.folder) el.setAttribute("aria-expanded", String(!column && node.state === "open"));
    if (node.state === "loading") el.setAttribute("aria-busy", "true");
    const chosen = this.#chosen.includes(key);
    if (mode !== "none") {
      el.setAttribute("aria-selected", String(chosen));
      if (row.disabled) el.setAttribute("aria-disabled", "true");
    }

    // In a tree the chevron leads the row and turns when it opens; a row with nothing inside keeps its place.
    if (!column) el.append(row.folder ? this.#chevron(row.name, node.state === "open") : span("t-tree-twist"));
    if (mode === "many") {
      const pick = span("t-item-pick");
      const box = document.createElement("input");
      box.type = "checkbox";
      box.tabIndex = -1;
      box.checked = chosen;
      box.disabled = row.disabled === true;
      box.setAttribute("aria-hidden", "true");
      pick.append(box);
      el.append(pick);
    }
    const picture = span(row.folder ? "t-tree-icon folder" : "t-tree-icon");
    picture.append(icon(row.icon ?? (row.folder ? "folder" : "file"), 20));
    const main = span("t-item-main");
    const title = span("t-item-title");
    title.textContent = row.name;
    main.append(title);
    const end = span("t-item-end");
    if (node.state === "loading") end.append(span("t-spinner"));
    else if (row.end) end.append(row.end);
    // One folder at a time: the chevron ends the row, and goes in.
    if (column && row.folder) end.append(this.#chevron(row.name, false));
    el.append(picture, main, end);
    this.#rows.set(key, el);
    return el;
  }

  #chevron(name: string, open: boolean): HTMLElement {
    const twist = document.createElement("button");
    twist.type = "button";
    twist.className = "t-tree-twist";
    twist.dataset.act = "twist";
    twist.tabIndex = -1;
    twist.setAttribute("aria-label", `${open ? "Close" : "Open"} ${name}`);
    twist.append(icon("chevron-right", 16));
    return twist;
  }

  /** What follows a folder's rows: that it is being read, could not be, is empty, or has more. */
  #notes(node: TreeNode, depth: number): HTMLElement[] {
    const key = pathKey(node.path);
    const note = (...parts: (string | Node)[]) => {
      const el = document.createElement("div");
      el.className = "t-tree-note";
      el.dataset.key = key;
      el.setAttribute("role", "none");
      el.style.setProperty("--depth", String(depth));
      el.append(...parts);
      return el;
    };
    const button = (act: string, words: string) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "t-btn small";
      b.dataset.act = act;
      b.textContent = words;
      return b;
    };
    const top = node === this.#top || node === this.#at;
    if (node.state === "loading") return top ? [note(span("t-spinner"), "Loading…")] : [];
    if (node.state === "failed") return [note("Could not open this.", button("retry", "Try again"))];
    if (!node.read) return [];
    const out: HTMLElement[] = [];
    if (node.children.length === 0) out.push(note("Nothing in here."));
    if (this.#adding.has(node)) out.push(note(span("t-spinner"), "Loading more…"));
    else if (this.#addFailed.has(node)) out.push(note("Could not read more.", button("more", "Try again")));
    else if (node.more) out.push(note(button("more", "Load more")));
    return out;
  }

  /** One folder at a time: the way back, and where this folder is. */
  #pathBar(): HTMLElement {
    const bar = document.createElement("nav");
    bar.className = "t-tree-path";
    bar.setAttribute("aria-label", "Folder");
    const chain = treeChain(this.#at);
    const name = (node: TreeNode) => (node === this.#top ? (this.getAttribute("label") ?? "All") : node.row.name);
    const back = document.createElement("button");
    back.type = "button";
    back.className = "t-btn icon quiet";
    back.setAttribute("aria-label", "Back");
    back.append(icon("chevron-left", 18));
    const parent = this.#at.parent;
    if (parent) {
      back.dataset.act = "go";
      back.dataset.key = pathKey(parent.path);
    } else back.disabled = true;
    bar.append(back);
    for (const node of chain) {
      if (node !== chain[0]) bar.append(icon("chevron-right", 14));
      if (node === this.#at) {
        const here = span("t-tree-here");
        here.setAttribute("aria-current", "location");
        here.textContent = name(node);
        bar.append(here);
        continue;
      }
      const crumb = document.createElement("button");
      crumb.type = "button";
      crumb.className = "t-btn small quiet";
      crumb.dataset.act = "go";
      crumb.dataset.key = pathKey(node.path);
      crumb.textContent = name(node);
      bar.append(crumb);
    }
    // The folder in front is at the end of a long path: that end is what shows.
    queueMicrotask(() => (bar.scrollLeft = bar.scrollWidth));
    return bar;
  }
}

function span(className: string): HTMLSpanElement {
  const el = document.createElement("span");
  el.className = className;
  return el;
}
