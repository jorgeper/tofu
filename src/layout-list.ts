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
   *  keeps each layout by itself. A promise that fails says it could not be kept: the change is
   *  taken back. The next change waits until it has settled. */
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

/** The list and which layout in it is in use: the one chosen or saved last, by its name. */
type State = { list: Layout[]; used: string | null };
/** A step from one state to the next; with a change, one the store has to keep first. fits: whether the layouts
 *  it names are still those it was asked for; begun: it was, and the store has been given it. */
type Step = { to: (s: State) => State; fits?: (list: Layout[]) => boolean; begun?: boolean; change?: LayoutChange; done?: (kept: boolean) => void };
const after = (s: State, step: Step): State => (step.begun || !step.fits || step.fits(s.list) ? step.to(s) : s);

/** The list as it is now, kept in a store: read from it once, and given to it after each change. The store is
 *  given one change at a time, so a slow one never puts an older list over a newer. What is shown is what the
 *  store has with the steps still to be kept done to it: one that fails is left out, and those after it stay,
 *  unless a name they use then stands for another layout than when they were asked for. Those fail too: the
 *  person never said that one could be saved over, or deleted. */
export class LayoutList {
  #store: LayoutStore;
  #changed: () => void;
  #kept: State;
  #steps: Step[] = [];
  #running = false;
  #state: "reading" | "ready" | "failed" = "reading";
  #reads = 0;

  /** changed: told each time the list, its state or the layout in use is another. used: the one in use when
   *  the app was left. */
  constructor(store: LayoutStore, changed: () => void, used: string | null = null) {
    this.#store = store;
    this.#changed = changed;
    this.#kept = { list: [], used };
  }

  get #now(): State {
    return this.#steps.reduce(after, this.#kept);
  }

  get all(): Layout[] {
    return [...this.#now.list];
  }

  /** The name of the layout in use, or null. */
  get used(): string | null {
    const { list, used } = this.#now;
    return (used !== null && layoutNamed(list, used)?.name) || null;
  }

  /** The same, without what the store has not kept yet: what to remember for the next time. */
  get usedKept(): string | null {
    return this.#kept.used;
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
    this.#kept = { ...this.#kept, list: layoutsFrom(raw) };
    this.#state = "ready";
    this.#changed();
  }

  /** Marks `layout`, one of the list, as the one in use. */
  use({ name, arrangement }: Layout) {
    // Found by what it holds: a rename that is not kept yet may still fail, and give its name back to another.
    this.#steps.push({ to: ({ list }) => ({ list, used: (list.find((l) => l.arrangement === arrangement) ?? layoutNamed(list, name))?.name ?? null }) });
    void this.#run();
  }

  save(name: string, arrangement: Arrangement): Promise<boolean> {
    return this.#put({ did: "save", name: name.trim() }, ({ list }) => ({ list: saveLayout(list, name, arrangement), used: name.trim() }));
  }

  rename(was: string, name: string): Promise<boolean> {
    return this.#put({ did: "rename", name: name.trim(), was: layoutNamed(this.all, was)?.name ?? was }, ({ list, used }) => {
      // The layout of that name that goes takes its mark with it.
      const mark = used === null ? null : sameName(used, was) ? name.trim() : sameName(used, name) ? null : used;
      return { list: renameLayout(list, was, name), used: mark };
    });
  }

  delete(name: string): Promise<boolean> {
    return this.#put({ did: "delete", name }, ({ list, used }) => ({ list: deleteLayout(list, name), used: used !== null && sameName(used, name) ? null : used }));
  }

  /** Shows a change at once and gives it to the store in its turn: false when that could not keep it, and the
   *  change is then taken back. */
  #put(change: LayoutChange, to: Step["to"]): Promise<boolean> {
    if (this.#state !== "ready") return Promise.resolve(false);
    // What is under each name the change is about, as the person saw it.
    const under = (list: Layout[]) => JSON.stringify([change.name, change.was ?? change.name].map((n) => layoutNamed(list, n)?.arrangement ?? null));
    const asked = under(this.all);
    return new Promise((done) => {
      this.#steps.push({ to, change, done, fits: (list) => under(list) === asked });
      void this.#run();
    });
  }

  async #run() {
    this.#changed();
    if (this.#running) return;
    this.#running = true;
    for (let step = this.#steps[0]; step; step = this.#steps[0]) {
      let kept = true;
      if (step.change) {
        const { list } = after(this.#kept, step);
        // The same list: it does not fit any more, or what it was about is gone.
        kept = list !== this.#kept.list;
        step.begun = kept;
        try {
          if (kept) await this.#store.save([...list], step.change);
        } catch {
          kept = false;
        }
      }
      // From the list as it is by now: another may have been taken meanwhile.
      if (kept) this.#kept = step.to(this.#kept);
      this.#steps.shift();
      this.#changed();
      step.done?.(kept);
    }
    this.#running = false;
  }
}
