/** Settings, the way every app's are laid out: you at the top, the app's pages in groups of rows, and one row
 *  at the foot (Sign out, say), all on a sheet.
 *
 *    const settings = new Settings({
 *      me: { name: "Ada Lovelace", sub: "ada@example.com", picture: () => avatar, draw: () => profilePage() },
 *      groups: [{ title: "You", pages: [{ name: "Appearance", icon: "palette", sub: "Theme, motion", draw: … }] }],
 *      foot: { name: "Sign out", danger: true, act: signOut },
 *    });
 *    settings.open();
 *
 *  On a phone the first page lists the groups, and a row opens its page on top, with Back. On a wide screen the
 *  rows are a column beside the page that is open, and choosing one shows it there. A page can open more on
 *  top of itself with settings.sheet.push(). The app says what is on each page; tofu says where it all goes. */

import { pageIcon, type PageIcon } from "./page-icon.ts";
import { Sheet, type SheetPage } from "./sheet.ts";

export type SettingsPage = {
  name: string;
  /** What is on the page, in a few words, under its name. */
  sub?: string;
  /** One of tofu's icons by name, or what draws the app's own each time the row is drawn: an app's icon is
   *  `() => tile("app", { src })`. */
  icon?: PageIcon;
  /** A short value at the end of its row: a count, a version. */
  value?: string;
  draw: () => Node | Node[];
};

export type SettingsGroup = { title?: string; pages: SettingsPage[] };

export type SettingsOptions = {
  /** The sheet's title: "Settings". */
  title?: string;
  /** You, first: your picture and name, and, with draw, a page of your own (titled with your name). */
  me?: { name: string; sub?: string; picture?: () => Node; draw?: () => Node | Node[] };
  groups: SettingsGroup[];
  /** A row under the groups that does one thing at once, such as Sign out. */
  foot?: { name: string; danger?: boolean; act: () => void };
  /** The page open first beside the column on a wide screen; the first of the groups' when not given. */
  start?: string;
  onClose?: () => void;
};

const WIDE = "(min-width: 900px)";

export class Settings {
  readonly sheet: Sheet;
  #o: SettingsOptions;
  #wide: MediaQueryList;
  /** The page open from the rows, by name; none on a phone's first page. */
  #current: string | undefined;
  /** The pages this draws (the first page and the rows' pages), as against those an app pushes on top. */
  #own = new WeakSet<SheetPage>();

