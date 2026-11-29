/** Light, dark, or whatever the system says. The choice is kept in this browser, for this app. */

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
}
