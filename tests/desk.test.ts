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

const real = { document: globalThis.document, window: globalThis.window, matchMedia: globalThis.matchMedia, HTMLElement: globalThis.HTMLElement };
let Desk: typeof DeskType;
beforeAll(async () => {
  const make = () => new FakeElement();
  Object.assign(globalThis, { document: { createElement: make, createElementNS: make, activeElement: null }, window: new EventTarget(), matchMedia: () => screen, HTMLElement: FakeElement });
  // Read once there is an HTMLElement: the icons are made from one.
  ({ Desk } = await import("../src/pages.ts"));
});
afterAll(() => {
  Object.assign(globalThis, real);
});

const el = () => document.createElement("div");
const pages = (ref: PageRef) => ({ title: ref.kind, draw: el });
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
