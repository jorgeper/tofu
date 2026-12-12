/** Pages, and where they are shown: a drawer over the app, and on a wide screen a grid of them beside the app's
 *  main page.
 *
 *    const pages = (ref) => ref.kind === "tasks" ? { title: "Tasks", icon: "check", draw: (frame) => [...] } : null;
 *    const desk = new Desk({ element: main, pages, fixed: { kind: "chat" }, key: "photos.desk" });
 *    const drawer = new Drawer({ pages, desk });
 *    drawer.open([{ kind: "home" }]);
 *
 *  A page is named by a ref, { kind, about }, which the app turns into what the page is (its title, its icon,
 *  what it draws) each time it is drawn: so what is shown where can be kept in the browser and drawn again
 *  after a reload. Two refs with the same kind and about are the same page. A page opens another in the same
 *  place (frame.push()), and Back, named for the one before, returns to it as it was left.
 *
 *  The drawer comes in from the left on a wide screen and rises from the bottom on a phone. On a wide screen
 *  its head has Pop out: pressed, the page (with the pages under it, so Back still works) goes into the desk as
 *  a column at the right; dragged, it lands where it is dropped. A page in the desk with a page opened inside it
 *  has Pop out too: that page goes into a column beside it, and the one it came from goes back a page. The desk
 *  is a grid of pages: rows and columns nested as deep as wanted, gaps dragged to resize, pages moved by the
 *  dots in their heads in the arrange view (grid.ts), and closed. Its fixed page, the app's main one, is always
 *  there and has no Close; on a phone it is the only page shown, without a head. A page shown in two places
 *  draws from the same data in both, so the app redraws both when that data changes (desk.redraw(),
 *  drawer.redraw()).
 *
 *  Pages are drawn from nodes, never from markup. */

import { icon } from "./icon.ts";
import type { IconName } from "./icons.ts";
import { add, geometry, hit, inside, isSplit, landing, leaves, nodeKey, normalize, place, remove, resize, share, zones, type Box, type Grid, type GridNode, type Hit, type Rect, type Target, type Weights } from "./grid.ts";

export type PageRef = { kind: string; about?: string };

/** A page's icon: one of tofu's by name, or the app's own, drawn at the size asked each time it is shown. */
export type PageIcon = IconName | ((size: number) => Node);

/** A page's icon as a node, `size` px. */
const pageIcon = (ic: PageIcon, size: number): Node => (typeof ic === "function" ? ic(size) : icon(ic, size));

export type PageView = {
  title: string;
  icon?: PageIcon;
  /** What is on the page: called when it is shown and again by redraw(). `frame` is where it is, for
   *  frame.push() from a row on it. A page may give the same nodes each time (an app's main page, which
   *  keeps its own state, or a page with a frame of its own that must not load again): when redraw() gets
   *  the nodes the page shows already, they are left where they are. */
  draw: (frame: Frame) => Node | Node[];
  /** The page fills the room under the head, wherever it is shown, and scrolls only what it chooses: for a
   *  chat, say, whose list scrolls above a box that stays at the bottom. Without it the whole page scrolls. */
  fill?: boolean;
};

/** What a ref is, or null when it is no longer there (a task deleted, say). */
export type PageLookup = (ref: PageRef) => PageView | null;

export const sameRef = (a: PageRef | undefined, b: PageRef | undefined) => !!a && !!b && a.kind === b.kind && (a.about ?? "") === (b.about ?? "");

type Entry = { ref: PageRef; scroll: number };
type Tools = (frame: Frame) => (Node | null | false | undefined)[];

export type FrameOptions = {
  pages: PageLookup;
  stack: PageRef[];
  /** Buttons before Back in the head, and after the title: drawn again with the head. */
  start?: Tools;
  end?: Tools;
  /** Told after it moved to another page. */
  onMove?: (frame: Frame) => void;
};

/** A stack of pages shown in one box: a head with Back (named for the page before), the title and the
 *  buttons its place gives it, and the page under it. */
export class Frame {
  readonly element: HTMLElement;
  readonly head: HTMLElement;
  readonly body: HTMLElement;
  #o: FrameOptions;
  #stack: Entry[];

  constructor(options: FrameOptions) {
    this.#o = options;
    this.#stack = options.stack.map((ref) => ({ ref: { ...ref }, scroll: 0 }));
    this.element = el("section", "t-frame");
    this.head = el("header", "t-frame-head");
    this.body = el("div", "t-frame-body");
    this.body.tabIndex = -1;
    this.element.append(this.head, this.body);
    this.#show(null);
  }

