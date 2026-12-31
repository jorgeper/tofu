/* `bun run smoke`: does the demo still start? Opens every demo page once in a hidden browser, and fails when
   one does not load, is empty, or has an error on it. */

import { openBrowser } from "./browser.ts";
import { pages, startDemo } from "./server.ts";

const server = startDemo(0, { hmr: false });
const errors: string[] = [];
try {
  const browser = await openBrowser();
  try {
    await Promise.all(pages.map(async (path) => {
      const page = await browser.newPage();
      page.on("pageerror", (e) => errors.push(`${path}: ${e.message}`));
      page.on("console", (m) => m.type() === "error" && errors.push(`${path}: ${m.text()}`));
      const answer = await page.goto(new URL(path, server.url).href, { waitUntil: "networkidle", timeout: 20_000 });
      if (!answer?.ok()) errors.push(`${path}: answered ${answer?.status()}`);
      if (!(await page.locator("body").innerText()).trim()) errors.push(`${path}: the page is empty`);
    }));
  } finally {
    await browser.close();
  }
} catch (error) {
  errors.push((error as Error).message);
} finally {
  server.stop(true);
}

console.log(errors.length ? `Smoke test FAILED:\n${errors.map((e) => `  ${e}`).join("\n")}` : `Smoke test passed: ${pages.length} pages start.`);
process.exit(errors.length ? 1 : 0);
