import { afterEach, beforeEach, expect, test } from "bun:test";
import { Glob } from "bun";
import { fileURLToPath } from "node:url";
import { getTextSize, setTextSize, textScale, watchTextSize, type TextSize } from "../src/text-size.ts";

const root = fileURLToPath(new URL("..", import.meta.url)).replaceAll("\\", "/");
const tokens = (await Bun.file(`${root}src/tokens.css`).text()).replaceAll("\r\n", "\n");
/** What each size multiplies the text by, as tokens.css has it. */
const scales = Object.fromEntries([...tokens.matchAll(/:root\[data-text-size="(\w+)"\] \{\n\s*--t-text-scale: ([\d.]+);/g)].map((m) => [m[1]!, m[2]!]));

test("four sizes: three that are set, and the usual, which is none", () => {
  expect(scales).toEqual({ smaller: "0.82", small: "0.9", large: "1.12" });
  expect(tokens).toContain("\n  --t-text-scale: 1;");
});

test("every size of text follows the scale", async () => {
  const sizes = [...tokens.matchAll(/^\s*(--t-text-(?:xs|sm|md|base|lg|xl)): (.+);/gm)];
  expect(sizes.length).toBe(6);
  for (const [, name, value] of sizes) expect(`${name} ${value}`).toMatch(/calc\(\d+px \* var\(--t-text-scale\)\)$/);
  // A size written out in a part has to follow too. Those that stay are marks and emoji, drawn as text: the tick
  // of a step, and the pictures to pick from.
  const marks = ["src/progress.css: font-size: 10px", "src/pickers.css: font: 22px", "src/pickers.css: font: 26px"];
  const found: string[] = [];
  for await (const file of new Glob("src/*.css").scan(root)) {
    const css = (await Bun.file(root + file).text()).replace(/\/\*[\s\S]*?\*\//g, "");
    for (const m of css.matchAll(/font(?:-size)?:[^;]*?\d+(?:\.\d+)?px/g)) {
      if (!m[0].includes("calc(") && !m[0].includes("/ 20px")) found.push(`${file.replaceAll("\\", "/")}: ${m[0]}`);
    }
  }
  expect(found.sort()).toEqual(marks.sort());
});

// A page's root, as much of it as this needs.
const watchers = new Set<() => void>();
const names = ["document", "getComputedStyle", "MutationObserver"] as const;
const before = names.map((n) => Object.getOwnPropertyDescriptor(globalThis, n));
let dataset: { textSize?: string };
beforeEach(() => {
  dataset = {};
  const stand = {
    document: { documentElement: { get dataset() { return dataset; } } },
    getComputedStyle: () => ({ getPropertyValue: () => ` ${scales[dataset.textSize ?? ""] ?? "1"}` }),
    MutationObserver: class {
      constructor(private told: () => void) {}
      observe() { watchers.add(this.told); }
      disconnect() { watchers.delete(this.told); }
    },
  };
  for (const n of names) Object.defineProperty(globalThis, n, { value: stand[n], configurable: true, writable: true });
});
afterEach(() => {
  watchers.clear();
  names.forEach((n, i) => (before[i] ? Object.defineProperty(globalThis, n, before[i]!) : Reflect.deleteProperty(globalThis, n)));
});

test("a size is set on the page, and normal is no size at all", () => {
  expect([getTextSize(), textScale()]).toEqual(["normal", 1]);
  setTextSize("small");
  expect([dataset.textSize, getTextSize(), textScale()]).toEqual(["small", "small", 0.9]);
  setTextSize("normal");
  expect("textSize" in dataset).toBe(false);
  // What is not a size is the usual one.
  dataset.textSize = "huge";
  expect(getTextSize()).toBe("normal");
});

test("what draws its own text hears of a change, until it stops listening", () => {
  const heard: [TextSize, number][] = [];
  const stop = watchTextSize((size, scale) => heard.push([size, scale]));
  const tell = () => watchers.forEach((w) => w());
  setTextSize("smaller");
  tell();
  // Set again to what it is: nothing changed.
  setTextSize("smaller");
  tell();
  dataset.textSize = "large";
  tell();
  stop();
  setTextSize("normal");
  tell();
  expect(heard).toEqual([["smaller", 0.82], ["large", 1.12]]);
});
