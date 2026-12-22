/** Light, dark, or whatever the system says. The choice is kept in this browser, for this app.
 *
 *  Tofu also keeps the browser's own colour (the phone's status bar, the tab strip) the same as the page's, so
 *  an app should not add <meta name="theme-color"> of its own. To keep a dark page from flashing light while
 *  it loads, put theme-early.js in the page's <head>, before any stylesheet. */

export type Theme = "system" | "light" | "dark";

const KEY = "tofu-theme";

export function getTheme(): Theme {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // Storage can be blocked; the system's scheme it is.
  }
  return "system";
}

export function setTheme(theme: Theme) {
  try {
    if (theme === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, theme);
  } catch {
    // Not kept, but still shown.
  }
  applyTheme(theme);
  // Anything showing the choice, such as a theme button, hears of it.
  dispatchEvent(new CustomEvent<Theme>("tofu-theme", { detail: theme }));
}

export function applyTheme(theme: Theme = getTheme()) {
  const root = document.documentElement;
  if (theme === "system") delete root.dataset.theme;
  else root.dataset.theme = theme;
  matchBrowser();
}

const NAMES: [Theme, string][] = [["system", "System"], ["light", "Light"], ["dark", "Dark"]];

/** The theme choice, ready to put in a settings row: System, Light, Dark, with the one in use on. Choosing
 *  one sets the theme, and it follows the theme wherever else it is changed.
 *
 *    row.append(themePicker());
 */
export function themePicker(): HTMLElement {
  const seg = document.createElement("div");
  seg.className = "t-seg small";
  seg.setAttribute("role", "group");
  seg.setAttribute("aria-label", "Theme");
  const show = () => {
    const now = getTheme();
    for (const b of seg.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.value === now));
  };
  for (const [theme, name] of NAMES) {
    const b = document.createElement("button");
    b.type = "button";
    b.value = theme;
    b.textContent = name;
    b.addEventListener("click", () => setTheme(theme));
    seg.append(b);
  }
  // Heard for as long as the picker is on the page: one that was taken away stops listening.
  const heard = () => (seg.isConnected ? show() : removeEventListener("tofu-theme", heard));
  addEventListener("tofu-theme", heard);
  show();
  return seg;
}

/** Applies the saved theme now, and follows the system's scheme when it changes. */
export function watchTheme() {
  applyTheme();
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", matchBrowser);
}

/** The browser's colour is the page's background, as it is drawn now. */
function matchBrowser() {
  if (!document.body) return;
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"][data-tofu]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "theme-color";
    meta.setAttribute("data-tofu", "");
    document.head.prepend(meta);
  }
  meta.content = getComputedStyle(document.body).backgroundColor;
}
