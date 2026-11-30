/** What a server that writes its own pages needs from tofu. Nothing here touches a document, so it can be
 *  imported where there is none:
 *
 *    import { bundleCss, iconSvg, themeEarly } from "tofu/server";
 *
 *  bundleCss() and themeEarly() read tofu's files and need Bun; iconSvg() runs anywhere. */

export { iconSvg } from "./icon-svg.ts";
export { icons, type IconName } from "./icons.ts";

const here = new URL("./", import.meta.url);

export type BundledCss = {
  /** One stylesheet, small enough to write into the page, with every tofu font's address pointing at `fontsAt`. */
  css: string;
  /** The fonts that sheet asks for. Serve each at its `path`; the name says what is in it, so it can be kept for good. */
  fonts: { path: string; bytes: Uint8Array<ArrayBuffer>; type: "font/woff2" }[];
};

/**
 * Bundles a stylesheet that imports tofu (`@import "tofu/tofu.css";`) and whatever else, for a server that
 * writes its styles into the page or serves them from memory. Left to itself Bun writes every font into the
 * sheet, a third of a megabyte; here the fonts stay files, and the sheet points at them under `fontsAt`.
 *
 *    const { css, fonts } = await bundleCss("src/web/app.css");
 *    for (const font of fonts) routes[font.path] = new Response(font.bytes, { headers: { "content-type": font.type } });
 */
export async function bundleCss(entry: string, options: { fontsAt?: string; minify?: boolean } = {}): Promise<BundledCss> {
  const at = (options.fontsAt ?? "/fonts/").replace(/\/*$/, "/");
  const built = await Bun.build({ entrypoints: [entry], minify: options.minify ?? true, external: ["*.woff2"] });
  const sheet = built.outputs.find((out) => out.path.endsWith(".css"));
  if (!built.success || !sheet) throw new AggregateError(built.logs, `tofu: ${entry} did not build`);
  const css = await sheet.text();
  const font = /url\(\s*["']?(?:\.\/)?fonts\/([a-z0-9-]+)\.woff2["']?\s*\)/g;
  const paths = new Map<string, string>();
  const fonts: BundledCss["fonts"] = [];
  for (const [, name] of css.matchAll(font)) {
    if (paths.has(name!)) continue;
    const file = Bun.file(new URL(`fonts/${name}.woff2`, here));
    // Not one of tofu's: the app's own font, left as the app wrote it.
    if (!(await file.exists())) continue;
    const bytes = await file.bytes();
    const path = `${at}${name}-${Bun.hash(bytes).toString(36)}.woff2`;
    paths.set(name!, path);
    fonts.push({ path, bytes, type: "font/woff2" });
  }
  return { css: css.replace(font, (whole, name: string) => (paths.has(name) ? `url(${paths.get(name)})` : whole)), fonts };
}

export type ThemeEarly = {
  /** The script itself, without its comment: write it into the head as `<script>${code}</script>`. */
  code: string;
  /** What a Content-Security-Policy's script-src needs to let exactly that script run: `'sha256-…'`. */
  csp: string;
};

/**
 * The few lines that set the saved theme before the page is first drawn, ready to be written into a page, and
 * what to add to the page's Content-Security-Policy so that they may run when inline scripts are otherwise
 * refused:
 *
 *    const early = await themeEarly();
 *    headers.set("content-security-policy", `default-src 'self'; script-src 'self' ${early.csp}`);
 */
export async function themeEarly(): Promise<ThemeEarly> {
  const source = await Bun.file(new URL("theme-early.js", here)).text();
  const code = source.replace(/^\s*\/\*[\s\S]*?\*\//, "").trim();
  return { code, csp: `'sha256-${new Bun.CryptoHasher("sha256").update(code).digest("base64")}'` };
}
