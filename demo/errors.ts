/* The error pages: one at a time, chosen above them. The 404 page uses this too, with only one. */

import { toast } from "../src/index.ts";
import "./common.ts";

const kinds = document.querySelector("#kinds");
const pages = document.querySelectorAll<HTMLElement>(".t-status-page");

function show(kind: string) {
  for (const page of pages) page.hidden = page.dataset.kind !== kind;
  for (const b of kinds?.querySelectorAll<HTMLButtonElement>("button") ?? []) {
    b.setAttribute("aria-pressed", String(b.dataset.kind === kind));
  }
}

kinds?.addEventListener("click", (event) => {
  const pressed = (event.target as Element).closest<HTMLButtonElement>("button");
  if (pressed?.dataset.kind) show(pressed.dataset.kind);
});

document.addEventListener("click", (event) => {
  const target = event.target as Element;
  if (target.closest("[data-back]")) history.back();
  if (target.closest("[data-retry]")) toast("Trying again… (this is the demo)");
});

if (kinds) show("not-found");
