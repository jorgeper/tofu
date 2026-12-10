/* `bun run build:demo`: the demo as plain files in dist/demo/, to put on any static host (GitHub Pages, say),
   in any folder: its links are all relative. Each page is notes.html and so on; hosts that serve notes.html
   for /notes (GitHub Pages does) keep the same addresses as `bun run demo`. */

import { cp, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";

/** A file beside this one, as a path with forward slashes: a URL's own path starts "/C:/" on Windows. */
const here = (to: string) => fileURLToPath(new URL(to, import.meta.url)).replaceAll("\\", "/");

const root = here("../");
const out = `${root}dist/demo`;
await rm(out, { recursive: true, force: true });

const pages = ["index", "notes", "files", "settings", "inbox", "desk", "errors"].map((p) => `${root}demo/${p}.html`);
// Fonts stay files beside the pages: inlined into the stylesheet, every alphabet would load on every page.
const result = await Bun.build({ entrypoints: pages, outdir: out, minify: true, external: ["*.woff2"] });
if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}

await cp(`${root}src/fonts`, `${out}/fonts`, { recursive: true });

// The shell's logo and the app switcher name the icon by its address, so it goes beside the pages.
await Bun.write(`${out}/icon.svg`, Bun.file(`${root}src/icon.svg`));

let bytes = 0;
for (const o of result.outputs) bytes += o.size;
console.log(`dist/demo: ${result.outputs.length + 1} files, ${Math.round(bytes / 1024)} KB`);
