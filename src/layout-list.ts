/** The layouts of a desk saved under names (layouts.ts), without the page: the list, what is done to it, where
 *  it is kept, and the small picture of each. Nothing here touches the document, so it is tested as it is.
 *
 *  A layout holds an arrangement as the desk gave it, and gives it back unchanged: only the picture reads it. */

import { geometry, normalize, type Rect, type Weights } from "./grid.ts";
import type { Arrangement } from "./pages.ts";

/** A layout: its name, and the arrangement the desk had when it was saved. No two have the same name. */
export type Layout = { name: string; arrangement: Arrangement };

/** What was just done to the list. `was`: the name before a rename. */
export type LayoutChange = { did: "save" | "rename" | "delete"; name: string; was?: string };

/** Where an app keeps the layouts, on its server, say. */
export type LayoutStore = {
  /** The layouts kept: what save() was last given, or anything else when there are none yet. */
  load: () => unknown;
  /** Keeps the whole list, in its order, after each change. `change` says which one it was, for an app that
   *  keeps each layout by itself. A promise that fails says it could not be kept: the list goes back. */
  save: (layouts: Layout[], change: LayoutChange) => unknown;
};

/** Two names that are the same to a person: big and small letters, and spaces around them, do not count. */
export const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export const layoutNamed = (list: Layout[], name: string): Layout | undefined => list.find((l) => sameName(l.name, name));

/** The layouts in what a store gave: what is not one is dropped, and of two with one name the first stays. */
export function layoutsFrom(raw: unknown): Layout[] {
  const out: Layout[] = [];
  for (const l of Array.isArray(raw) ? (raw as (Partial<Layout> | null)[]) : []) {
    if (!l || typeof l.name !== "string" || !l.name.trim() || !l.arrangement || typeof l.arrangement !== "object") continue;
    if (!layoutNamed(out, l.name)) out.push(l as Layout);
  }
  return out;
}

/** With `arrangement` under `name`: in the place of the layout of that name, or as the last. */
export function saveLayout(list: Layout[], name: string, arrangement: Arrangement): Layout[] {
  const fresh = { name: name.trim(), arrangement };
  return layoutNamed(list, name) ? list.map((l) => (sameName(l.name, name) ? { ...l, ...fresh } : l)) : [...list, fresh];
}

/** With the layout `was` called `name`; another one of that name goes. */
export function renameLayout(list: Layout[], was: string, name: string): Layout[] {
  const it = layoutNamed(list, was);
  if (!it) return list;
  return list.filter((l) => l === it || !sameName(l.name, name)).map((l) => (l === it ? { ...l, name: name.trim() } : l));
}

export const deleteLayout = (list: Layout[], name: string): Layout[] => list.filter((l) => !sameName(l.name, name));

/** Where an arrangement's pages are in a box `width` × `height`: main, for the app's main page. */
export function layoutPicture(arrangement: unknown, width: number, height: number, gap = 2): (Rect & { main: boolean })[] {
  const { root, w } = (arrangement ?? {}) as { root?: unknown; w?: unknown };
  const weights: Weights = {};
  for (const [k, v] of Object.entries(w && typeof w === "object" ? w : {})) if (typeof v === "number" && v > 0 && Number.isFinite(v)) weights[k] = v;
  // With no tree that can be read, the desk shows the main page alone.
  return geometry(normalize(root) ?? "main", weights, width, height, { pad: 0, gap, top: 0 }).tiles.map(({ page, x, y, w, h }) => ({ x, y, w, h, main: page === "main" }));
}

/** The list as it is now, kept in a store: read from it once, and given to it after each change. */
export class LayoutList {
  #store: LayoutStore;
  #changed: () => void;
  #all: Layout[] = [];
  #state: "reading" | "ready" | "failed" = "reading";
  #reads = 0;

  /** changed: told each time the list or its state is another. */
  constructor(store: LayoutStore, changed: () => void) {
    this.#store = store;
    this.#changed = changed;
  }

  get all(): Layout[] {
    return [...this.#all];
  }

  /** Until it is "ready" nothing can be saved: that would put a list of one over those that were not read. */
  get state(): "reading" | "ready" | "failed" {
    return this.#state;
  }

  /** Reads the list from the store. */
  async read(): Promise<void> {
    const mine = ++this.#reads;
    this.#state = "reading";
    this.#changed();
    try {
      const got = await this.#store.load();
      if (mine === this.#reads) this.take(got);
    } catch {
      if (mine !== this.#reads) return;
      this.#state = "failed";
      this.#changed();
    }
  }

  /** Another list in place of this one, as the store has it now. It is not given back to the store. */
  take(raw: unknown) {
    this.#reads++;
    this.#all = layoutsFrom(raw);
    this.#state = "ready";
    this.#changed();
  }

  save(name: string, arrangement: Arrangement): Promise<boolean> {
    return this.#put(saveLayout(this.#all, name, arrangement), { did: "save", name: name.trim() });
  }

  rename(was: string, name: string): Promise<boolean> {
    return this.#put(renameLayout(this.#all, was, name), { did: "rename", name: name.trim(), was: layoutNamed(this.#all, was)?.name ?? was });
  }

  delete(name: string): Promise<boolean> {
    return this.#put(deleteLayout(this.#all, name), { did: "delete", name });
  }

  /** Shows the new list at once and gives it to the store: false when that could not keep it, and the list is
   *  then as it was, unless it has changed again since. */
  async #put(next: Layout[], change: LayoutChange): Promise<boolean> {
    if (this.#state !== "ready") return false;
    const before = this.#all;
    this.#all = next;
    this.#changed();
    try {
      await this.#store.save([...next], change);
      return true;
    } catch {
      if (this.#all === next) {
        this.#all = before;
        this.#changed();
      }
      return false;
    }
  }
}
