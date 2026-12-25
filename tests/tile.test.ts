// An app's icon on a tile: the drawing until the picture is there, and for good when it cannot be read.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { tile } from "../src/tile.ts";

/** As much of an element as a tile uses. */
class FakeElement {
  children: FakeElement[] = [];
  className = "";
  complete = false;
  naturalWidth = 0;
  #src = "";
  #heard = new Map<string, () => void>();
  constructor(readonly tag: string) {}
  get src() {
    return this.#src;
  }
  set src(address: string) {
    this.#src = address;
    asked.push(this);
    if (cached.has(address)) [this.complete, this.naturalWidth] = [true, 64];
  }
  setAttribute() {}
  append(...nodes: FakeElement[]) {
    this.children.push(...nodes);
  }
  replaceChildren(...nodes: FakeElement[]) {
    this.children = nodes;
  }
  addEventListener(type: string, listener: () => void) {
    this.#heard.set(type, listener);
  }
  fire(type: string) {
    this.#heard.get(type)?.();
  }
}

/** The pictures asked for, and the addresses the browser has already. */
const asked: FakeElement[] = [];
const cached = new Set<string>();
const real = globalThis.document;

beforeAll(() => {
  globalThis.document = { createElement: (tag: string) => new FakeElement(tag) } as unknown as Document;
});
afterAll(() => {
  globalThis.document = real;
});

const draw = (...args: Parameters<typeof tile>) => tile(...args) as unknown as FakeElement;
const holds = (box: FakeElement) => box.children.map((c) => c.tag);

test("with no picture it holds the drawing, small or large", () => {
  expect(holds(draw("app"))).toEqual(["tofu-icon"]);
  expect(draw("app").className).toBe("t-tile");
  expect(draw("app", { large: true }).className).toBe("t-tile large");
});

test("the picture takes the drawing's place once it is there", () => {
  const box = draw("app", { src: "/a.png" });
  expect(holds(box)).toEqual(["tofu-icon"]);
  asked.at(-1)!.fire("load");
  expect(holds(box)).toEqual(["img"]);
});

test("a picture the browser has already is there at once", () => {
  cached.add("/b.png");
  expect(holds(draw("app", { src: "/b.png" }))).toEqual(["img"]);
});

test("a picture that cannot be read leaves the drawing, and is not asked for again", () => {
  const box = draw("app", { src: "/gone.png" });
  asked.at(-1)!.fire("error");
  expect(holds(box)).toEqual(["tofu-icon"]);
  const before = asked.length;
  expect(holds(draw("app", { src: "/gone.png" }))).toEqual(["tofu-icon"]);
  expect(asked.length).toBe(before);
});
