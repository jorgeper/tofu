/** A picker: many small things to choose one from (emoji, symbols, colours by name), on a sheet, in titled
 *  groups, with a search box on top.
 *
 *    const chosen = await pick({
 *      title: "Choose a symbol",
 *      search: "Search",
 *      groups: (query) => (query ? [{ items: find(query) }] : [{ name: "Used lately", items: recent }, ...all]),
 *      empty: "Nothing found.",
 *    });
 *
 *  The app says what there is to choose from, for what is typed in the search box (an empty string at first);
 *  tofu has no list of its own. The promise is the value pressed, or null when the sheet was closed. */

import { icon } from "./icon.ts";
import { Sheet } from "./sheet.ts";

export type PickItem = {
  /** What is given back when it is pressed. */
  value: string;
  /** What is shown on it: the value when left out. */
  text?: string;
  /** What it is called, for a screen reader and on hover: the value when left out. */
  label?: string;
};

export type PickGroup = { name?: string; items: PickItem[] };

export type PickOptions = {
  title: string;
  /** The words in the search box. Left out, there is no search box. */
  search?: string;
  /** What to choose from, for what is typed in the search box. */
  groups: (query: string) => PickGroup[];
  /** Said when there is nothing to choose from. */
  empty?: string;
};

let sheet: Sheet | null = null;
let settle: ((value: string | null) => void) | null = null;

/** Opens the picker and waits for a choice. One picker shows at a time: opening another closes the first as not chosen. */
export function pick(options: PickOptions): Promise<string | null> {
  settle?.(null);
  sheet ??= new Sheet({
    tall: true,
    onClose: () => {
      settle?.(null);
      settle = null;
    },
  });
  const open = sheet;
  return new Promise((resolve) => {
    settle = resolve;
    const found = el("div", "t-pick-found");
    const draw = (query: string) => {
      const groups = options.groups(query).filter((g) => g.items.length > 0);
      found.replaceChildren(...(groups.length === 0 ? [words("p", "t-empty", options.empty ?? "Nothing found.")] : groups.flatMap(group)));
      found.parentElement?.scrollTo?.({ top: 0 });
    };
    found.addEventListener("click", (event) => {
      const pressed = (event.target as Element | null)?.closest?.(".t-pick");
      if (!(pressed instanceof HTMLElement) || pressed.dataset.value === undefined) return;
      const done = settle;
      settle = null;
      done?.(pressed.dataset.value);
      void open.close();
    });
    const nodes: Node[] = [];
    let input: HTMLInputElement | null = null;
    if (options.search !== undefined) {
      const row = el("div", "t-find t-pick-find");
      const box = el("label", "t-find-box");
      input = document.createElement("input");
      input.type = "search";
      input.placeholder = options.search;
      input.setAttribute("aria-label", options.search);
      input.autocomplete = "off";
      input.spellcheck = false;
      input.setAttribute("enterkeyhint", "search");
      const typed = input;
      typed.addEventListener("input", () => draw(typed.value));
      box.append(icon("search", 16), input);
      row.append(box);
      nodes.push(row);
    }
    nodes.push(found);
    draw("");
    open.open({ title: options.title, draw: () => nodes });
    // With a keyboard at hand the search is ready to type in; on a phone the keyboard would cover half of it.
    if (input && matchMedia("(hover: hover) and (pointer: fine)").matches) input.focus({ preventScroll: true });
  });
}

function group(g: PickGroup): Node[] {
  const grid = el("div", "t-picks");
  for (const item of g.items) {
    const b = el("button", "t-pick") as HTMLButtonElement;
    b.type = "button";
    b.dataset.value = item.value;
    b.textContent = item.text ?? item.value;
    const label = item.label ?? item.value;
    b.setAttribute("aria-label", label);
    b.title = label;
    grid.append(b);
  }
  return g.name ? [words("h3", "t-group-title", g.name), grid] : [grid];
}

function el(tag: string, cls: string): HTMLElement {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  return node;
}

function words(tag: string, cls: string, text: string): HTMLElement {
  const node = el(tag, cls);
  node.textContent = text;
  return node;
}

/** Closes the picker, if it is open, with nothing chosen. */
export function closePick() {
  void sheet?.close();
}