  /** The pages, first to last: what is kept to draw it again. */
  get stack(): PageRef[] {
    return this.#stack.map((e) => ({ ...e.ref }));
  }

  /** The page showing. */
  get top(): PageRef | undefined {
    return this.#stack.at(-1)?.ref;
  }

  /** What the page showing is, or null when it is no longer there. */
  get view(): PageView | null {
    const top = this.top;
    return top ? this.#o.pages(top) : null;
  }

  /** Opens `ref` on top of the page showing; Back returns to that one as it was. */
  push(ref: PageRef) {
    this.#keepScroll();
    this.#stack.push({ ref: { ...ref }, scroll: 0 });
    this.#show("on");
    this.#o.onMove?.(this);
  }

  /** Back to the page before, as it was left. */
  back() {
    if (this.#stack.length < 2) return;
    this.#stack.pop();
    this.#show("back");
    this.#o.onMove?.(this);
  }

  /** Starts it again from `stack`. */
  reset(stack: PageRef[]) {
    this.#stack = stack.map((ref) => ({ ref: { ...ref }, scroll: 0 }));
    this.#show("fade");
    this.#o.onMove?.(this);
  }

  /** Draws the page showing again, where it was scrolled to: after what is on it changed. */
  redraw() {
    this.#keepScroll();
    this.#show(null);
  }

  /** Draws only the head again: after what its buttons depend on changed. */
  drawHead() {
    const view = this.view;
    const before = this.#stack.at(-2);
    const prev = before ? this.#o.pages(before.ref) : null;
    const parts: Node[] = [];
    for (const n of this.#o.start?.(this) ?? []) if (n) parts.push(n);
    if (before) {
      const back = button("t-frame-back", `Back to ${prev?.title ?? "the page before"}`);
      back.append(icon("chevron-left", 18), text("span", "", prev?.title ?? "Back"));
      back.addEventListener("click", () => this.back());
      parts.push(back);
    }
    const title = el("h2", "t-frame-title");
    if (!before && view?.icon) title.append(pageIcon(view.icon, 18));
    title.append(text("span", "", view?.title ?? ""));
    parts.push(title);
    for (const n of this.#o.end?.(this) ?? []) if (n) parts.push(n);
    this.head.replaceChildren(...parts);
    this.head.classList.toggle("deep", Boolean(before));
  }

  #keepScroll() {
    const top = this.#stack.at(-1);
    if (top) top.scroll = this.body.scrollTop;
  }

  #show(how: "on" | "back" | "fade" | null) {
    this.drawHead();
    const top = this.#stack.at(-1);
    const view = this.view;
    this.element.classList.toggle("fill", Boolean(view?.fill));
    const got = view ? view.draw(this) : [text("p", "t-frame-gone", "This is no longer here.")];
    const nodes = Array.isArray(got) ? got : [got];
    // Drawn again with the very nodes it shows: nothing is moved, so what is in them (a frame, a video, the
    // place a list is scrolled to) stays as it is.
    const shown = this.body.firstElementChild;
    if (how === null && shown && nodes.length === shown.childNodes.length && nodes.every((n, i) => n === shown.childNodes[i])) return;
    const page = el("div", "t-frame-page");
    page.append(...nodes);
    if (how) page.dataset.slide = how;
    this.body.replaceChildren(page);
    this.body.scrollTop = top?.scroll ?? 0;
  }
}

export type DrawerOptions = {
  pages: PageLookup;
  /** The desk its pages pop out into, on a wide screen. Without one, it has no Pop out. */
  desk?: Desk;
  /** Told after it has closed, however it closed. */
  onClose?: () => void;
  /** Told after it moved to another page: opened on one, Back, or a row on its page. */
  onMove?: (frame: Frame) => void;
};

/** A page over the app, from the left on a wide screen and from the bottom on a phone, with Close, and Pop out
 *  when it has a desk to pop out into. */
export class Drawer {
  readonly dialog: HTMLDialogElement;
  #o: DrawerOptions;
  #frame: Frame | null = null;
  #opener: Element | null = null;
  #closing = false;
  #lifted = false;

  constructor(options: DrawerOptions) {
    this.#o = options;
    this.dialog = el("dialog", "t-drawer") as HTMLDialogElement;
    this.dialog.setAttribute("aria-label", "Pages");
    this.dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      void this.close();
    });
    // A press on the dimmed app around it: the dialog itself is under the pointer only outside its box.
    this.dialog.addEventListener("click", (event) => {
      if (event.target !== this.dialog) return;
      const box = this.dialog.getBoundingClientRect();
      const { clientX: x, clientY: y } = event;
      if (x < box.left || x > box.right || y < box.top || y > box.bottom) void this.close();
    });
    options.desk?.addEventListener("change", () => this.#frame?.drawHead());
    document.body.append(this.dialog);
  }

