/** Layouts: the arrangements of a desk (pages.ts) saved under names, behind a button for the app's bar.
 *
 *    const layouts = new Layouts({ desk, key: "photos.layouts" });
 *    bar.append(layouts.button());
 *
 *  Its menu lists the layouts, each with its name and a small picture of where its pages are, and marks the one
 *  chosen or saved last. A press on one puts the desk in it at once; the dots beside it rename it, save over it
 *  with the pages open now, or delete it. The last line saves the pages open now under a name, and asks before
 *  it saves over a layout that has it. A layout stays as it was saved, whatever is done to the pages after. The button is
 *  there on a wide screen only: a phone shows one page, and has nothing to arrange.
 *
 *  They are kept in this browser under `key`. An app that keeps them on its server, for all of a person's
 *  devices, gives a store, and hands over the new list when another device changed it:
 *
 *    const layouts = new Layouts({ desk, key: "photos.layouts", store: {
 *      load: () => api.get("layouts"),
 *      save: (list) => api.put("layouts", list),
 *    } });
 *    live.on("layouts", (list) => layouts.take(list));
 *
 *  Which one is in use is kept in this browser either way: another device may show another. */

import { ask, askText } from "./ask.ts";
import { icon } from "./icon.ts";
import type { IconName } from "./icons.ts";
import { type Layout, LayoutList, layoutNamed, layoutPicture, type LayoutStore, sameName } from "./layout-list.ts";
import type { Desk } from "./pages.ts";
import { toast } from "./toast.ts";

export type LayoutsOptions = {
  desk: Desk;
  /** The name they are kept under in this browser; with a store, only which one is in use. */
  key: string;
  /** Where they are kept: in this browser without one. */
  store?: LayoutStore;
};

/** The size of a layout's picture, in px. */
const WIDE = 42;
const HIGH = 28;
let made = 0;

export class Layouts {
  #desk: Desk;
  #key: string;
  #list: LayoutList;
  #used: string | null;
  #menus: { button: HTMLButtonElement; menu: HTMLElement }[] = [];

