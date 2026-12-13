/** The palettes an app may offer for its coloured chips (--t-pal-* in tokens.css, where their colours are), and a
 *  strip of a palette's colours to show it in a list or a menu. The app picks one, used in light and in dark:
 *
 *    setPalette("dracula")
 *
 *  which sets data-palette on <html>. */

export type Palette = { id: string; name: string };

export const PALETTES: readonly Palette[] = [
  { id: "tofu", name: "Tofu" },
  { id: "black-sun", name: "Black Sun" },
  { id: "black-sun-tui", name: "Black Sun TUI" },
  { id: "monokai", name: "Monokai" },
  { id: "dracula", name: "Dracula" },
  { id: "gruvbox-dark", name: "Gruvbox Dark" },
  { id: "solarized-dark", name: "Solarized Dark" },
  { id: "nord", name: "Nord" },
  { id: "tokyo-night", name: "Tokyo Night" },
  { id: "catppuccin-mocha", name: "Catppuccin Mocha" },
  { id: "one-dark", name: "One Dark" },
];

/** What is used when the app picks none. */
export const DEFAULT_PALETTE = "tofu";

export function paletteById(id: string): Palette | undefined {
  return PALETTES.find((p) => p.id === id);
}

/** Uses this palette on the page. A name that is not a palette puts back the default. */
export function setPalette(id: string) {
  const root = document.documentElement;
  const p = paletteById(id);
  if (p && p.id !== DEFAULT_PALETTE) root.dataset.palette = p.id;
  else delete root.dataset.palette;
}

/** The palette's colours as a strip (.t-swatches): its background, its words, its accent and its six colours. */
export function swatches(id: string): HTMLElement {
  const p = paletteById(id) ?? paletteById(DEFAULT_PALETTE)!;
  const strip = document.createElement("span");
  strip.className = "t-swatches";
  strip.dataset.palette = p.id;
  strip.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 9; i++) strip.appendChild(document.createElement("i"));
  return strip;
}
