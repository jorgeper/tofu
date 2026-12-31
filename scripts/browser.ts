/* The hidden browser that `bun run smoke` and `bun run shots` look at the demo with. In this order: the one
   CHROME names, Playwright's own Chromium, the newest headless Chromium that another project's Playwright left
   on this machine, and the installed Chrome. That one comes last: it can take half a minute to close. */

import { existsSync } from "node:fs";
import { chromium, type Browser } from "playwright-core";

export async function openBrowser(): Promise<Browser> {
  const own = chromium.executablePath();
  const executablePath = process.env.CHROME || (existsSync(own) ? own : newestHeadless(own));
  return chromium.launch(executablePath ? { executablePath } : { channel: "chrome" });
}

/** The newest headless Chromium in the folder where Playwright keeps its browsers. */
function newestHeadless(own: string): string | undefined {
  const folder = own.replaceAll("\\", "/").split(/\/chromium-\d+\//)[0]!;
  if (!existsSync(folder)) return undefined;
  const glob = new Bun.Glob("chromium_headless_shell-*/*/{chrome-headless-shell,headless_shell}{,.exe}");
  const version = (path: string) => Number(/shell-(\d+)/.exec(path)?.[1]);
  const newest = [...glob.scanSync(folder)].sort((a, b) => version(b) - version(a))[0];
  return newest && `${folder}/${newest}`;
}