  get isOpen(): boolean {
    return (this.dialog.open || this.#lifted) && !this.#closing;
  }

  /** The frame showing its pages, while it is open. */
  get frame(): Frame | null {
    return this.#frame;
  }

  /** Opens it on `stack` (the last is the page shown), or, already open, starts it again from there. */
  open(stack: PageRef[]) {
    if (this.#closing) {
      this.#closing = false;
      delete this.dialog.dataset.closing;
    }
    if (this.#frame && this.dialog.open) {
      this.#frame.reset(stack);
      return;
    }
    this.#frame = new Frame({ pages: this.#o.pages, stack, end: (f) => this.#tools(f), onMove: (f) => this.#o.onMove?.(f) });
    this.dialog.replaceChildren(this.#frame.element);
    this.#opener = document.activeElement;
    this.dialog.showModal();
    this.#frame.body.focus({ preventScroll: true });
    this.#o.onMove?.(this.#frame);
  }

  /** Draws the page showing again: after what is on it changed. */
  redraw() {
    this.#frame?.redraw();
  }

  /** Closes it once it has moved away, and gives the focus back to what opened it. `now`: without moving. */
  async close(now = false): Promise<void> {
    if (this.#lifted) {
      this.#lifted = false;
      this.#done();
      return;
    }
    if (!this.dialog.open || this.#closing) return;
    this.#closing = true;
    this.dialog.dataset.closing = "";
    if (!now) await animationsDone(this.dialog);
    if (!this.#closing) return;
    this.dialog.close();
    delete this.dialog.dataset.closing;
    this.#closing = false;
    this.#done();
  }

  #done() {
    this.#frame = null;
    this.dialog.replaceChildren();
    if (this.#opener instanceof HTMLElement && this.#opener.isConnected) this.#opener.focus({ preventScroll: true });
    this.#opener = null;
    this.#o.onClose?.();
  }

  /** What its head has after the title: on a wide screen, Pop out, or "In the grid" for a page already
   *  there; then Close. */
  #tools(frame: Frame): Node[] {
    const desk = this.#o.desk;
    const out: Node[] = [];
    const top = frame.top;
    if (desk?.isWide && top) {
      out.push(
        popOut(desk, frame, {
          size: 18,
          title: "Pop out beside the main page; drag it to choose where",
          shown: () => void this.close(),
          lift: () => this.#lift(),
          drop: (placed) => (placed ? void this.close(true) : this.#unlift()),
        }),
      );
    }
    const close = button("t-btn icon small quiet", "Close");
    close.append(icon("close", 18));
    close.addEventListener("click", () => void this.close());
    out.push(close);
    return out;
  }

  /** Out of the way while its page is dragged over the desk, but still open. */
  #lift() {
    this.#lifted = true;
    this.dialog.close();
  }

  #unlift() {
    if (!this.#lifted) return;
    this.#lifted = false;
    this.dialog.showModal();
  }
}

export type DeskOptions = {
  /** Where the grid goes: it fills it. */
  element: HTMLElement;
  pages: PageLookup;
  /** The app's main page: always there, never closed. */
  fixed: PageRef;
  /** Where the arrangement is kept in this browser: none, not kept. */
  key?: string;
  /** When there is room for more than the main page: a media query. */
  wide?: string;
  /** The narrowest a page in the grid gets, in CSS px. */
  min?: number;
};

/** What is dragged: a page in the grid by its id, or a stack that is not in it yet, which a press without a
 *  drag puts at `target` (at the right edge without one). */
type Carry = { id?: string; stack?: PageRef[]; target?: Target; title: string; icon?: PageIcon };
type Hooks = { lift?: () => void; drop?: (placed: boolean) => void };
type Arranging = { mode: "edit" | "drag"; carry: string | null; info: Carry | null; hooks: Hooks; p: { x: number; y: number } | null; drop: Hit | null };

/** The main page's id in the grid. */
const MAIN = "main";
const BOX: Box = { pad: 18, gap: 12, top: 52 };
const DRAG = 6;
const SIDE = { left: "left of", right: "right of", top: "above", bottom: "below" } as const;

/** The grid of pages beside the app's main page, on a wide screen. Sends "change" when its pages change. */
export class Desk extends EventTarget {
  readonly element: HTMLElement;
  #o: DeskOptions;
  #grid: Grid;
  #w: Weights = {};
  #frames = new Map<string, Frame>();
  #next = 1;
  #wide: MediaQueryList;
  #view: HTMLElement;
  #arr: Arranging | null = null;
  #press: { carry: Carry; hooks: Hooks; x: number; y: number; edit: boolean } | null = null;
  #arrangeButtons = new Set<HTMLButtonElement>();

  constructor(options: DeskOptions) {
    super();
    this.#o = options;
    this.element = options.element;
    this.element.classList.add("t-desk");
    this.#view = el("div", "t-desk-grid");
    this.element.replaceChildren(this.#view);
    this.#wide = matchMedia(options.wide ?? "(min-width: 820px)");
    this.#grid = { root: MAIN };
    this.#frames.set(MAIN, this.#frame(MAIN, [options.fixed]));
    this.#load();
    this.#wide.addEventListener("change", () => {
      if (this.#arr) this.#endArrange();
      this.layout();
      this.#changed();
    });
    window.addEventListener("pointermove", (e) => this.#move(e));
    window.addEventListener("pointerup", (e) => this.#up(e));
    window.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || !this.#arr) return;
      e.preventDefault();
      this.#letGo();
    });
    this.layout();
  }

  /** Whether there is room for pages beside the main one. */
  get isWide(): boolean {
    return this.#wide.matches;
  }

  /** How many pages are in the grid, the main one with them. */
  get count(): number {
    return leaves(this.#grid.root).length;
  }

  /** The pages it shows now, each the top of its stack: the main page alone on a phone. */
  get shown(): PageRef[] {
    if (!this.isWide) return [{ ...this.#o.fixed }];
    return leaves(this.#grid.root).flatMap((id) => {
      const top = this.#frames.get(id)?.top;
      return top ? [{ ...top }] : [];
    });
  }

  /** The id of a page in the grid showing `ref` now, or null. `except`: one page not to count, the one asking. */
  find(ref: PageRef, except?: string): string | null {
    for (const id of leaves(this.#grid.root)) if (id !== except && sameRef(this.#frames.get(id)?.top, ref)) return id;
    return null;
  }

  /** Puts a page (with the pages under it) in the grid: where `target` says, or at the right edge. */
  add(stack: PageRef[], target?: Target): string {
    const id = `p${this.#next++}`;
    this.#frames.set(id, this.#frame(id, stack));
    this.#grid = target ? place(this.#grid, id, target) : add(this.#grid, id);
    this.#settle();
    this.flash(id);
    return id;
  }

  /** Takes a page out of the grid. The main page stays. */
  close(id: string) {
    if (id === MAIN) return;
    this.#grid = remove(this.#grid, id);
    this.#frames.delete(id);
    delete this.#w[id];
    this.#settle();
  }

  /** Back to the main page alone. */
  reset() {
    for (const id of [...this.#frames.keys()]) if (id !== MAIN) this.#frames.delete(id);
    this.#grid = { root: MAIN };
    this.#w = {};
    this.#settle();
  }

  /** Points to a page in the grid, with a short ring around it. */
  flash(id: string) {
    const node = this.#frames.get(id)?.element;
    if (!node) return;
    node.classList.remove("t-flash");
    void node.offsetWidth;
    node.classList.add("t-flash");
  }

  /** Draws every page in the grid again, each where it was scrolled to. With `match`, only the pages it says
   *  yes to. */
  redraw(match?: (ref: PageRef) => boolean) {
    for (const id of leaves(this.#grid.root)) {
      const f = this.#frames.get(id);
      if (f && (!match || (f.top && match(f.top)))) f.redraw();
    }
  }

  /** A button that opens the arrange view; it hides itself when there is nothing to arrange. */
  arrangeButton(): HTMLButtonElement {
    const b = button("t-btn small t-desk-arrange", "Arrange the pages");
    b.append(icon("arrange", 16), text("span", "", "Arrange"));
    b.addEventListener("click", () => (this.#arr ? this.#endArrange() : this.arrange()));
    this.#arrangeButtons.add(b);
    b.hidden = !this.isWide || this.count < 2;
    return b;
  }

  /** Opens the arrange view: the pages as tiles, to drag about; Done closes it. */
  arrange() {
    if (!this.isWide) return;
    this.#arr = { mode: "edit", carry: null, info: null, hooks: {}, p: null, drop: null };
    this.element.classList.add("arranging");
    this.#drawArrange();
  }

  /** A press that becomes a drag once it moves: on a page's dots, or on a Pop out (with its stack). */
  press(event: PointerEvent, carry: Carry, hooks: Hooks = {}) {
    if (event.button !== 0 || !this.isWide) return;
    event.preventDefault();
    this.#press = { carry, hooks, x: event.clientX, y: event.clientY, edit: false };
  }

  /** Lays the grid out again from its tree: on a phone, the main page alone. With no other page, the main page
   *  is shown as on a phone (class "alone"): there is nothing to move or arrange. */
  layout() {
    const keep = this.#scrolls();
    const wide = this.isWide;
    this.element.classList.toggle("narrow", !wide);
    this.element.classList.toggle("alone", this.count < 2);
    if (!wide) {
      // Alone on a phone, the main page fills the grid, whatever share it has beside the others on a wide screen.
      const main = this.#frames.get(MAIN)!.element;
      main.style.flexGrow = "1";
      this.#view.replaceChildren(main);
    } else this.#view.replaceChildren(this.#node(this.#grid.root ?? MAIN));
    for (const f of this.#frames.values()) f.drawHead();
    keep();
    for (const b of this.#arrangeButtons) b.hidden = !wide || this.count < 2;
  }

  #frame(id: string, stack: PageRef[]): Frame {
    const frame = new Frame({
      pages: this.#o.pages,
      stack,
      start: (f) => {
        if (!this.isWide) return [];
        const grip = button("t-btn icon small quiet t-frame-grip", `Move ${f.view?.title ?? "this page"}`);
        grip.title = "Drag to move";
        grip.append(icon("grip", 16));
        grip.addEventListener("pointerdown", (e) => this.press(e, { id, title: f.view?.title ?? "", icon: f.view?.icon }));
        return [grip];
      },
      end: (f) => {
        const out: Node[] = [];
        // A page opened inside this one pops out into a column of its own beside it, and this one goes back.
        if (this.isWide && f.stack.length > 1) {
          out.push(
            popOut(this, f, {
              self: id,
              size: 16,
              target: { kind: "side", at: { leaf: id }, side: "right" },
              title: "Pop out beside this page; drag it to choose where",
              drop: (placed) => placed && f.back(),
            }),
          );
        }
        if (id !== MAIN) {
          const close = button("t-btn icon small quiet", "Close");
          close.append(icon("close", 16));
          close.addEventListener("click", () => this.close(id));
          out.push(close);
        }
        return out;
      },
      onMove: (f) => {
        // What the other heads offer (Pop out, or "In the grid") depends on what this one shows.
        for (const other of this.#frames.values()) if (other !== f) other.drawHead();
        this.#save();
        this.#changed();
      },
    });
    frame.element.dataset.page = id;
    return frame;
  }

  #node(n: GridNode): HTMLElement {
    if (!isSplit(n)) {
      const node = this.#frames.get(n)!.element;
      node.style.flexGrow = String(share(this.#grid.root, this.#w, n));
      node.dataset.key = n;
      return node;
    }
    const split = el("div", `t-desk-split t-desk-${n.dir}`);
    split.dataset.key = n.id;
    split.style.flexGrow = String(share(this.#grid.root, this.#w, n.id));
    n.items.forEach((c, i) => {
      if (i) split.append(this.#gap(n.dir));
      split.append(this.#node(c));
    });
    return split;
  }

  /** The gap between two neighbours: dragged to share the room between them, double-clicked to share it equally. */
  #gap(dir: "row" | "col"): HTMLElement {
    const gap = el("div", "t-desk-gap");
    gap.setAttribute("role", "separator");
    gap.setAttribute("aria-orientation", dir === "row" ? "vertical" : "horizontal");
    gap.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      const a = gap.previousElementSibling as HTMLElement;
      const b = gap.nextElementSibling as HTMLElement;
      const row = dir === "row";
      const ra = a.getBoundingClientRect();
      const rb = b.getBoundingClientRect();
      const px: [number, number] = row ? [ra.width, rb.width] : [ra.height, rb.height];
      const w0: [number, number] = [this.#w[a.dataset.key!] ?? 1, this.#w[b.dataset.key!] ?? 1];
      const start = row ? event.clientX : event.clientY;
      const min = Math.min(row ? (this.#o.min ?? 320) : 140, (px[0] + px[1]) / 2 - 1);
      gap.setPointerCapture(event.pointerId);
      gap.classList.add("on");
      const move = (e: PointerEvent) => {
        const [x, y] = resize(px, w0, (row ? e.clientX : e.clientY) - start, min);
        this.#w[a.dataset.key!] = x;
        this.#w[b.dataset.key!] = y;
        a.style.flexGrow = String(x);
        b.style.flexGrow = String(y);
      };
      const up = () => {
        gap.classList.remove("on");
        gap.removeEventListener("pointermove", move);
        gap.removeEventListener("pointerup", up);
        gap.removeEventListener("pointercancel", up);
        this.#save();
      };
      gap.addEventListener("pointermove", move);
      gap.addEventListener("pointerup", up);
      gap.addEventListener("pointercancel", up);
    });
    gap.addEventListener("dblclick", () => {
      const a = gap.previousElementSibling as HTMLElement;
      const b = gap.nextElementSibling as HTMLElement;
      const even = ((this.#w[a.dataset.key!] ?? 1) + (this.#w[b.dataset.key!] ?? 1)) / 2;
      this.#w[a.dataset.key!] = even;
      this.#w[b.dataset.key!] = even;
      a.style.flexGrow = b.style.flexGrow = String(even);
      this.#save();
    });
    return gap;
  }

  /** Keeps where each page and its scrolling parts (marked t-keep-scroll) were scrolled to, across a layout
   *  that moves them; gives back what puts them there again. */
  #scrolls(): () => void {
    const kept: [Element, number][] = [];
    for (const node of this.element.querySelectorAll(".t-frame-body, .t-keep-scroll")) kept.push([node, node.scrollTop]);
    return () => {
      for (const [node, top] of kept) node.scrollTop = top;
    };
  }

  #settle() {
    this.layout();
    this.#save();
    this.#changed();
  }

  #changed() {
    this.dispatchEvent(new Event("change"));
  }

  #save() {
    if (!this.#o.key) return;
    const stacks: Record<string, PageRef[]> = {};
    for (const id of leaves(this.#grid.root)) if (id !== MAIN) stacks[id] = this.#frames.get(id)!.stack;
    try {
      localStorage.setItem(this.#o.key, JSON.stringify({ root: this.#grid.root, w: this.#w, stacks, next: this.#next }));
    } catch {
      // No storage: kept until the page is loaded again.
    }
  }

  #load() {
    if (!this.#o.key) return;
    let kept: { root?: unknown; w?: unknown; stacks?: unknown; next?: unknown } | null = null;
    try {
      kept = JSON.parse(localStorage.getItem(this.#o.key) ?? "null");
    } catch {
      return;
    }
    if (!kept || typeof kept !== "object") return;
    const stacks = kept.stacks && typeof kept.stacks === "object" ? (kept.stacks as Record<string, unknown>) : {};
    const good = (s: unknown): s is PageRef[] => Array.isArray(s) && s.length > 0 && s.every((r) => r && typeof r === "object" && typeof (r as PageRef).kind === "string");
    let grid: Grid = { root: normalize(kept.root) };
    // Only pages whose stack was kept, and the main page always.
    grid = { root: (function keep(n: GridNode | null): GridNode | null {
      if (!n) return null;
      if (!isSplit(n)) return n === MAIN || good(stacks[n]) ? n : null;
      return { ...n, items: n.items.map(keep).filter((c): c is GridNode => !!c) };
    })(grid.root) };
    grid = { root: normalize(grid.root) };
    if (!leaves(grid.root).includes(MAIN)) grid = add(grid, MAIN);
    for (const id of leaves(grid.root)) if (id !== MAIN) this.#frames.set(id, this.#frame(id, stacks[id] as PageRef[]));
    this.#grid = grid;
    if (kept.w && typeof kept.w === "object") for (const [k, v] of Object.entries(kept.w)) if (typeof v === "number" && v > 0) this.#w[k] = v;
    const next = Number(kept.next);
    const most = leaves(grid.root).reduce((m, id) => Math.max(m, Number(/^p(\d+)$/.exec(id)?.[1] ?? 0)), 0);
    this.#next = Math.max(Number.isFinite(next) ? next : 1, most + 1);
  }

  // --- arranging, as Black Sun's arrange view: tiles, the parts of the one under the pointer, and the landing ---

  #title(id: string): string {
    const f = this.#frames.get(id);
    return f ? (f.view?.title ?? "") : (this.#arr?.info?.title ?? "");
  }

  #icon(id: string): PageIcon | undefined {
    const f = this.#frames.get(id);
    return f ? f.view?.icon : this.#arr?.info?.icon;
  }

  #at(e: PointerEvent): { x: number; y: number } {
    const r = this.element.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  #move(e: PointerEvent) {
    const pr = this.#press;
    if (pr && Math.hypot(e.clientX - pr.x, e.clientY - pr.y) > DRAG) {
      this.#press = null;
      // A page from the drawer gets its id now; it is made only if it is dropped.
      const carry = pr.carry.id ?? `p${this.#next}`;
      if (this.#arr) Object.assign(this.#arr, { carry, info: pr.carry, hooks: pr.hooks });
      else this.#arr = { mode: "drag", carry, info: pr.carry, hooks: pr.hooks, p: null, drop: null };
      this.element.classList.add("arranging");
      pr.hooks.lift?.();
    }
    if (!this.#arr?.carry) return;
    this.#arr.p = this.#at(e);
    this.#drawArrange();
  }

  #up(e: PointerEvent) {
    const pr = this.#press;
    this.#press = null;
    // A press on Pop out that never moved: the page goes where its Pop out says, or at the right edge.
    if (pr && pr.carry.stack && !pr.edit) {
      this.add(pr.carry.stack, pr.carry.target);
      pr.hooks.drop?.(true);
      return;
    }
    const arr = this.#arr;
    if (!arr?.carry) return;
    arr.p = this.#at(e);
    this.#drawArrange();
    const { drop, carry, info, hooks, mode } = arr;
    if (mode === "drag") this.#endArrange(false);
    else Object.assign(arr, { carry: null, info: null, hooks: {}, p: null, drop: null });
    if (drop) {
      if (info?.stack) this.add(info.stack, drop.target);
      else {
        this.#grid = place(this.#grid, carry, drop.target);
        this.#settle();
        this.flash(carry);
      }
    }
    hooks.drop?.(!!drop);
    if (this.#arr) this.#drawArrange();
  }

  #letGo() {
    const arr = this.#arr!;
    const hooks = arr.hooks;
    if (arr.mode === "drag") this.#endArrange();
    else {
      Object.assign(arr, { carry: null, info: null, hooks: {}, p: null, drop: null });
      this.#drawArrange();
    }
    hooks.drop?.(false);
  }

  #endArrange(again = true) {
    this.#arr = null;
    this.element.classList.remove("arranging");
    this.element.querySelector(":scope > .t-arrange")?.remove();
    if (again) this.layout();
  }

  #drawArrange() {
    const arr = this.#arr!;
    let view = this.element.querySelector<HTMLElement>(":scope > .t-arrange");
    if (!view) {
      view = el("div", "t-arrange");
      view.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 || this.#arr?.carry) return;
        const p = this.#at(e);
        const tile = this.#geo().tiles.find((t) => inside(t, p));
        if (!tile) return;
        e.preventDefault();
        this.#press = { carry: { id: tile.page, title: this.#title(tile.page), icon: this.#icon(tile.page) }, hooks: {}, x: e.clientX, y: e.clientY, edit: true };
      });
      this.element.append(view);
    }
    const geo = this.#geo();
    const { carry, p } = arr;
    const drop = carry && p ? hit(geo, p, carry, this.#grid) : null;
    arr.drop = drop;
    const offer = carry && p ? zones(geo, p, carry, this.#grid) : null;
    const is = (t: Target) => !!drop && JSON.stringify(t) === JSON.stringify(drop.target);
    const choices = offer ? [...Object.values(offer.sides).flat(), ...(offer.swap ? [offer.swap] : [])] : [];
    const r = this.element.getBoundingClientRect();
    const land = drop && carry ? landing(this.#grid, carry, drop.target, this.#w, r.width, r.height, BOX) : null;
    const name = carry ? this.#title(carry) : "";
    const what = !drop
      ? null
      : drop.target.kind === "new"
        ? "Drop it here"
        : drop.target.kind === "swap"
          ? `Swap with ${this.#title(drop.target.at)}`
          : `Goes ${SIDE[drop.side!]} ${"leaf" in drop.target.at ? this.#title(drop.target.at.leaf) : drop.whole ? "everything" : `these ${drop.count}`}`;
    const hint = carry ? (what ?? `Drop ${name} on a page's edge to put it beside; closer to the edge spans more; the middle swaps`) : "Drag a page to move it";
    const line = el("div", "t-arrange-line");
    line.append(icon("arrange", 16), text("b", "", "Arrange"), text("span", "t-arrange-hint", hint));
    if (carry) {
      const cancel = button("t-btn small quiet", "Cancel");
      cancel.textContent = "Cancel";
      cancel.addEventListener("pointerdown", (e) => e.stopPropagation());
      cancel.addEventListener("click", () => this.#letGo());
      line.append(cancel);
    }
    if (arr.mode === "edit") {
      const done = button("t-btn small primary", "Done");
      done.textContent = "Done";
      done.addEventListener("pointerdown", (e) => e.stopPropagation());
      done.addEventListener("click", () => this.#endArrange());
      line.append(done);
    }
    const parts: Node[] = [line];
    for (const t of geo.tiles) {
      const tile = box(t, "t-arrange-tile");
      if (t.page === carry) tile.classList.add("lifted");
      const head = el("div", "t-arrange-name");
      const ic = this.#icon(t.page);
      if (ic) head.append(pageIcon(ic, 16));
      head.append(text("span", "", this.#title(t.page)));
      tile.append(head);
      parts.push(tile);
    }
    for (const c of choices) {
      const z = box(c.zone, "t-arrange-zone");
      if (is(c.target)) z.classList.add("on");
      parts.push(z);
    }
    if (land) {
      const l = box(land, "t-arrange-land");
      l.append(text("span", "", name));
      parts.push(l);
    }
    if (carry && p) {
      const ghost = el("div", "t-arrange-ghost");
      ghost.style.left = `${p.x + 12}px`;
      ghost.style.top = `${p.y + 10}px`;
      const ic = this.#icon(carry);
      if (ic) ghost.append(pageIcon(ic, 16));
      ghost.append(text("span", "", name));
      parts.push(ghost);
    }
    view.replaceChildren(...parts);
  }

  #geo() {
    const r = this.element.getBoundingClientRect();
    return geometry(this.#grid.root, this.#w, r.width, r.height, BOX);
  }
}

type PopOptions = {
  /** The page in the grid the frame is, when it is one: it is not counted as the page shown elsewhere. */
  self?: string;
  size: number;
  /** Where a press puts the page: at the right edge without one. */
  target?: Target;
  title: string;
  /** After "In the grid" pointed to the page. */
  shown?: () => void;
  lift?: () => void;
  /** After a press or a drag ended: whether the page went into the grid. */
  drop: (placed: boolean) => void;
};

/** Pop out for the page a frame shows: pressed, the page (with the pages under it, so Back still works) goes
 *  into the desk where `target` says; dragged, it lands where it is dropped. A page the grid shows already is not
 *  popped out twice: "In the grid" points to it instead. */
function popOut(desk: Desk, frame: Frame, o: PopOptions): Node {
  const there = frame.top ? desk.find(frame.top, o.self) : null;
  if (there) {
    const show = button("t-chip t-frame-there", "Show it in the grid");
    show.textContent = "In the grid";
    show.addEventListener("click", () => {
      desk.flash(there);
      o.shown?.();
    });
    return show;
  }
  const pop = button("t-btn icon small quiet t-frame-pop", "Pop out");
  pop.title = o.title;
  pop.append(icon("pop-out", o.size));
  pop.addEventListener("pointerdown", (event) => {
    const view = frame.view;
    desk.press(event, { stack: frame.stack, target: o.target, title: view?.title ?? "", icon: view?.icon }, { lift: o.lift, drop: o.drop });
  });
  // From the keyboard: where a press puts it.
  pop.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    desk.add(frame.stack, o.target);
    o.drop(true);
  });
  return pop;
}

function box(r: Rect, cls: string): HTMLElement {
  const node = el("div", cls);
  node.style.left = `${r.x}px`;
  node.style.top = `${r.y}px`;
  node.style.width = `${r.w}px`;
  node.style.height = `${r.h}px`;
  return node;
}

/** Waits for what is moving on `node` to finish: at once when nothing moves (motion off), and never longer than
 *  the slowest of its durations. */
function animationsDone(node: HTMLElement): Promise<void> {
  const style = getComputedStyle(node);
  const longest = Math.max(0, ...style.animationDuration.split(",").map(seconds)) * 1000;
  if (style.animationName === "none" || longest === 0) return Promise.resolve();
  return new Promise((done) => {
    const timer = setTimeout(done, longest + 50);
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

function text(tag: string, cls: string, words: string): HTMLElement {
  const node = el(tag, cls);
  node.textContent = words;
  return node;
}

function button(cls: string, label: string): HTMLButtonElement {
  const b = el("button", cls) as HTMLButtonElement;
  b.type = "button";
  b.setAttribute("aria-label", label);
  return b;
}
