/* The Settings sample page: the theme and motion choices are real, the rest only answers. */

import { ask, themePicker, toast } from "../src/index.ts";
import { motionChoice } from "./common.ts";

// The theme choice is tofu's own part: an app puts it in a row and does nothing more.
document.querySelector("#theme-seg")!.replaceWith(themePicker());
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
