/** The palettes an app may offer for its coloured chips (--t-pal-* in tokens.css, where their colours are), and a
 *  strip of a palette's colours to show it in a list or a menu. The app picks one for dark and one for light:
 *
 *    setPalettes({ dark: "dracula", light: "gruvbox-light" })
 *
 *  which sets data-palette-dark and data-palette-light on <html>. */

export type PaletteMode = "dark" | "light";
export type Palette = { id: string; name: string; mode: PaletteMode };

export const PALETTES: readonly Palette[] = [
  { id: "black-sun", name: "Black Sun", mode: "dark" },
  { id: "black-sun-tui", name: "Black Sun TUI", mode: "dark" },
  { id: "monokai", name: "Monokai", mode: "dark" },
  { id: "dracula", name: "Dracula", mode: "dark" },
  { id: "gruvbox-dark", name: "Gruvbox Dark", mode: "dark" },
  { id: "gruvbox-light", name: "Gruvbox Light", mode: "light" },
  { id: "solarized-dark", name: "Solarized Dark", mode: "dark" },
  { id: "solarized-light", name: "Solarized Light", mode: "light" },
  { id: "nord", name: "Nord", mode: "dark" },
  { id: "tokyo-night", name: "Tokyo Night", mode: "dark" },
  { id: "catppuccin-mocha", name: "Catppuccin Mocha", mode: "dark" },
  { id: "one-dark", name: "One Dark", mode: "dark" },
];

/** What is used when the app picks none. */
export const DEFAULT_PALETTES: Readonly<Record<PaletteMode, string>> = { dark: "black-sun", light: "solarized-light" };

export function paletteById(id: string): Palette | undefined {
  return PALETTES.find((p) => p.id === id);
}

/** Uses these palettes on the page. A name that is not a palette for that mode puts back the default. */
export function setPalettes(choice: Partial<Record<PaletteMode, string>>) {
  const root = document.documentElement;
  for (const mode of ["dark", "light"] as const) {
    if (!(mode in choice)) continue;
    const p = paletteById(choice[mode] ?? "");
    const attr = mode === "dark" ? "paletteDark" : "paletteLight";
    if (p && p.mode === mode && p.id !== DEFAULT_PALETTES[mode]) root.dataset[attr] = p.id;
    else delete root.dataset[attr];
  }
}

/** The palette's colours as a strip (.t-swatches): its background, its words, its accent and its six colours. */
export function swatches(id: string): HTMLElement {
  const p = paletteById(id) ?? paletteById(DEFAULT_PALETTES.dark)!;
  const strip = document.createElement("span");
  strip.className = "t-swatches";
  strip.setAttribute(`data-palette-${p.mode}`, p.id);
  strip.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 9; i++) strip.appendChild(document.createElement("i"));
  return strip;
}
