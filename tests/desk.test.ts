// The desk's own bookkeeping, on a stand-in for the document: what is only seen is looked at in the demo.
import { afterAll, beforeAll, expect, test } from "bun:test";
import type { Desk as DeskType, PageRef } from "../src/pages.ts";

/** As much of an element as a desk uses. */
class FakeElement extends EventTarget {
  children: FakeElement[] = [];
  parent: FakeElement | null = null;
  dataset: Record<string, string> = {};
  style: Record<string, unknown> = { setProperty() {}, removeProperty() {} };
  scrollTop = 0;
  #classes = new Set<string>();
  classList = {
    add: (...names: string[]) => names.forEach((n) => this.#classes.add(n)),
    remove: (...names: string[]) => names.forEach((n) => this.#classes.delete(n)),
    contains: (name: string) => this.#classes.has(name),
    toggle: (name: string, on = !this.#classes.has(name)) => (on ? this.#classes.add(name) : this.#classes.delete(name), on),
  };
  set className(names: string) {
    this.#classes = new Set(names.split(" ").filter(Boolean));
  }
  get childNodes() {
    return this.children;
  }
  get firstElementChild(): FakeElement | null {
    return this.children[0] ?? null;
  }
  get parentElement() {
    return this.parent;
  }
  #beside(by: number): FakeElement | null {
    const all = this.parent?.children ?? [];
    return all[all.indexOf(this) + by] ?? null;
  }
  get previousElementSibling(): FakeElement | null {
    return this.#beside(-1);
  }
  get nextElementSibling(): FakeElement | null {
    return this.#beside(1);
  }
  append(...nodes: FakeElement[]) {
    for (const n of nodes) {
      n.remove();
      n.parent = this;
      this.children.push(n);
    }
  }
  replaceChildren(...nodes: FakeElement[]) {
    for (const n of [...this.children]) n.remove();
    this.append(...nodes);
  }
  remove() {
    if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this);
    this.parent = null;
  }
  setAttribute() {}
  removeAttribute() {}
  querySelector() {
    return null;
  }
  querySelectorAll() {
    return [];
  }
}

/** The screen: `wide` as the window is now. */
const screen = Object.assign(new EventTarget(), { matches: true });
function resizeTo(wide: boolean) {
  screen.matches = wide;
  screen.dispatchEvent(new Event("change"));
}

/** Nothing has a size here, so nothing is told. */
class FakeResizeObserver {
  observe() {}
  unobserve() {}
}

const real = { ResizeObserver: globalThis.ResizeObserver,  document: globalThis.document, window: globalThis.window, matchMedia: globalThis.matchMedia, HTMLElement: globalThis.HTMLElement };
let Desk: typeof DeskType;
beforeAll(async () => {
  const make = () => new FakeElement();
  Object.assign(globalThis, { document: { createElement: make, createElementNS: make, activeElement: null }, window: new EventTarget(), matchMedia: () => screen, HTMLElement: FakeElement, ResizeObserver: FakeResizeObserver });
  // Read once there is an HTMLElement: the icons are made from one.
  ({ Desk } = await import("../src/pages.ts"));
});
afterAll(() => {
  Object.assign(globalThis, real);
});

const el = () => document.createElement("div");
/** What each page showed when it was last drawn. */
const drawn: Record<string, string> = {};
const draws = (kind: string, how: string) => () => ((drawn[kind] = how), el());
/** Meters have a compact version, the others none. */
const pages = (ref: PageRef) => ({ title: ref.kind, draw: draws(ref.kind, "full"), ...(ref.kind.startsWith("meters") ? { compact: draws(ref.kind, "compact") } : {}) });
const deskOf = (...kinds: string[]) => {
  const desk = new Desk({ element: el(), pages, fixed: { kind: "main" } });
  return { desk, ids: kinds.map((kind) => desk.add([{ kind }])) };
};

/** The pages with the ring on them now. */
function ringed(desk: DeskType): string[] {
  const under = (n: FakeElement): FakeElement[] => [n, ...n.children.flatMap(under)];
  return under(desk.element as unknown as FakeElement).filter((n) => n.classList.contains("t-flash")).map((n) => n.dataset.page!);
}

test("a ring that played does not play again when the desk is laid out again", () => {
  const { desk, ids } = deskOf("a", "b", "c");
  const [a, b, c] = ids as [string, string, string];
  const point = () => [a, b].forEach((id) => desk.flash(id));

  point();
  expect(ringed(desk)).toEqual(expect.arrayContaining([a, b]));
  desk.close(c);
  expect(ringed(desk)).toEqual([]);

  point();
  const d = desk.add([{ kind: "d" }]);
  expect(ringed(desk)).toEqual([d]);

  point();
  resizeTo(false);
  resizeTo(true);
  expect(ringed(desk)).toEqual([]);
});

test("a page pointed to a second time has its ring again", () => {
  const { desk, ids } = deskOf("a", "b");
  desk.flash(ids[0]!);
  desk.close(ids[1]!);
  desk.flash(ids[0]!);
  expect(ringed(desk)).toEqual([ids[0]!]);
});

/** The box of page `id`, as it is on the desk now. */
function boxOf(desk: DeskType, id: string): FakeElement {
  const under = (n: FakeElement): FakeElement[] => [n, ...n.children.flatMap(under)];
  return under(desk.element as unknown as FakeElement).find((n) => n.dataset.page === id)!;
}
const over = (id: string, under: string) => ({ kind: "side", at: { leaf: under }, side: "top" }) as const;

test("only a page with a compact version is made compact, and full again", () => {
  const { desk, ids } = deskOf("meters", "list");
  const [meters, list] = ids as [string, string];
  desk.compact(list);
  expect(desk.arrangement.compact).toBeUndefined();
  desk.compact(meters);
  expect(desk.arrangement.compact).toEqual([meters]);
  expect(drawn.meters).toBe("compact");
  desk.compact(meters, false);
  expect(desk.arrangement).not.toHaveProperty("compact");
  expect(drawn.meters).toBe("full");
});

test("in a column a compact page takes no share of the height, and the others take all of it", () => {
  const { desk } = deskOf();
  const id = desk.add([{ kind: "meters" }], over("", "main"));
  const shares = () => [id, "main"].map((p) => Number(boxOf(desk, p).style.flexGrow));
  expect(shares()).toEqual([1000, 1000]);
  desk.compact(id);
  expect(shares()).toEqual([0, 1000]);
  desk.compact(id, false);
  expect(shares()).toEqual([1000, 1000]);
});

test("which pages are compact comes back with the arrangement, and one kept without it still loads", () => {
  const { desk, ids } = deskOf("meters", "list");
  desk.compact(ids[0]!);
  const kept = desk.arrangement;
  desk.reset();
  expect(desk.arrangement.compact).toBeUndefined();
  desk.arrangeAs(kept);
  expect(desk.arrangement).toEqual(kept);
  expect(drawn.meters).toBe("compact");
  const { compact: _, ...before } = kept;
  desk.arrangeAs(before);
  expect(desk.arrangement).toEqual(before);
  expect(drawn.meters).toBe("full");
  // What is not a list of its pages is left out.
  desk.arrangeAs({ ...before, compact: [ids[1], "gone", 3] });
  expect(drawn.list).toBe("full");
  desk.arrangeAs({ ...before, compact: "p1" });
  expect(desk.arrangement).toEqual(before);
});

test("on a phone and maximized a compact page is full, and compact again after", () => {
  const { desk, ids } = deskOf("meters", "list");
  desk.compact(ids[0]!);
  desk.maximize(ids[0]!);
  expect(drawn.meters).toBe("full");
  desk.restore();
  expect(drawn.meters).toBe("compact");
  resizeTo(false);
  expect(drawn.meters).toBe("full");
  resizeTo(true);
  expect(drawn.meters).toBe("compact");
  desk.compact("main");
  expect(desk.arrangement.compact).toEqual([ids[0]!]);
});