  constructor(options: LayoutsOptions) {
    this.#desk = options.desk;
    this.#key = options.key;
    this.#used = read(`${this.#key}.used`);
    this.#list = new LayoutList(options.store ?? browserStore(this.#key), () => this.#draw());
    void this.#list.read();
    // Changed in another tab of this browser.
    if (!options.store) window.addEventListener("storage", (e) => e.key === this.#key && void this.#list.read());
    // The desk says so, too, when the window has become wide or narrow.
    this.#desk.addEventListener("change", () => this.#fit());
  }

  /** The layouts, in the menu's order. */
  get list(): Layout[] {
    return this.#list.all;
  }

  /** The name of the layout in use, the one chosen or saved last, or null. */
  get used(): string | null {
    return (this.#used !== null && layoutNamed(this.#list.all, this.#used)?.name) || null;
  }

  /** Shows this list from now on: the store's layouts were changed somewhere else. The pages stay as they are. */
  take(list: unknown) {
    this.#list.take(list);
  }

  /** Puts the desk in the layout of that name, at once: false when there is none. */
  use(name: string): boolean {
    const layout = layoutNamed(this.#list.all, name);
    if (!layout) return false;
    this.#desk.arrangeAs(layout.arrangement);
    this.#mark(layout.name);
    return true;
  }

  /** The button that opens the menu, for the app's bar. */
  button(): HTMLButtonElement {
    const menu = el("div", "t-menu t-layouts");
    menu.id = `t-layouts-${++made}`;
    menu.popover = "auto";
    menu.setAttribute("role", "menu");
    menu.setAttribute("aria-label", "Layouts");
    const button = press("t-btn small", "Layouts", "layouts");
    button.setAttribute("popovertarget", menu.id);
    button.setAttribute("aria-haspopup", "menu");
    document.body.append(menu);
    this.#menus.push({ button, menu });
    this.#draw();
    this.#fit();
    return button;
  }

  #fit() {
    for (const { button, menu } of this.#menus) {
      button.hidden = !this.#desk.isWide;
      if (button.hidden && menu.matches(":popover-open")) menu.hidePopover();
    }
  }

  #draw() {
    for (const { menu } of this.#menus) menu.replaceChildren(...this.#lines(menu));
  }

  #lines(menu: HTMLElement): Node[] {
    const { state } = this.#list;
    if (state === "reading") return [el("div", "t-menu-note", "Reading the layouts…")];
    if (state === "failed") {
      // The menu stays open, to show what comes of it.
      const again = press("t-btn small", "Try again", "refresh");
      again.addEventListener("click", () => void this.#list.read());
      return [el("div", "t-menu-note", "The layouts could not be read."), again];
    }
    const rows = el("div", "t-layouts-list");
    rows.append(...this.#list.all.map((l, i) => this.#row(menu, l, i)));
    const save = item("Save the open pages as…", "add", menu, () => void this.#saveAs());
    if (!rows.childNodes.length) return [el("div", "t-menu-note", "No layouts saved yet."), save];
    return [rows, el("div", "t-menu-sep"), save];
  }

  /** A layout in the menu: a press puts the desk in it, and the dots open what can be done to it. */
  #row(menu: HTMLElement, layout: Layout, at: number): HTMLElement {
    const { name } = layout;
    const row = el("div", "t-layouts-row");
    const choose = item(name, picture(layout), menu, () => this.use(name));
    if (name === this.used) {
      choose.setAttribute("aria-current", "true");
      choose.append(icon("check", 16));
    }
    const more = el("div", "t-menu");
    more.id = `${menu.id}-${at}`;
    more.popover = "auto";
    more.setAttribute("role", "menu");
    more.setAttribute("aria-label", name);
    const remove = item("Delete", "delete", menu, () => void this.#delete(name));
    remove.classList.add("danger");
    more.append(
      item("Rename", "edit", menu, () => void this.#rename(name)),
      item("Save over with the open pages", "save", menu, () => void this.#saveOver(name)),
      el("div", "t-menu-sep"),
      remove,
    );
    const dots = el("button", "t-btn icon small quiet");
    dots.type = "button";
    dots.setAttribute("aria-label", `More for ${name}`);
    dots.setAttribute("aria-haspopup", "menu");
    dots.setAttribute("popovertarget", more.id);
    dots.append(icon("more", 18));
    row.append(choose, dots, more);
    return row;
  }

  async #saveAs() {
    const name = (await askText({ title: "Save the open pages as a layout", label: "The layout's name", placeholder: "Name", ok: "Save", required: true }))?.trim();
    if (!name) return;
    const there = layoutNamed(this.#list.all, name);
    if (there) return this.#saveOver(there.name, name);
    await this.#save(name);
  }

  /** Saves over the layout `there`, after asking; `name`, when it was typed with other big and small letters. */
  async #saveOver(there: string, name = there) {
    if (await ask({ title: `Save over “${there}”?`, body: "It will have the pages as they are now, in place of what was saved.", ok: "Save over" })) await this.#save(name);
  }

  async #save(name: string) {
    const kept = this.#list.save(name, this.#desk.arrangement);
    this.#mark(name);
    this.#say(await kept, "The layout could not be saved");
  }

  async #rename(was: string) {
    const name = (await askText({ title: "Rename the layout", label: "The layout's name", value: was, ok: "Rename", required: true }))?.trim();
    if (!name || name === was) return;
    const there = layoutNamed(this.#list.all, name);
    if (there && !sameName(name, was) && !(await ask({ title: `Replace “${there.name}”?`, body: "There is a layout of that name already. It will be deleted.", ok: "Replace", danger: true }))) return;
    const { used } = this;
    const kept = this.#list.rename(was, name);
    if (used === was) this.#mark(name);
    const ok = await kept;
    if (!ok && used === was) this.#mark(was);
    this.#say(ok, "The layout could not be renamed");
  }

  async #delete(name: string) {
    if (!(await ask({ title: `Delete “${name}”?`, body: "The open pages stay as they are.", ok: "Delete", danger: true }))) return;
    this.#say(await this.#list.delete(name), "The layout could not be deleted");
  }

  #say(ok: boolean, words: string) {
    if (!ok) toast(words, { tone: "bad" });
  }

  #mark(name: string) {
    this.#used = name;
    write(`${this.#key}.used`, name);
    this.#draw();
  }
}

/** The list in this browser. */
const browserStore = (key: string): LayoutStore => ({
  load: () => {
    try {
      return JSON.parse(read(key) ?? "[]");
    } catch {
      // What is there cannot be read, and never will be: as if there were none.
      return [];
    }
  },
  save: (list) => {
    if (!write(key, JSON.stringify(list))) throw new Error("No storage");
  },
});

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

/** A layout's picture: a box for each page where it is, the app's main one filled. */
function picture(layout: Layout): Node {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("class", "t-layouts-picture");
  svg.setAttribute("viewBox", `0 0 ${WIDE} ${HIGH}`);
  svg.setAttribute("width", String(WIDE));
  svg.setAttribute("height", String(HIGH));
  svg.setAttribute("aria-hidden", "true");
  // Half a pixel in on every side: the outline is drawn on the box's edge.
  for (const { x, y, w, h, main } of layoutPicture(layout.arrangement, WIDE, HIGH)) {
    const box = document.createElementNS(ns, "rect");
    if (main) box.setAttribute("class", "main");
    for (const [k, v] of Object.entries({ x: x + 0.5, y: y + 0.5, width: Math.max(1, w - 1), height: Math.max(1, h - 1), rx: 2 })) box.setAttribute(k, String(v));
    svg.append(box);
  }
  return svg;
}

/** An item of the menu. What it does redraws the menu, so it closes the menu itself, first. */
function item(words: string, lead: IconName | Node, menu: HTMLElement, run: () => void): HTMLButtonElement {
  const b = el("button", "t-menu-item");
  b.type = "button";
  b.setAttribute("role", "menuitem");
  b.append(typeof lead === "string" ? icon(lead, 18) : lead, el("span", "t-layouts-words", words));
  b.addEventListener("click", () => {
    if (menu.matches(":popover-open")) menu.hidePopover();
    run();
  });
  return b;
}

function press(cls: string, words: string, name: IconName): HTMLButtonElement {
  const b = el("button", cls);
  b.type = "button";
  b.append(icon(name, 16), el("span", "", words));
  return b;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", words = ""): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (words) node.textContent = words;
  return node;
}
