/* The Settings sample page: the theme and motion choices are real, the rest only answers. */

import { ask, getTheme, setTheme, toast, type Theme } from "../src/index.ts";
import { motionChoice } from "./common.ts";

const seg = document.querySelector("#theme-seg")!;
const showTheme = () => {
  const theme = getTheme();
  for (const b of seg.querySelectorAll<HTMLButtonElement>("button")) {
    b.setAttribute("aria-pressed", String(b.dataset.themeChoice === theme));
  }
};
seg.addEventListener("click", (event) => {
  const pressed = (event.target as Element).closest<HTMLButtonElement>("button");
  if (pressed) setTheme(pressed.dataset.themeChoice as Theme);
});
addEventListener("tofu-theme", showTheme);
showTheme();
motionChoice(document.querySelector("#motion-seg")!);

const form = document.querySelector<HTMLFormElement>("#profile")!;
const save = document.querySelector<HTMLButtonElement>("#save")!;
form.addEventListener("submit", (event) => {
  event.preventDefault();
  save.setAttribute("aria-busy", "true");
  setTimeout(() => {
    save.removeAttribute("aria-busy");
    toast("Saved", { tone: "ok" });
  }, 900);
});

document.querySelector("#export")!.addEventListener("click", () => toast("Export started: it will download when ready"));

document.querySelector("#wipe")!.addEventListener("click", async () => {
  const yes = await ask({
    title: "Delete everything?",
    body: "All 128 items and the archive go for good. This cannot be undone.",
    ok: "Delete everything",
    danger: true,
  });
  if (yes) toast("Deleted (not really: this is the demo)", { tone: "bad" });
});