  constructor(options: SettingsOptions) {
    this.#o = options;
    this.sheet = new Sheet({ tall: true, wide: true, onClose: () => this.#o.onClose?.() });
    this.#wide = matchMedia(WIDE);
    // Turned from a phone's width to a wide one (or back) while open: the same page, laid out for it.
    this.#wide.addEventListener("change", () => {
      if (this.sheet.isOpen) this.open(this.#current);
    });
  }

  /** Opens settings, at the page called `name` if given. */
  open(name?: string) {
    this.#current = name;
    if (this.#wide.matches) {
      this.#current = name ?? this.#o.start ?? this.#o.groups[0]?.pages[0]?.name ?? this.#pages()[0]?.name;
      this.#drawNav();
      const page = this.#find(this.#current);
      this.sheet.open(page ? this.#sheetPage(page) : this.#root());
      return;
    }
    this.sheet.nav.hidden = true;
    this.sheet.open(this.#root());
    const page = this.#find(name);
    if (page) this.sheet.push(this.#sheetPage(page));
  }

  /** Shows the page called `name`: beside the column on a wide screen, on top of the list on a phone. */
  show(name: string) {
    const page = this.#find(name);
    if (!page) return;
    this.#current = name;
    if (this.#wide.matches) {
      this.#drawNav();
      this.sheet.open(this.#sheetPage(page));
    } else {
      this.sheet.push(this.#sheetPage(page));
    }
  }

  /** New groups, values or you: what shows is drawn again from them, where it is. A page the app opened on top
   *  of one of these (with sheet.push) is the app's to draw again: it may hold what someone is in the middle
   *  of, such as a picture being cropped. */
  update(options: SettingsOptions) {
    this.#o = options;
    if (!this.sheet.isOpen) return;
    if (this.#wide.matches) this.#drawNav();
    const top = this.sheet.page;
    if (top && this.#own.has(top)) this.sheet.redraw();
  }

  close(): Promise<void> {
    return this.sheet.close();
  }

  #pages(): SettingsPage[] {
    const me = this.#mePage();
    return [...(me ? [me] : []), ...this.#o.groups.flatMap((g) => g.pages)];
  }

  #find(name: string | undefined): SettingsPage | undefined {
    return name === undefined ? undefined : this.#pages().find((p) => p.name === name);
  }

  #mePage(): SettingsPage | undefined {
    const me = this.#o.me;
    return me?.draw ? { name: me.name, draw: me.draw } : undefined;
  }

  /** A page of the app's, for the sheet: drawn from the newest options each time. */
  #sheetPage(page: SettingsPage): SheetPage {
    const name = page.name;
    const shown: SheetPage = { title: name, draw: () => (this.#find(name) ?? page).draw() };
    this.#own.add(shown);
    return shown;
  }

  /** A phone's first page: you, the groups, the foot. */
  #root(): SheetPage {
    const root: SheetPage = {
      title: this.#o.title ?? "Settings",
      draw: () => {
        const out: Node[] = [];
        const me = this.#meRow();
        if (me) out.push(settingsGroup(undefined, [me]));
        for (const g of this.#o.groups) out.push(settingsGroup(g.title, g.pages.map((p) => this.#row(p))));
        const foot = this.#footRow();
        if (foot) out.push(settingsGroup(undefined, [foot]));
        return out;
      },
    };
    this.#own.add(root);
    return root;
  }

  /** A wide screen's column: the same rows, the open one lit. */
  #drawNav() {
    const nav = this.sheet.nav;
    nav.hidden = false;
    nav.setAttribute("aria-label", this.#o.title ?? "Settings");
    const out: Node[] = [];
    const me = this.#meRow();
    if (me) {
      me.classList.add("t-sheet-nav-top");
      out.push(me);
    }
    for (const g of this.#o.groups) {
      const box = document.createElement("div");
      box.className = "t-sheet-nav-group";
      box.append(...g.pages.map((p) => this.#row(p)));
      out.push(box);
    }
    const foot = this.#footRow();
    if (foot) {
      foot.classList.add("t-sheet-nav-foot");
      out.push(foot);
    }
    nav.replaceChildren(...out);
  }

  #go(name: string) {
    // On a wide screen the page open already, with nothing on top of it, stays as it is.
    if (this.#wide.matches && this.#current === name && this.sheet.depth === 1) return;
    this.show(name);
  }

  #row(page: SettingsPage): HTMLElement {
    const row = pageRow(page, () => this.#go(page.name));
    if (this.#wide.matches && page.name === this.#current) row.setAttribute("aria-current", "page");
    return row;
  }

  #meRow(): HTMLElement | undefined {
    const me = this.#o.me;
    if (!me) return undefined;
    const row = document.createElement(me.draw ? "button" : "div");
    row.className = "t-row me";
    if (row instanceof HTMLButtonElement) {
      row.type = "button";
      row.addEventListener("click", () => this.#go(me.name));
    }
    if (me.picture) row.append(me.picture());
    const main = words(me.name, me.sub);
    row.append(main);
    if (me.draw) row.append(chev());
    if (this.#wide.matches && me.draw && me.name === this.#current) row.setAttribute("aria-current", "page");
    return row;
  }

  #footRow(): HTMLElement | undefined {
    const foot = this.#o.foot;
    if (!foot) return undefined;
    const row = document.createElement("button");
    row.type = "button";
    row.className = foot.danger ? "t-row center danger" : "t-row center";
    row.textContent = foot.name;
    row.addEventListener("click", () => foot.act());
    return row;
  }
}

/** A row that opens a page: its icon, its name with a few words under it, a value and a chevron. */
export function pageRow(page: Omit<SettingsPage, "draw">, go: () => void): HTMLButtonElement {
  const row = document.createElement("button");
  row.type = "button";
  row.className = "t-row";
  if (page.icon) {
    const glyph = document.createElement("span");
    glyph.className = "t-row-glyph";
    glyph.append(pageIcon(page.icon, 22));
    row.append(glyph);
  }
  row.append(words(page.name, page.sub));
  if (page.value) {
    const value = document.createElement("span");
    value.className = "t-row-value";
    value.textContent = page.value;
    row.append(value);
  }
  row.append(chev());
  row.addEventListener("click", go);
  return row;
}

/** Rows in a group's box, with its title over it and a few words under it, if given. */
export function settingsGroup(title: string | undefined, rows: Node[], foot?: string): HTMLElement {
  const group = document.createElement("section");
  group.className = "t-group";
  if (title) {
    const h = document.createElement("h3");
    h.className = "t-group-title";
    h.textContent = title;
    group.append(h);
  }
  const body = document.createElement("div");
  body.className = "t-group-body";
  body.append(...rows);
  group.append(body);
  if (foot) {
    const p = document.createElement("p");
    p.className = "t-group-foot";
    p.textContent = foot;
    group.append(p);
  }
  return group;
}

function words(name: string, sub: string | undefined): HTMLElement {
  const main = document.createElement("span");
  main.className = "t-row-main";
  const n = document.createElement("span");
  n.textContent = name;
  main.append(n);
  if (sub) {
    const s = document.createElement("small");
    s.className = "t-row-sub";
    s.textContent = sub;
    main.append(s);
  }
  return main;
}

function chev(): HTMLElement {
  const c = document.createElement("span");
  c.className = "t-chev";
  c.setAttribute("aria-hidden", "true");
  return c;
}
