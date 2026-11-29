/* The components page: its colour swatches, and what its example buttons do. */

import { ask, toast } from "../src/index.ts";
import { showMarkup } from "./common.ts";

const colours = [
  "bg", "surface", "surface-2", "raised", "elevated", "text", "muted", "link",
  "accent", "accent-soft", "ok", "warn", "danger", "hair",
];
const swatches = document.querySelector("#swatches")!;
for (const name of colours) {
  const swatch = document.createElement("div");
  swatch.className = "swatch";
  const chip = document.createElement("i");
  chip.style.background = `var(--t-${name})`;
  const label = document.createElement("span");
  label.textContent = `--t-${name}`;
  swatch.append(chip, label);
  swatches.append(swatch);
}

// Markup is taken before any example is pressed, so it shows what was written.
showMarkup();

// A segmented control's buttons take turns being on.
for (const seg of document.querySelectorAll(".ex .t-seg")) {
  seg.addEventListener("click", (event) => {
    const pressed = (event.target as Element).closest("button");
    if (!pressed) return;
    for (const b of seg.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b === pressed));
  });
}

const busy = document.querySelector<HTMLButtonElement>("#busy")!;
busy.addEventListener("click", () => {
  busy.setAttribute("aria-busy", "true");
  setTimeout(() => {
    busy.removeAttribute("aria-busy");
    toast("Done", { tone: "ok" });
  }, 1500);
});

for (const button of document.querySelectorAll<HTMLElement>("[data-toast]")) {
  button.addEventListener("click", () => {
    toast(button.dataset.toast!, { tone: button.dataset.tone as "ok" | "bad" | undefined });
  });
}

document.querySelector("#undo-toast")!.addEventListener("click", () => {
  toast("Moved to the pantry", { action: { label: "Undo", run: () => toast("Put back") } });
});

document.querySelector("#ask")!.addEventListener("click", async () => {
  const yes = await ask({ title: "Share this?", body: "Anyone on your tailnet with the link can open it.", ok: "Share" });
  toast(yes ? "Shared" : "Not shared");
});

document.querySelector("#ask-danger")!.addEventListener("click", async () => {
  const yes = await ask({ title: "Delete everything?", body: "This cannot be undone.", ok: "Delete", danger: true });
  toast(yes ? "Deleted (not really)" : "Kept", { tone: yes ? "bad" : undefined });
});
