/* What every demo page shares: tofu itself, the theme button in the bar, and the markup shown under each
   example in the gallery. */

import { getTheme, setTheme, toast, type Theme } from "../src/index.ts";

const order: Theme[] = ["system", "light", "dark"];
const names: Record<Theme, string> = { system: "Theme: system", light: "Theme: light", dark: "Theme: dark" };
const icons: Record<Theme, string> = {
  system: `<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/>`,
  light: `<circle cx="12" cy="12" r="4" fill="currentColor"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
  dark: `<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="currentColor"/>`,
};

export function themeButton() {
  const button = document.querySelector<HTMLButtonElement>("#theme");
  if (!button) return;
  const show = () => {
    const theme = getTheme();
    button.title = names[theme];
    button.setAttribute("aria-label", names[theme]);
    button.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">${icons[theme]}</svg>`;
  };
  button.addEventListener("click", () => {
    const next = order[(order.indexOf(getTheme()) + 1) % order.length]!;
    setTheme(next);
    show();
    toast(names[next]);
  });
  addEventListener("tofu-theme", show);
  show();
}

/** Under each .ex in the gallery, the markup of its .ex-live, as it was written. */
export function showMarkup() {
  for (const ex of document.querySelectorAll(".ex")) {
    const live = ex.querySelector(".ex-live");
    if (!live) continue;
    const details = document.createElement("details");
    details.className = "ex-code";
    const summary = document.createElement("summary");
    summary.textContent = "Markup";
    const pre = document.createElement("pre");
    const code = document.createElement("code");
    code.textContent = dedent(live.innerHTML);
    pre.append(code);
    details.append(summary, pre);
    ex.append(details);
  }
}

function dedent(html: string): string {
  const lines = html.replace(/^\s*\n/, "").replace(/\s+$/, "").split("\n");
  const indent = Math.min(...lines.filter((l) => l.trim()).map((l) => l.match(/^ */)![0].length));
  return lines.map((l) => l.slice(indent)).join("\n");
}

themeButton();
