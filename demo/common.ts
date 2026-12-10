/* What every demo page shares: tofu itself, the theme button in the bar, the motion choice, and the markup
   shown under each example in the gallery. */

import { getMotion, getTheme, setMotion, setTheme, toast, type Motion, type Theme } from "../src/index.ts";

const order: Theme[] = ["system", "light", "dark"];
const names: Record<Theme, string> = { system: "Theme: system", light: "Theme: light", dark: "Theme: dark" };
const icons: Record<Theme, string> = { system: "monitor", light: "sun", dark: "moon" };

export function themeButton() {
  const button = document.querySelector<HTMLButtonElement>("#theme");
  if (!button) return;
  const show = () => {
    const theme = getTheme();
    button.title = names[theme];
    button.setAttribute("aria-label", names[theme]);
    button.innerHTML = `<tofu-icon name="${icons[theme]}"></tofu-icon>`;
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

/** A segmented control of motion choices (buttons with data-motion-choice) that sets it, and shows the one
 *  chosen. */
export function motionChoice(seg: Element) {
  const show = () => {
    const motion = getMotion();
    for (const b of seg.querySelectorAll<HTMLButtonElement>("button")) {
      b.setAttribute("aria-pressed", String(b.dataset.motionChoice === motion));
    }
  };
  seg.addEventListener("click", (event) => {
    const pressed = (event.target as Element).closest<HTMLButtonElement>("button");
    if (pressed) setMotion(pressed.dataset.motionChoice as Motion);
  });
  addEventListener("tofu-motion", show);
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
    code.textContent = dedent(asWritten(live));
    pre.append(code);
    details.append(summary, pre);
    ex.append(details);
  }
}

/** An example's markup without what tofu's own elements drew into themselves, since an app writes them empty. */
function asWritten(live: Element): string {
  const copy = live.cloneNode(true) as Element;
  for (const own of copy.querySelectorAll("tofu-icon, tofu-dictate, tofu-tree")) {
    own.replaceChildren();
    own.classList.remove("t-dictate", "t-tree");
    if (!own.classList.length) own.removeAttribute("class");
    if (own.localName === "tofu-tree") for (const drawn of ["role", "aria-label", "aria-multiselectable", "data-column"]) own.removeAttribute(drawn);
  }
  return copy.innerHTML;
}

function dedent(html: string): string {
  const lines = html.replace(/^\s*\n/, "").replace(/\s+$/, "").split("\n");
  const indent = Math.min(...lines.filter((l) => l.trim()).map((l) => l.match(/^ */)![0].length));
  return lines.map((l) => l.slice(indent)).join("\n");
}

themeButton();
