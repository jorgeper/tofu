import { expect, test } from "bun:test";
import { DEFAULT_PALETTES, PALETTES } from "../src/palettes.ts";

// The palettes (--t-pal-*): every one listed has its colours in tokens.css, for its own mode, and no more are there.

const css = (await Bun.file(new URL("../src/tokens.css", import.meta.url)).text()).replaceAll("\r\n", "\n");
const KEYS = ["bg", "fg", "accent", "red", "green", "yellow", "blue", "magenta", "cyan"];

test("every palette listed has its nine colours in tokens.css, for its mode", () => {
  for (const p of PALETTES) {
    const block = css.match(new RegExp(`\\[data-palette-${p.mode}="${p.id}"\\] \\{([^}]*)\\}`));
    expect(block, `${p.id} has a block`).not.toBeNull();
    for (const k of KEYS) expect(block![1], `${p.id}: ${k}`).toMatch(new RegExp(`--pal-${p.mode}-${k}: #[0-9a-f]{6};`));
  }
  const named = [...css.matchAll(/\[data-palette-(dark|light)="([\w-]+)"\]/g)].map((m) => `${m[1]}:${m[2]}`);
  expect(named.sort()).toEqual(PALETTES.map((p) => `${p.mode}:${p.id}`).sort());
});

test("the defaults are a dark and a light palette, and are what a page without a choice gets", () => {
  for (const mode of ["dark", "light"] as const) {
    expect(PALETTES.find((p) => p.id === DEFAULT_PALETTES[mode])?.mode).toBe(mode);
    expect(css).toContain(`:root:not([data-palette-${mode}]),\n[data-palette-${mode}="${DEFAULT_PALETTES[mode]}"]`);
  }
});
