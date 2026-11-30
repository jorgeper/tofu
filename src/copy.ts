/** Copy and reveal buttons that need no script of the app's own.
 *
 *  data-copy="text"   copies that text.
 *  data-copy          (empty) copies the .t-copy-value in the same .t-copy, or the code in the same .t-code.
 *  data-reveal        shows or hides the password in the same .t-copy or .t-field.
 *
 *  A copy says "Copied" in a toast, and a copy icon on the button turns into a tick for a moment. */

import { toast } from "./toast.ts";

export function copyButtons() {
  document.addEventListener("click", (event) => {
    const target = event.target as Element | null;
    const copier = target?.closest?.("[data-copy]");
    if (copier instanceof HTMLElement) {
      void copyFrom(copier);
      return;
    }
    const revealer = target?.closest?.("[data-reveal]");
    if (revealer instanceof HTMLElement) reveal(revealer);
  });
  // A value to copy is chosen whole when it is pressed, ready for ⌘C.
  document.addEventListener("focusin", (event) => {
    const field = event.target;
    if (field instanceof HTMLInputElement && field.classList.contains("t-copy-value")) field.select();
  });
}

async function copyFrom(button: HTMLElement) {
  let text = button.dataset.copy ?? "";
  if (!text) {
    const value = button.closest(".t-copy")?.querySelector(".t-copy-value");
    const code = button.closest(".t-code")?.querySelector("code, pre");
    if (value instanceof HTMLInputElement || value instanceof HTMLTextAreaElement) text = value.value;
    else text = (value ?? code)?.textContent ?? "";
  }
  if (await copy(text)) {
    toast("Copied");
    const glyph = button.querySelector("tofu-icon[name=copy]");
    if (glyph) {
      glyph.setAttribute("name", "check");
      setTimeout(() => glyph.setAttribute("name", "copy"), 1200);
    }
  } else toast("This browser would not let the page copy", { tone: "bad" });
}

/** Puts text on the clipboard. Pages served over plain http have no clipboard API, so this falls back to the
 *  old way there. Resolves false if neither works. */
export async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.cssText = "position:fixed;opacity:0;pointer-events:none";
    document.body.append(area);
    area.select();
    const done = document.execCommand("copy");
    area.remove();
    return done;
  }
}

function reveal(button: HTMLElement) {
  const box = button.closest(".t-copy, .t-field");
  const input = box?.querySelector<HTMLInputElement>("input[type=password], input[data-revealed]");
  if (!input) return;
  const show = input.type === "password";
  input.type = show ? "text" : "password";
  input.toggleAttribute("data-revealed", show);
  button.setAttribute("aria-pressed", String(show));
  button.setAttribute("aria-label", show ? "Hide" : "Show");
  button.querySelector("tofu-icon")?.setAttribute("name", show ? "eye-off" : "eye");
}
