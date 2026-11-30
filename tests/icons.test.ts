// Icons are drawn from elements, not markup: every icon's parts, put back together, are the whole of its
// markup, so no shape is lost on the way.
import { expect, test } from "bun:test";
import { iconParts } from "../src/icon-parts.ts";
import { icons } from "../src/icons.ts";

test("every icon's parts are all of its markup", () => {
  for (const [name, markup] of Object.entries(icons)) {
    const parts = iconParts(name);
    expect([name, parts.length > 0]).toEqual([name, true]);
    const again = parts.map(([tag, attrs]) => `<${tag}${attrs.map(([k, v]) => ` ${k}="${v}"`).join("")}/>`).join("");
    expect([name, again]).toEqual([name, markup]);
  }
});

test("an unknown icon has no parts", () => {
  expect(iconParts("no-such-icon")).toEqual([]);
});
