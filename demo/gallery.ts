/* The components page: its colour swatches, and what its example buttons do. */

import { ask, askText, copy, drawPager, icons, toast } from "../src/index.ts";
import { showMarkup } from "./common.ts";

const colours = [
  "bg", "surface", "surface-2", "raised", "elevated", "text", "muted", "link",
  "accent", "accent-soft", "ok", "warn", "danger", "hair", "scrim", "scrim-deep",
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

// Every icon, with its name; a press copies its markup.
const grid = document.querySelector("#icon-grid")!;
for (const name of Object.keys(icons)) {
  const cell = document.createElement("button");
  cell.type = "button";
  cell.className = "icon-cell";
  cell.title = `<tofu-icon name="${name}">`;
  cell.innerHTML = `<tofu-icon name="${name}" size="22"></tofu-icon><span></span>`;
  cell.querySelector("span")!.textContent = name;
  cell.addEventListener("click", async () => {
    if (await copy(`<tofu-icon name="${name}"></tofu-icon>`)) toast(`Copied <tofu-icon name="${name}">`);
  });
  grid.append(cell);
}

// Markup is taken before any example is pressed, so it shows what was written.
showMarkup();

// Choosing rows brings up the bar that says how many.
const pick = document.querySelector("#pick")!;
const bar = pick.querySelector<HTMLElement>(".t-selbar")!;
pick.addEventListener("change", () => {
  const n = pick.querySelectorAll("input:checked").length;
  bar.hidden = n === 0;
  bar.querySelector("span")!.textContent = `${n} selected`;
});
bar.addEventListener("click", (event) => {
  if (!(event.target as Element).closest("button")) return;
  for (const box of pick.querySelectorAll<HTMLInputElement>("input:checked")) box.checked = false;
  bar.hidden = true;
  toast("Done (not really)");
});

// A pager that pages.
const pagerNav = document.querySelector<HTMLElement>("#pager-demo")!;
const goTo = (page: number) => drawPager(pagerNav, { page, pages: 12, onPage: goTo });
goTo(5);

// The upload runs: the bar and the ring fill together.
const meter = document.querySelector<HTMLProgressElement>("#meter")!;
const meterValue = document.querySelector<HTMLElement>("#meter-value")!;
const ring = document.querySelector<HTMLElement>("#meter-ring")!;
const run = document.querySelector<HTMLButtonElement>("#meter-run")!;
run.addEventListener("click", () => {
  run.disabled = true;
  let value = 0;
  const step = setInterval(() => {
    value = Math.min(100, value + 4);
    meter.value = value;
    meterValue.textContent = `${value}%`;
    ring.style.setProperty("--value", String(value));
    if (value === 100) {
      clearInterval(step);
      run.disabled = false;
      toast("Uploaded", { tone: "ok" });
    }
  }, 80);
});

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
  toast("Moved to the archive", { action: { label: "Undo", run: () => toast("Put back") } });
});

document.querySelector("#ask")!.addEventListener("click", async () => {
  const yes = await ask({ title: "Share this?", body: "Anyone with the link can open it.", ok: "Share" });
  toast(yes ? "Shared" : "Not shared");
});

document.querySelector("#ask-danger")!.addEventListener("click", async () => {
  const yes = await ask({ title: "Delete everything?", body: "This cannot be undone.", ok: "Delete", danger: true });
  toast(yes ? "Deleted (not really)" : "Kept", { tone: yes ? "bad" : undefined });
});

document.querySelector("#ask-text")!.addEventListener("click", async () => {
  const name = await askText({ title: "Name this album", body: "You can change it later.", value: "Summer", ok: "Save", required: true });
  toast(name === null ? "Not named" : `Named “${name}”`);
});
