import { expect, test } from "bun:test";
import { DEFAULT_PALETTE, PALETTES } from "../src/palettes.ts";

// The palettes (--t-pal-*): every one listed has its colours in tokens.css, and no more are there.

const css = (await Bun.file(new URL("../src/tokens.css", import.meta.url)).text()).replaceAll("\r\n", "\n");
const KEYS = ["bg", "fg", "accent", "red", "green", "yellow", "blue", "magenta", "cyan"];

test("every palette listed has its nine colours in tokens.css", () => {
  for (const p of PALETTES) {
    const block = css.match(new RegExp(`\\[data-palette="${p.id}"\\] \\{([^}]*)\\}`));
    expect(block, `${p.id} has a block`).not.toBeNull();
    for (const k of KEYS) expect(block![1], `${p.id}: ${k}`).toMatch(new RegExp(`--pal-${k}: (#[0-9a-f]{6}|var\\(--t-[a-z-]+\\));`));
  }
  const named = [...css.matchAll(/\[data-palette="([\w-]+)"\]/g)].map((m) => m[1]);
  expect(named.sort()).toEqual(PALETTES.map((p) => p.id).sort());
});

test("the default is what a page without a choice gets", () => {
  expect(PALETTES.some((p) => p.id === DEFAULT_PALETTE)).toBe(true);
  expect(css).toContain(`:root:not([data-palette]),\n[data-palette="${DEFAULT_PALETTE}"]`);
});

test("on a light page the colours are the palette's own light ones, or else a shade darker; in dark as they are", () => {
  for (const k of KEYS.slice(2)) expect(css).toContain(`--t-pal-${k}: light-dark(var(--pal-light-${k}, color-mix(in srgb, var(--pal-${k}) 58%, #000)), var(--pal-${k}));`);
});

test("Tofu is tofu's own colours, in light and in dark, and the default", () => {
  expect(DEFAULT_PALETTE).toBe("tofu");
  expect(PALETTES[0]).toEqual({ id: "tofu", name: "Tofu" });
  const block = css.match(/\[data-palette="tofu"\] \{([^}]*)\}/)![1]!;
  const own = { accent: "purple", red: "danger", green: "ok", yellow: "warn", blue: "busy", magenta: "pink", cyan: "orange" };
  for (const [k, t] of Object.entries(own)) {
    expect(block).toContain(`--pal-${k}: var(--t-${t});`);
    expect(block).toContain(`--pal-light-${k}: var(--t-${t});`);
  }
});
