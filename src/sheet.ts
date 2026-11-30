/** A sheet: a page of its own over the app, in a <dialog>, whose pages open into each other.
 *
 *    const sheet = new Sheet({ tall: true });
 *    sheet.open({ title: "Settings", draw: () => [...] });
 *    // From a row on it:
 *    sheet.push({ title: "Appearance", draw: () => [...] });
 *
 *  On a phone it rises from the bottom; on a wide screen it is a window in the middle. Back, in its head, is
 *  named for the page it goes back to; Close, Escape and a press outside close it, after it has moved away.
 *  A page is drawn from nodes, never from markup, and the sheet keeps nothing in the browser. */

import { icon } from "./icon.ts";

export type SheetPage = {
  title: string;
  /** What is on the page. Called when the page is shown, and again by redraw(). */
  draw: () => Node | Node[];
};

export type SheetOptions = {
  /** As tall as it may be, whatever is on it: for pages that differ in length. */
  tall?: boolean;
  /** Wider on a wide screen, for a column of pages beside the open one (settings.ts). */
  wide?: boolean;
  /** Told after the sheet has closed, however it closed. */
  onClose?: () => void;
};

type Shown = { page: SheetPage; node: HTMLElement; scroll: number };

let made = 0;

export class Sheet {
  readonly dialog: HTMLDialogElement;
  /** A column beside the pages, shown only on a wide screen when it has something in it. */
  readonly nav: HTMLElement;
  readonly #head: HTMLElement;
  readonly #title: HTMLElement;
  readonly #back: HTMLButtonElement;
  readonly #backWords: HTMLElement;
  readonly #body: HTMLElement;
  #stack: Shown[] = [];
  #opener: Element | null = null;
  #closing = false;
  #onClose?: () => void;

