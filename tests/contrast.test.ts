/* Words on colours stay readable: every pair tofu draws is checked at 4.5:1 or better (WCAG AA for body text),
   in light and in dark. */

import { expect, test } from "bun:test";

const css = await Bun.file(new URL("../src/tokens.css", import.meta.url)).text();
const tokens = new Map<string, [string, string]>();
for (const m of css.matchAll(/--t-([\w-]+):\s*light-dark\((#[0-9a-f]{6}),\s*(#[0-9a-f]{6})\)/gi)) tokens.set(m[1]!, [m[2]!, m[3]!]);
for (const m of css.matchAll(/--t-([\w-]+):\s*(#[0-9a-f]{6});/gi)) tokens.set(m[1]!, [m[2]!, m[2]!]);

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

// [words, what they sit on]
const pairs: [string, string][] = [
  ["text", "bg"],
  ["text", "surface"],
  ["text", "elevated"],
  ["muted", "bg"],
  ["muted", "surface"],
  ["link", "bg"],
  ["link", "surface"],
  ["on-accent", "accent"],
  ["on-ok", "ok"],
  ["on-danger", "danger-fill"],
  ["danger", "bg"],
  ["danger", "surface"],
  ["ok", "bg"],
  ["warn", "bg"],
  ["text", "surface-2"],
  ["muted", "surface-2"],
  ["link", "surface-2"],
  ["link", "choice"],
  ["text", "raised"],
];

for (const [fg, bg] of pairs) {
  test(`${fg} on ${bg}`, () => {
    const f = tokens.get(fg);
    const b = tokens.get(bg);
    expect(f, `--t-${fg} is a hex colour in tokens.css`).toBeDefined();
    expect(b, `--t-${bg} is a hex colour in tokens.css`).toBeDefined();
    for (const [i, theme] of ["light", "dark"].entries()) {
      const ratio = contrast(f![i]!, b![i]!);
      expect(ratio, `${theme}: --t-${fg} on --t-${bg} is ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
    }
  });
}
