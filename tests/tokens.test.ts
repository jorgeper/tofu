import { expect, test } from "bun:test";
import { Glob } from "bun";
import { initials } from "../src/initials.ts";
import { fileURLToPath } from "node:url";

/** A file beside this one, as a path with forward slashes: a URL's own path starts "/C:/" on Windows. */
const here = (to: string) => fileURLToPath(new URL(to, import.meta.url)).replaceAll("\\", "/");

const root = here("..");
const tokens = await Bun.file(`${root}src/tokens.css`).text();
const defined = new Set([...tokens.matchAll(/(--t-[\w-]+)\s*:/g)].map((m) => m[1]));

async function read(pattern: string) {
  const files: [string, string][] = [];
  for await (const file of new Glob(pattern).scan(root)) files.push([file, await Bun.file(root + file).text()]);
  return files;
}

test("every --t- token in use is defined in tokens.css", async () => {
  const missing: string[] = [];
  for (const [file, text] of await read("{src,demo}/**/*.{css,ts,html}")) {
    for (const m of text.matchAll(/var\((--t-[\w-]+)/g)) if (!defined.has(m[1])) missing.push(`${file}: ${m[1]}`);
  }
  expect(missing).toEqual([]);
});

test("the gallery's swatches name real tokens", async () => {
  const gallery = await Bun.file(`${root}demo/gallery.ts`).text();
  const list = gallery.match(/const colours = \[([^\]]+)\]/)![1]!;
  const names = [...list.matchAll(/"([\w-]+)"/g)].map((m) => `--t-${m[1]}`);
  expect(names.filter((n) => !defined.has(n))).toEqual([]);
});

test("every measure is in the demo and in the skill", async () => {
  // The tokens of the block in tokens.css that starts with "Measures:", up to the next empty line.
  const block = tokens.replaceAll("\r\n", "\n").match(/\/\* Measures:[\s\S]*?\n\n/)![0];
  const measures = [...block.matchAll(/^\s*(--t-[\w-]+)\s*:/gm)].map((m) => m[1]!);
  expect(measures.length).toBeGreaterThan(0);
  const demo = await Bun.file(`${root}demo/index.html`).text();
  const skill = await Bun.file(`${root}skills/building-with-tofu/SKILL.md`).text();
  expect(measures.filter((m) => !demo.includes(`var(${m})`))).toEqual([]);
  expect(measures.filter((m) => !skill.includes(m))).toEqual([]);
});

test("the bar's icon takes its size from --t-logo, which the demo and the skill name", async () => {
  expect(defined.has("--t-logo")).toBe(true);
  const css = (await Bun.file(`${root}src/components.css`).text()).replaceAll("\r\n", "\n");
  // The rule that sizes .t-logo, and the letter that stands in for a picture with it.
  const rule = css.match(/^\.t-logo,\n\.t-app-icon\.t-logo \{[^}]*\}/m)![0];
  expect(rule).toContain("width: var(--t-logo);");
  expect(rule).toContain("height: var(--t-logo);");
  const demo = await Bun.file(`${root}demo/index.html`).text();
  const skill = await Bun.file(`${root}skills/building-with-tofu/SKILL.md`).text();
  expect(demo).toContain("--t-logo");
  expect(skill).toContain("--t-logo");
});

test("only tokens.css names colours", async () => {
  // White on a coloured button, the switch's knob and black in a mask (which only says where to draw) are the
  // same in both themes, so they may stay; anything else belongs in a token.
  const allowed = /#ffffff|#000\b|rgba\(0, 0, 0, 0\.3\)|%23[0-9a-f]{6}/gi;
  const found: string[] = [];
  for (const [file, text] of await read("src/**/*.css")) {
    if (file.endsWith("tokens.css")) continue;
    const bare = text.replace(allowed, "");
    for (const m of bare.matchAll(/#[0-9a-f]{3,8}\b|rgba?\(/gi)) found.push(`${file}: ${m[0]}`);
  }
  expect(found).toEqual([]);
});

test("initials", () => {
  expect(initials("Ada Lovelace")).toBe("AL");
  expect(initials("grace")).toBe("G");
  expect(initials("jane.doe@example.com")).toBe("JD");
  expect(initials("  ")).toBe("?");
});
