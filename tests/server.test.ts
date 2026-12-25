import { expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { bundleCss, iconSvg, themeEarly } from "../src/server.ts";
import { fileURLToPath } from "node:url";

/** A file beside this one, as a path with forward slashes: a URL's own path starts "/C:/" on Windows. */
const here = (to: string) => fileURLToPath(new URL(to, import.meta.url)).replaceAll("\\", "/");

test("bundleCss keeps the fonts as files and points the sheet at them", async () => {
  const dir = mkdtempSync(join(tmpdir(), "tofu-test-"));
  try {
    const entry = join(dir, "app.css");
    const tofu = here("../src/tofu.css");
    writeFileSync(entry, `@import "${tofu}";\n.mine { color: var(--t-text); }\n`);
    const { css, fonts } = await bundleCss(entry, { fontsAt: "/static/fonts" });
    expect(css).toContain("--t-bg:");
    expect(css).toContain(".mine");
    // No font is written into the sheet, and every address in it is one of the files handed back.
    expect(css).not.toContain("data:font");
    // Room for tofu's own styles to grow, and far under what one font inside would add up to.
    expect(css.length).toBeLessThan(120_000);
    const asked = [...css.matchAll(/url\(([^)]*\.woff2)\)/g)].map((m) => m[1]!);
    expect(asked.length).toBeGreaterThan(5);
    const served = new Set(fonts.map((f) => f.path));
    expect(asked.filter((a) => !served.has(a))).toEqual([]);
    for (const font of fonts) {
      expect(font.path).toMatch(/^\/static\/fonts\/[a-z0-9-]+-[a-z0-9]+\.woff2$/);
      expect(new TextDecoder().decode(font.bytes.slice(0, 4))).toBe("wOF2");
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("themeEarly can be written into a page, and its hash is that of what is written", async () => {
  const early = await themeEarly();
  expect(early.code).toContain("tofu-theme");
  // Nothing in it could end, or begin, a script block.
  expect(early.code).not.toMatch(/<\/?script|\/\*/i);
  expect(early.csp).toBe(`'sha256-${new Bun.CryptoHasher("sha256").update(early.code).digest("base64")}'`);
});

test("theme-early.js itself names no markup, so it can be pasted into a page whole", async () => {
  const source = await Bun.file(new URL("../src/theme-early.js", import.meta.url)).text();
  expect(source).not.toMatch(/<\/?[a-z]/i);
});

test("iconSvg is the icon as text", () => {
  const svg = iconSvg("expand", 18);
  expect(svg).toStartWith("<svg ");
  expect(svg).toContain('width="18" height="18"');
  expect(svg).toContain('stroke="currentColor"');
  expect(svg).toEndWith("</svg>");
  expect(iconSvg("swap")).not.toContain(" width=");
});