  constructor(options: SheetOptions = {}) {
    this.#onClose = options.onClose;
    const id = `t-sheet-${++made}`;
    this.dialog = el("dialog", "t-sheet") as HTMLDialogElement;
    if (options.tall) this.dialog.classList.add("tall");
    if (options.wide) this.dialog.classList.add("wide");
    this.dialog.setAttribute("aria-labelledby", `${id}-title`);
    this.nav = el("nav", "t-sheet-nav");
    this.nav.hidden = true;
    const main = el("div", "t-sheet-main");
    this.#head = el("header", "t-sheet-head");
    this.#back = el("button", "t-sheet-back") as HTMLButtonElement;
    this.#back.type = "button";
    this.#back.hidden = true;
    this.#backWords = el("span", "");
    this.#back.append(icon("chevron-left"), this.#backWords);
    this.#title = el("h2", "t-sheet-title");
    this.#title.id = `${id}-title`;
    const close = el("button", "t-btn icon small t-sheet-close") as HTMLButtonElement;
    close.type = "button";
    close.setAttribute("aria-label", "Close");
    close.append(icon("close", 18));
    this.#head.append(this.#back, this.#title, close);
    this.#body = el("div", "t-sheet-body");
    // It takes the focus on opening, so it can be scrolled with the keys at once.
    this.#body.tabIndex = -1;
    main.append(this.#head, this.#body);
    this.dialog.append(this.nav, main);

    this.#back.addEventListener("click", () => this.back());
    close.addEventListener("click", () => void this.close());
    // Escape: the sheet moves away rather than vanishing.
    this.dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      void this.close();
    });
    // A press on the dimmed page around it: the dialog itself is under the pointer only outside its box.
    this.dialog.addEventListener("click", (event) => {
      if (event.target !== this.dialog) return;
      const box = this.dialog.getBoundingClientRect();
      const { clientX: x, clientY: y } = event;
      if (x < box.left || x > box.right || y < box.top || y > box.bottom) void this.close();
    });
    document.body.append(this.dialog);
  }

  get isOpen(): boolean {
    return this.dialog.open && !this.#closing;
  }

  /** How many pages deep it is: 1 on the first page, 0 when closed. */
  get depth(): number {
    return this.#stack.length;
  }

  /** The page showing now. */
  get page(): SheetPage | undefined {
    return this.#stack.at(-1)?.page;
  }

  /** Opens the sheet on `page`, or, already open, starts it again from `page`. */
  open(page: SheetPage) {
    // Opened again while it was moving away: it stays, and comes back.
    if (this.#closing) {
      this.#closing = false;
      delete this.dialog.dataset.closing;
    }
    this.#stack = [];
    this.#show({ page, node: draw(page), scroll: 0 }, this.dialog.open ? "fade" : "none");
    if (!this.dialog.open) {
      this.#opener = document.activeElement;
      this.dialog.showModal();
      // The page, not its first button, has the focus: nothing looks pressed on opening.
      this.#body.focus({ preventScroll: true });
    }
  }

  /** Opens `page` on top of the one showing; Back returns to that one as it was. */
  push(page: SheetPage) {
    this.#keepScroll();
    this.#show({ page, node: draw(page), scroll: 0 }, "on");
  }

  /** Back to the page before, as it was left; on the first page, closes the sheet. */
  back() {
    if (this.#stack.length < 2) return void this.close();
    this.#stack.pop();
    const before = this.#stack.pop()!;
    this.#show(before, "back");
  }

  /** Puts `page` in place of the one showing, with no Back to it: a page chosen from the column beside. */
  replace(page: SheetPage) {
    this.#stack.pop();
    this.#show({ page, node: draw(page), scroll: 0 }, "fade");
  }

  /** Draws the page showing again from its draw(), where it was scrolled to: after what is on it changed. */
  redraw() {
    const top = this.#stack.at(-1);
    if (!top) return;
    this.#keepScroll();
    const node = draw(top.page);
    top.node.replaceWith(node);
    top.node = node;
    this.#title.textContent = top.page.title;
    this.#body.scrollTop = top.scroll;
  }

  /** The pages under the one showing, first to last: so a column beside can say which is open. */
  get pages(): SheetPage[] {
    return this.#stack.map((s) => s.page);
  }

  /** Closes the sheet once it has moved away, gives the focus back to what opened it, and says so. */
  async close(): Promise<void> {
    if (!this.dialog.open || this.#closing) return;
    this.#closing = true;
    this.dialog.dataset.closing = "";
    await animationsDone(this.dialog);
    // Opened again while it moved away: it stays open.
    if (!this.#closing) return;
    this.dialog.close();
    delete this.dialog.dataset.closing;
    this.#closing = false;
    this.#stack = [];
    this.#body.replaceChildren();
    if (this.#opener instanceof HTMLElement && this.#opener.isConnected) this.#opener.focus({ preventScroll: true });
    this.#opener = null;
    this.#onClose?.();
  }

  /** Takes the sheet out of the page for good. */
  remove() {
    if (this.dialog.open) this.dialog.close();
    this.dialog.remove();
  }

  #keepScroll() {
    const top = this.#stack.at(-1);
    if (top) top.scroll = this.#body.scrollTop;
  }

  #show(shown: Shown, how: "none" | "fade" | "on" | "back") {
    this.#stack.push(shown);
    const before = this.#stack.at(-2);
    this.#title.textContent = shown.page.title;
    this.#back.hidden = !before;
    this.#backWords.textContent = before ? before.page.title : "";
    this.#back.setAttribute("aria-label", before ? `Back to ${before.page.title}` : "Back");
    this.#head.classList.toggle("deep", Boolean(before));
    const node = shown.node;
    delete node.dataset.slide;
    // The animation plays again each time: a page that came back is a fresh element in the eyes of CSS.
    if (how === "on" || how === "back") node.dataset.slide = how;
    else if (how === "fade") node.dataset.slide = "fade";
    this.#body.replaceChildren(node);
    this.#body.scrollTop = shown.scroll;
  }
}

/** A page's own element, holding what its draw() gave. */
function draw(page: SheetPage): HTMLElement {
  const node = el("div", "t-sheet-page");
  const got = page.draw();
  node.append(...(Array.isArray(got) ? got : [got]));
  return node;
}

/** Waits for what is moving on `node` to finish: at once when nothing moves (motion off), and never longer
 *  than the slowest of its durations, in case an animation never says it has ended. */
function animationsDone(node: HTMLElement): Promise<void> {
  const style = getComputedStyle(node);
  const longest = Math.max(0, ...style.animationDuration.split(",").map(seconds)) * 1000;
  if (style.animationName === "none" || longest === 0) return Promise.resolve();
  return new Promise((done) => {
    const timer = setTimeout(done, longest + 50);
    // A page inside may end its own animation first: only the sheet's own counts.
    const ended = (event: AnimationEvent) => {
      if (event.target !== node) return;
      node.removeEventListener("animationend", ended);
      clearTimeout(timer);
      done();
    };
    node.addEventListener("animationend", ended);
  });
}

function seconds(time: string): number {
  const t = time.trim();
  return t.endsWith("ms") ? Number.parseFloat(t) / 1000 : Number.parseFloat(t) || 0;
}

function el(tag: string, cls: string): HTMLElement {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  return node;
}
