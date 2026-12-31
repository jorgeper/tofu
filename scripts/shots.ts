/* `bun run shots`: takes every demo page in light and dark, on a desktop and on a phone, and compares each
   with the last time. Run it before a change and after: what changed is listed, and a picture of each
   difference is written, with the changed pixels in red.

   bun run shots             compare with the last saved pictures (the first run saves them)
   bun run shots --update    save these as the pictures to compare with from now on

   Pictures are kept in .shots/ on this machine only: fonts differ between machines, so they are not shared.
   scripts/browser.ts finds the browser; CHROME=/path/to/chrome names another. */

import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { mkdir, rm } from "node:fs/promises";
import pixelmatch from "pixelmatch";
import type { Browser } from "playwright-core";
import { PNG } from "pngjs";
import { openBrowser } from "./browser.ts";
import { pages, startDemo } from "./server.ts";
import { fileURLToPath } from "node:url";

/** A file beside this one, as a path with forward slashes: a URL's own path starts "/C:/" on Windows. */
const here = (to: string) => fileURLToPath(new URL(to, import.meta.url)).replaceAll("\\", "/");

const update = process.argv.includes("--update");
const root = here("../.shots/");
const dirs = { baseline: `${root}baseline/`, current: `${root}current/`, diff: `${root}diff/` };
await rm(dirs.current, { recursive: true, force: true });
await rm(dirs.diff, { recursive: true, force: true });
for (const dir of Object.values(dirs)) await mkdir(dir, { recursive: true });

const views = [
  { name: "desktop", width: 1100, height: 900 },
  { name: "phone", width: 390, height: 844 },
];
const schemes = ["light", "dark"] as const;

const server = startDemo(0, { hmr: false });
let browser: Browser;
try {
  browser = await openBrowser();
} catch (error) {
  console.error(`No Chromium to take pictures with. Run:\n\n  bunx playwright-core install chromium\n\nor set CHROME to a Chrome or Chromium.\n\n${(error as Error).message.split("\n")[0]}`);
  server.stop(true);
  process.exit(1);
}

const result = { same: [] as string[], changed: [] as string[], added: [] as string[], errors: [] as string[] };

const shots = pages.flatMap((path) => views.flatMap((view) => schemes.map((scheme) => ({ path, view, scheme }))));

// Four at a time: they do not depend on each other.
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let shot = shots.shift(); shot; shot = shots.shift()) await take(shot);
}));

async function take({ path, view, scheme }: (typeof shots)[number]) {
  const name = `${path === "/" ? "components" : path.slice(1)}-${view.name}-${scheme}`;
  const context = await browser.newContext({
    viewport: { width: view.width, height: view.height },
    colorScheme: scheme,
    reducedMotion: "reduce",
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => result.errors.push(`${name}: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && result.errors.push(`${name}: ${m.text()}`));
  await page.goto(new URL(path, server.url).href, { waitUntil: "networkidle" });
  // Long enough for the sample apps' pretend loading to finish.
  await page.waitForTimeout(900);
  const file = `${name}.png`;
  await page.screenshot({ path: dirs.current + file, fullPage: true });
  await context.close();
  compare(file, name);
}

function compare(file: string, name: string) {
  if (update || !Bun.file(dirs.baseline + file).size) {
    copyFileSync(dirs.current + file, dirs.baseline + file);
    result.added.push(name);
    return;
  }
  const a = PNG.sync.read(readFileSync(dirs.baseline + file));
  const b = PNG.sync.read(readFileSync(dirs.current + file));
  if (a.width !== b.width || a.height !== b.height) {
    result.changed.push(`${name} (was ${a.width}×${a.height}, now ${b.width}×${b.height})`);
    return;
  }
  const diff = new PNG({ width: a.width, height: a.height });
  const pixels = pixelmatch(a.data, b.data, diff.data, a.width, a.height, { threshold: 0.1 });
  if (pixels === 0) {
    result.same.push(name);
    return;
  }
  writeFileSync(dirs.diff + file, PNG.sync.write(diff));
  result.changed.push(`${name} (${pixels} pixels)`);
}

await browser.close();
server.stop(true);

if (update) console.log(`Saved ${result.added.length} pictures to compare with, in .shots/baseline/.`);
else {
  if (result.added.length) console.log(`New, saved for next time: ${result.added.join(", ")}`);
  console.log(`Same as before: ${result.same.length}`);
  if (result.changed.length) {
    console.log(`\nChanged:\n${result.changed.map((c) => `  ${c}`).join("\n")}`);
    console.log(`\nNow: .shots/current/   Before: .shots/baseline/   Differences in red: .shots/diff/`);
    console.log(`If the changes are what you meant: bun run shots --update`);
  }
}
if (result.errors.length) console.log(`\nErrors on the pages:\n${result.errors.map((e) => `  ${e}`).join("\n")}`);
process.exit(result.changed.length || result.errors.length ? 1 : 0);
