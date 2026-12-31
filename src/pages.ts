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
 *  A page may say its class (PageView.class): the sort of thing it is, as a list of tasks and one task are both
 *  Tasks. A class has one place. Popped out, its pages are in the grid and nowhere else: whatever opens one of
 *  them (a row in the drawer, a row on another page, desk.show()) shows it in that page of the grid, which is
 *  pointed to with a ring, and never a second time. A page of the grid holds the class it started with. A page
 *  of another class opened from it goes to its own class's page in the grid; when it has none, into the drawer,
 *  or, for an app that sets desk.elsewhere to null, it opens in place, and Pop out in the head then gives it a
 *  page of its own beside this one. Pages with no class are as before:
 *  each opens where it is asked to, and the same page can be in the drawer and the grid.
 *
 *  The drawer comes in from the left on a wide screen and rises from the bottom on a phone. On a wide screen
 *  its head has Pop out: pressed, the page (with the pages under it, so Back still works) goes into the desk as
 *  a column at the right; dragged, it lands where it is dropped. A page in the desk with a page of no class
 *  opened inside it has Pop out too: that page goes into a column beside it, and the one it came from goes back a
 *  page. Every page's head ends with the same three: Maximize, Pop out (in the drawer) or Pop back in (in the
 *  desk: the page leaves the grid and opens in the drawer, with its pages), and Close. Maximized, a page is
 *  shown alone, centred over the window, until Escape, the button again or a press beside it; nothing of the
 *  arrangement changes. It starts at the size its page asks for (PageView.size: a width that reads well for a
 *  text, a box around a picture), is dragged by its edges, and fills the window from the button beside
 *  Maximize or a double-click on its head; a size the person chose is kept (desk.sizes), so the next page of
 *  its kind opens as that one was left, until Fit in the head forgets it. The main page has Maximize alone. The desk
 *  is a grid of pages: rows and columns nested as deep as wanted, gaps dragged to resize, pages moved by the
 *  dots in their heads in the arrange view (grid.ts), and closed. Its fixed page, the app's main one, is always
 *  there and has no Close; on a phone it is the only page shown, without a head. A page shown in two places
 *  draws from the same data in both, so the app redraws both when that data changes (desk.redraw(),
 *  drawer.redraw()).
 *
 *  A page may give buttons of its own (PageView.buttons), which stand in its head before those three.
 *
 *  A page there to be glanced at (a few meters, a small graph) may have a compact version (PageView.compact). In
 *  the grid its head then has a button that makes it compact: only as high as what is on it, while the pages
 *  above and below it get the rest. Its head is out of sight, and comes over the page when the pointer is on the
 *  page or the keyboard's focus is in it; on a touch screen a small handle brings it. Maximized, in the drawer
 *  and on a phone the page is always full.
 *
 *  Pages are drawn from nodes, never from markup. */

import { icon } from "./icon.ts";
import { buttonsInUse, pageButtons, useAgain, type PageButton } from "./page-buttons.ts";
import { classOf, classTail, firstClass, stackClass } from "./page-class.ts";
import { pageIcon, type PageIcon } from "./page-icon.ts";
import { chosen, fitOf, keepSize, keptUnder, pulled, sizesOf, type Edge, type Fit, type Kept, type PageSize, type Size, type Sizes } from "./fit.ts";
import { add, alike, geometry, hit, inside, isSplit, landing, least, leaves, nodeKey, normalize, place, remove, resize, share, snap, SNAP, snug, weigh, zones, type Box, type Choice, type Grid, type GridNode, type Hit, type Rect, type Target, type Weights } from "./grid.ts";

export type PageRef = { kind: string; about?: string };

export type { PageButton, PageIcon };

export type PageView = {
  title: string;
  icon?: PageIcon;
  /** Buttons of the app's own, in the page's head wherever the page has one: after the title and before
   *  Maximize, Pop out and Close, with a thin line between. Where the head is narrow, the ones marked `keep`
   *  stay in sight and the others go under three dots. Read each time the head is drawn. */
  buttons?: PageButton[];
  /** What is on the page: called when it is shown and again by redraw(). `frame` is where it is, for
   *  frame.push() from a row on it. A page may give the same nodes each time (an app's main page, which
   *  keeps its own state, or a page with a frame of its own that must not load again): when redraw() gets
   *  the nodes the page shows already, they are left where they are. */
  draw: (frame: Frame) => Node | Node[];
  /** What is on the page when it is compact, for a page that has such a version: a few lines, said without the
   *  title, which is out of sight. Only a page with this can be made compact, in the grid. */
  compact?: (frame: Frame) => Node | Node[];
  /** The page fills the room under the head, wherever it is shown, and scrolls only what it chooses: for a
   *  chat, say, whose list scrolls above a box that stays at the bottom. Without it the whole page scrolls. */
  fill?: boolean;
  /** The sort of thing the page is (a list of tasks and one task: "tasks"). A class is shown in one place: see
   *  the top of this file. Without one, the page is of no class. */
  class?: string;
  /** How high it sits among the pages of a desk on a wide screen, so that sorts of pages are told apart by their
   *  shade: "desk" is part of the desk itself, with no card round it (an app's main page, say), "card" a card
   *  just over the desk, "raised" a lighter card with a shadow. Without one, the page looks as it always did. */
  ground?: "desk" | "card" | "raised";
  /** The size it would like when it is shown alone (Maximize): see PageSize. Without one, a moderate width and
   *  the window's height. Read each time the page is drawn, so a page may say it once it knows (a picture, when
   *  it has loaded). */
  size?: PageSize;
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
  /** How large the icons of the page's own buttons are, in px, to match those of `end`: 18 without one. */
  iconSize?: number;
  /** Told after it moved to another page. */
  onMove?: (frame: Frame) => void;
  /** Told each time the page showing is drawn, the first time too. */
  onShow?: (frame: Frame) => void;
  /** Asked before push() opens a page here: true when it showed the page somewhere else, so it is not opened here. */
  route?: (ref: PageRef, frame: Frame) => boolean;
  /** Whether the page showing is drawn compact, when it has a compact version. */
  compact?: (frame: Frame) => boolean;
};

/** A stack of pages shown in one box: a head with Back (named for the page before), the title and the
 *  buttons its place gives it, and the page under it. */
export class Frame {
  readonly element: HTMLElement;
  readonly head: HTMLElement;
  readonly body: HTMLElement;
  #o: FrameOptions;
  #stack: Entry[];
  /** The page whose buttons the head shows. */
  #ownOf: PageRef | undefined;
  /** Whether it shows the page's compact version. */
  #small = false;
  /** What brings the head of a compact page where nothing can be pointed at. */
  #handle: HTMLElement;

  constructor(options: FrameOptions) {
    this.#o = options;
    this.#handle = button("t-frame-handle", "Show the title and the buttons");
    this.#handle.addEventListener("click", () => this.element.classList.add("headed"));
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

  /** The pages that leave with the one showing when it pops out: those of its class (see classTail()). */
  get tail(): PageRef[] {
    return classTail(this.#o.pages, this.stack);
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

  /** The class of what it shows: that of the last of its pages that has a class, or null. */
  get class(): string | null {
    return stackClass(this.#o.pages, this.stack);
  }

  /** The class it holds: the one it started with (its first page that has a class), or null. */
  get held(): string | null {
    return firstClass(this.#o.pages, this.stack);
  }

  /** Back by `count` pages at once, to the page under them as it was left. */
  backBy(count: number) {
    const n = Math.min(Math.floor(count), this.#stack.length - 1);
    if (n < 1) return;
    this.#stack.length -= n;
    this.#show("back");
    this.#o.onMove?.(this);
  }

  /** Opens `ref` on top of the page showing; Back returns to that one as it was. A page whose class has its
   *  place somewhere else is shown there instead. */
  push(ref: PageRef) {
    if (this.#o.route?.(ref, this)) return;
    this.show(ref);
  }

  /** Opens `ref` on top of the page showing, here, whatever its class. */
  show(ref: PageRef) {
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

  /** Back to `ref`, a page under the one showing, as it was left: true when it is one. */
  backTo(ref: PageRef): boolean {
    const at = this.#stack.findLastIndex((e, i) => i < this.#stack.length - 1 && sameRef(e.ref, ref));
    if (at < 0) return false;
    this.#stack.length = at + 1;
    this.#show("back");
    this.#o.onMove?.(this);
    return true;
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

  /** Draws the page showing again if it is to be compact and is not, or the other way round. */
  recompact() {
    if (this.#toBeSmall(this.view) !== this.#small) this.redraw();
  }

  #toBeSmall(view: PageView | null): boolean {
    return !!view?.compact && !!this.#o.compact?.(this);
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
    const own = view?.buttons?.length ? pageButtons(this, view.buttons, this.#o.iconSize ?? 18) : null;
    if (own) parts.push(own);
    const end = (this.#o.end?.(this) ?? []).filter((n) => !!n);
    if (own && end.length) parts.push(el("span", "t-frame-rule"));
    parts.push(...end);
    // Drawn again under the person's hand (what is on the page changed, say), its menu stays open and the focus
    // where it was. Not when another page is showing now.
    const inUse = sameRef(this.#ownOf, this.top) ? buttonsInUse(this.head) : null;
    this.head.replaceChildren(...parts);
    this.head.classList.toggle("deep", Boolean(before));
    this.head.classList.toggle("own", Boolean(own));
    if (own && inUse) useAgain(own, inUse);
    this.#ownOf = this.top;
  }

  #keepScroll() {
    const top = this.#stack.at(-1);
    // A compact page does not scroll: the place the full one was at is kept.
    if (top && !this.#small) top.scroll = this.body.scrollTop;
  }

  #show(how: "on" | "back" | "fade" | null) {
    this.drawHead();
    const top = this.#stack.at(-1);
    const view = this.view;
    const small = this.#toBeSmall(view);
    if (small !== this.#small) {
      this.#small = small;
      this.element.classList.toggle("compact", small);
      this.element.classList.remove("headed");
      if (small) this.element.append(this.#handle);
      else this.#handle.remove();
    }
    this.element.classList.toggle("fill", Boolean(view?.fill) && !small);
    if (view?.ground) this.element.dataset.ground = view.ground;
    else delete this.element.dataset.ground;
    this.#o.onShow?.(this);
    const got = view ? (small ? view.compact!(this) : view.draw(this)) : [text("p", "t-frame-gone", "This is no longer here.")];
    const nodes = Array.isArray(got) ? got : [got];
    // Drawn again with the very nodes it shows: nothing is moved, so what is in them (a frame, a video, the
    // place a list is scrolled to) stays as it is.
    const shown = this.body.firstElementChild;
    if (how === null && shown && nodes.length === shown.childNodes.length && nodes.every((n, i) => n === shown.childNodes[i])) return;
    const page = el("div", "t-frame-page");
    page.append(...nodes);
    if (how) page.dataset.slide = how;
    this.body.replaceChildren(page);
    this.body.scrollTop = small ? 0 : (top?.scroll ?? 0);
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
  #alone: Alone | null = null;

  constructor(options: DrawerOptions) {
    this.#o = options;
    this.dialog = el("dialog", "t-drawer") as HTMLDialogElement;
    this.dialog.setAttribute("aria-label", "Pages");
    this.dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      // Escape puts a maximized drawer back to its size first, as it does a maximized page of the grid.
      if (this.maximized) this.maximize(false);
      else void this.close();
    });
    // A press on the dimmed app around it: the dialog itself is under the pointer only outside its box.
    this.dialog.addEventListener("click", (event) => {
      if (event.target !== this.dialog) return;
      const box = this.dialog.getBoundingClientRect();
      const { clientX: x, clientY: y } = event;
      if (x < box.left || x > box.right || y < box.top || y > box.bottom) void this.close();
    });
    options.desk?.addEventListener("change", () => {
      // No longer a wide screen: the drawer rises from the bottom, at its own size.
      if (!options.desk?.isWide) this.#unmax();
      this.#frame?.drawHead();
    });
    // A page opened in the grid whose class has no page there, and is not that of the page it was opened from.
    if (options.desk) options.desk.elsewhere = (ref) => this.open([ref]);
    // Pop back in, on a page of the grid: its pages open here.
    if (options.desk) options.desk.dock = (stack) => this.open(stack);
    document.body.append(this.dialog);
  }

  get isOpen(): boolean {
    return (this.dialog.open || this.#lifted) && !this.#closing;
  }

  /** Whether its page is shown over the whole window. */
  get maximized(): boolean {
    return this.dialog.classList.contains("max");
  }

  /** Shows its page alone, centred over the window at the size it asks for, or (`on` false) at the drawer's
   *  own size again. On a wide screen only; closing it ends it. */
  maximize(on = true) {
    const desk = this.#o.desk;
    if (on && !(desk?.isWide && this.isOpen)) return;
    this.#unmax();
    if (on && desk) {
      this.dialog.classList.add("max");
      this.#alone = new Alone(desk, this.dialog, () => this.#frame);
      this.#alone.start();
    }
    this.#frame?.drawHead();
    this.#frame?.head.querySelector<HTMLElement>(".t-frame-max")?.focus({ preventScroll: true });
  }

  #unmax() {
    this.#alone?.stop();
    this.#alone = null;
    this.dialog.classList.remove("max");
  }

  /** The frame showing its pages, while it is open. */
  get frame(): Frame | null {
    return this.#frame;
  }

  /** Opens it on `stack` (the last is the page shown), or, already open, starts it again from there. A page
   *  whose class is popped out is shown there instead, and the drawer is closed. */
  open(stack: PageRef[]) {
    const top = stack.at(-1);
    if (top && this.#o.desk?.show(top)) {
      void this.close();
      return;
    }
    if (this.#closing) {
      this.#closing = false;
      delete this.dialog.dataset.closing;
    }
    if (this.#frame && this.dialog.open) {
      this.#frame.reset(stack);
      return;
    }
    this.#frame = new Frame({
      pages: this.#o.pages,
      stack,
      end: (f) => this.#tools(f),
      onMove: (f) => this.#o.onMove?.(f),
      onShow: () => this.#alone?.fit(),
      // A row for a page whose class is popped out: that page of the grid is pointed to, and the drawer closes.
      route: (ref) => {
        if (!this.#o.desk?.show(ref)) return false;
        void this.close();
        return true;
      },
    });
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
    this.#unmax();
    this.#frame = null;
    this.dialog.replaceChildren();
    if (this.#opener instanceof HTMLElement && this.#opener.isConnected) this.#opener.focus({ preventScroll: true });
    this.#opener = null;
    this.#o.onClose?.();
  }

  /** What its head has after the title: on a wide screen, Maximize, then Pop out, or "In the grid" for a page
   *  already there; then Close. */
  #tools(frame: Frame): Node[] {
    const desk = this.#o.desk;
    const out: Node[] = [];
    const top = frame.top;
    if (desk?.isWide && top) {
      out.push(...(this.#alone?.tools(18) ?? []));
      out.push(maxButton(this.maximized, 18, () => this.maximize(!this.maximized)));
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
  /** The narrowest a page in the grid gets, in CSS px, laid out or resized: 320 when the app says nothing. Less
   *  suits pages that are short menus and lists. */
  min?: number;
};

/** A desk's arrangement, as desk.arrangement gives it and desk.arrangeAs() takes it: the tree of pages (the
 *  main page is "main"), how big each page and split is beside its neighbours, each page's pages, and which
 *  pages are compact (left out when none is, and in an arrangement kept from before there were any). */
export type Arrangement = { root: GridNode | null; w: Weights; stacks: Record<string, PageRef[]>; next: number; compact?: string[] };

/** What is dragged: a page in the grid by its id, or a stack that is not in it yet, which a press without a
 *  drag puts at `target` (at the right edge without one). */
type Carry = { id?: string; stack?: PageRef[]; target?: Target; title: string; icon?: PageIcon };
type Hooks = { lift?: () => void; drop?: (placed: boolean) => void };
type Arranging = { mode: "edit" | "drag"; carry: string | null; info: Carry | null; hooks: Hooks; p: { x: number; y: number } | null; drop: Hit | null };

/** The main page's id in the grid. */
const MAIN = "main";
const BOX: Box = { pad: 18, gap: 12, top: 52 };
const DRAG = 6;
/** A share as the styles take it: large, so that a few small shares beside a compact page still take all the
 *  room there is (shares that add up to less than 1 leave the rest empty). */
const grow = (w: number) => String(w * 1000);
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
  #max: string | null = null;
  #alone: Alone | null = null;
  #alones = new Set<Alone>();
  #sizes: Sizes = {};
  /** The splits drawn now, by their ids. */
  #splits = new Map<string, HTMLElement>();
  /** The pages the person made compact, by their ids: also while they are not drawn so (maximized, on a phone). */
  #compact = new Set<string>();
  /** How high the compact pages are now, in px, and the boxes that are watched for it. */
  #heights = new Map<string, number>();
  #watched = new Map<Element, string>();
  #watcher = new ResizeObserver((seen) => {
    let changed = false;
    for (const { target } of seen) {
      const id = this.#watched.get(target);
      const high = target.getBoundingClientRect().height;
      if (id === undefined || !high || !target.classList.contains("compact") || this.#heights.get(id) === high) continue;
      this.#heights.set(id, high);
      changed = true;
    }
    if (changed) this.#share();
  });
  #scrim: HTMLElement;
  #hole: HTMLElement;
  /** Where a page goes that was opened in the grid, is of another class than the page it was opened from, and
   *  has no page of its class in the grid: the drawer sets it, to open the page itself. An app that sets it to
   *  null has such a page open in place, where Pop out in the head gives it a page of its own. */
  elsewhere: ((ref: PageRef) => void) | null = null;
  /** Where a page goes that pops back in from the grid, with the pages under it: the drawer sets it, to open
   *  them itself; an app may set its own (to put its menu under them, say). Without one, no page has Pop back in. */
  dock: ((stack: PageRef[]) => void) | null = null;

  constructor(options: DeskOptions) {
    super();
    this.#o = options;
    this.element = options.element;
    this.element.classList.add("t-desk");
    // The styles hold every page, every split and the hole to it, and a dragged gap reads it from them.
    if (options.min !== undefined) this.element.style.setProperty("--page-min-w", `${options.min}px`);
    this.#view = el("div", "t-desk-grid");
    // Under a maximized page: the rest of the window, dimmed; and in the grid, the room the page left.
    this.#scrim = el("div", "t-desk-scrim");
    this.#scrim.addEventListener("click", () => this.restore());
    this.#hole = el("div", "t-desk-hole");
    this.element.replaceChildren(this.#view, this.#scrim);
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
    // A head that a compact page's handle brought goes with a press anywhere else.
    window.addEventListener("pointerdown", (e) => {
      for (const { element } of this.#frames.values()) if (!element.contains(e.target as Node)) element.classList.remove("headed");
    });
    window.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (this.#arr) {
        e.preventDefault();
        this.#letGo();
      } else if (this.#max && !document.querySelector("dialog[open], .t-menu:popover-open")) {
        // Escape closes what is open over the maximized page first.
        e.preventDefault();
        this.restore();
      }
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

  /** The id of the page in the grid that holds the pages of class `cls`, or null. */
  holder(cls: string): string | null {
    for (const id of leaves(this.#grid.root)) if (this.#frames.get(id)?.held === cls) return id;
    return null;
  }

  /** Shows `ref` in the page of the grid that holds its class, and points to it: true when there is one (on a
   *  wide screen), and the page is then to be opened nowhere else. A page it shows already is left as it is; one
   *  under what it shows is gone back to; any other opens on top, with Back. */
  show(ref: PageRef): boolean {
    if (!this.isWide) return false;
    const cls = classOf(this.#o.pages, ref);
    const id = cls === null ? null : this.holder(cls);
    const frame = id === null ? null : this.#frames.get(id);
    if (!id || !frame) return false;
    if (this.#max !== id) this.restore();
    if (!sameRef(frame.top, ref) && !frame.backTo(ref)) frame.show(ref);
    this.flash(id);
    return true;
  }

  /** Puts a page (with the pages under it) in the grid: where `target` says, or at the right edge. A page whose
   *  class is in the grid already is shown there instead. */
  add(stack: PageRef[], target?: Target): string {
    const cls = firstClass(this.#o.pages, stack);
    const held = cls === null ? null : this.holder(cls);
    const top = stack.at(-1);
    if (held && top) {
      if (this.isWide) this.show(top);
      return held;
    }
    this.restore();
    const id = `p${this.#next++}`;
    this.#frames.set(id, this.#frame(id, stack));
    this.#w = weigh(this.#grid, id, target, this.#w);
    this.#grid = target ? place(this.#grid, id, target) : add(this.#grid, id);
    this.#settle();
    this.flash(id);
    return id;
  }

  /** Pop back in: takes a page out of the grid and opens it where pages are opened from (the drawer), with the
   *  pages under it, so Back still works there. */
  popIn(id: string) {
    const stack = this.#frames.get(id)?.stack;
    if (id === MAIN || !stack || !this.dock) return;
    this.close(id);
    this.dock(stack);
  }

  /** Takes a page out of the grid. The main page stays. */
  close(id: string) {
    if (id === MAIN) return;
    if (this.#max === id) this.restore();
    this.#grid = remove(this.#grid, id);
    this.#frames.delete(id);
    delete this.#w[id];
    this.#compact.delete(id);
    this.#settle();
  }

  /** Back to the main page alone. */
  reset() {
    this.restore();
    for (const id of [...this.#frames.keys()]) if (id !== MAIN) this.#frames.delete(id);
    this.#grid = { root: MAIN };
    this.#w = {};
    this.#compact.clear();
    this.#settle();
  }

  /** Makes a page of the grid compact, only as high as what is on it and with its head out of sight, or (`on`
   *  false) full again. Nothing for a page that has no compact version (PageView.compact). */
  compact(id: string, on = true) {
    const frame = this.#frames.get(id);
    if (!frame || on === this.#compact.has(id) || (on && !frame.view?.compact)) return;
    if (on) this.#compact.add(id);
    else this.#compact.delete(id);
    // The keyboard's focus stays on the button. A mouse's is let go: it would hold the head over the page.
    const held = frame.head.querySelector(".t-frame-compact")?.matches(":focus-visible");
    frame.redraw();
    this.#share();
    if (held) frame.head.querySelector<HTMLElement>(".t-frame-compact")?.focus({ preventScroll: true });
    this.#save();
    this.#changed();
  }

  /** Whether a page of the grid has its compact place there, though maximized it is drawn full. */
  #isCompact(id: string): boolean {
    return this.isWide && this.#compact.has(id) && this.count > 1 && !!this.#frames.get(id)?.view?.compact;
  }

  /** Points to a page in the grid, with a short ring around it. */
  flash(id: string) {
    const node = this.#frames.get(id)?.element;
    if (!node) return;
    node.classList.remove("t-flash");
    void node.offsetWidth;
    node.classList.add("t-flash");
  }

  /** The id of the page shown alone over the window, or null. */
  get maximized(): string | null {
    return this.#max;
  }

  /** Shows a page of the grid alone, centred over the window at the size it asks for, until restore(). The grid
   *  stays as it is under it. */
  maximize(id: string) {
    const frame = this.#frames.get(id);
    if (!this.isWide || this.count < 2 || !frame || this.#arr) return;
    this.restore();
    this.#max = id;
    this.#alone = new Alone(this, frame.element, () => frame);
    // A compact page is shown alone in full.
    frame.recompact();
    this.#lift();
    this.#heads();
    this.#frames.get(id)!.head.querySelector<HTMLElement>(".t-frame-max")?.focus({ preventScroll: true });
  }

  /** Puts the maximized page back in its place in the grid. */
  restore() {
    const id = this.#max;
    if (id === null) return;
    this.#max = null;
    this.#alone?.stop();
    this.#alone = null;
    const node = this.#frames.get(id)?.element;
    if (node) {
      // Shown again in its place, it would play its ring again.
      node.classList.remove("max", "t-flash");
      topLayer(node, false);
    }
    topLayer(this.#scrim, false);
    this.#hole.remove();
    this.#frames.get(id)?.recompact();
    this.#share();
    this.#heads();
    this.#frames.get(id)?.head.querySelector<HTMLElement>(".t-frame-max")?.focus({ preventScroll: true });
  }

  /** Draws the maximized page over everything, where it is in the document: so what is in it (a frame, a video,
   *  the place a list is scrolled to) stays as it is. Its room in the grid is held by an empty box. */
  #lift() {
    const node = this.#max === null ? null : this.#frames.get(this.#max)?.element;
    if (!node?.isConnected) return;
    node.before(this.#hole);
    this.#share();
    topLayer(this.#scrim, true);
    node.classList.remove("t-flash");
    node.classList.add("max");
    topLayer(node, true);
    this.#alone?.start();
  }

  /** The sizes the person chose for pages shown alone, by the name each is kept under (PageSize.keep, or the
   *  page's kind). A copy, plain enough for JSON: an app that keeps them elsewhere gives them back to sizesAs().
   *  "sizes" is sent when the person changes one. */
  get sizes(): Sizes {
    return sizesOf(this.#sizes);
  }

  /** Takes the sizes that `sizes` gave, at once, in place of the ones of now: a page shown alone is drawn at
   *  its size again. They are kept in the browser, and "sizes" is not sent. */
  sizesAs(kept: unknown) {
    this.#sizes = sizesOf(kept);
    this.#saveSizes();
    for (const a of this.#alones) a.again();
  }

  /** What is kept under `name`. */
  kept(name: string): Kept | undefined {
    return this.#sizes[name];
  }

  /** The person chose `kept` for the pages kept under `name`, or (null) the size that fits again. */
  keep(name: string, kept: Kept | null) {
    this.#sizes = keepSize(this.#sizes, name, kept);
    this.#saveSizes();
    for (const a of this.#alones) a.again();
    this.dispatchEvent(new Event("sizes"));
  }

  /** A page is shown alone, or no longer: it is drawn again when a size changes. The drawer's too. */
  alone(a: Alone, on: boolean) {
    if (on) this.#alones.add(a);
    else this.#alones.delete(a);
  }

  #saveSizes() {
    if (!this.#o.key) return;
    try {
      localStorage.setItem(`${this.#o.key}.sizes`, JSON.stringify(this.#sizes));
    } catch {
      // No storage: kept until the page is loaded again.
    }
  }

  #heads() {
    for (const f of this.#frames.values()) f.drawHead();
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
    this.restore();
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
    const wide = this.isWide;
    if (!wide || this.count < 2) this.restore();
    for (const f of this.#frames.values()) f.recompact();
    for (const [node, id] of this.#watched) if (this.#frames.get(id)?.element !== node) this.#watch(node, id, false);
    const keep = this.#scrolls();
    this.#splits.clear();
    // Every page is put in the document again, which would play the ring again around those pointed to before.
    for (const f of this.#frames.values()) f.element.classList.remove("t-flash");
    this.element.classList.toggle("narrow", !wide);
    this.element.classList.toggle("alone", this.count < 2);
    if (!wide) {
      // Alone on a phone, the main page fills the grid, whatever share it has beside the others on a wide screen.
      const main = this.#frames.get(MAIN)!.element;
      main.style.flexGrow = "1";
      main.classList.remove("snug");
      this.#view.replaceChildren(main);
    } else {
      this.#view.replaceChildren(this.#node(this.#grid.root ?? MAIN));
      this.#share();
    }
    // Laid out again under a maximized page (a page beside it changed): it is put over everything again.
    if (this.#max !== null) this.#lift();
    this.#heads();
    keep();
    for (const b of this.#arrangeButtons) b.hidden = !wide || this.count < 2;
  }

  #frame(id: string, stack: PageRef[]): Frame {
    const frame = new Frame({
      pages: this.#o.pages,
      stack,
      iconSize: 16,
      start: (f) => {
        if (!this.isWide) return [];
        const grip = button("t-btn icon small quiet t-frame-grip", `Move ${f.view?.title ?? "this page"}`);
        grip.title = "Drag to move";
        grip.append(icon("grip", 16));
        grip.addEventListener("pointerdown", (e) => this.press(e, { id, title: f.view?.title ?? "", icon: f.view?.icon }));
        return this.#max === id ? [] : [grip];
      },
      end: (f) => {
        const out: Node[] = [];
        if (this.isWide && this.count > 1) {
          const on = this.#max === id;
          if (!on && f.view?.compact) out.push(compactButton(this.#compact.has(id), 16, () => this.compact(id, !this.#compact.has(id))));
          if (on) out.push(...(this.#alone?.tools(16) ?? []));
          out.push(maxButton(on, 16, () => (on ? this.restore() : this.maximize(id))));
        }
        // A page opened inside this one that is not of the class it holds (of none, or of another, opened in
        // place) pops out into a column of its own beside it, and this one goes back to where it was before.
        if (this.isWide && f.stack.length > 1 && this.#max !== id && classOf(this.#o.pages, f.top) !== f.held) {
          out.push(
            popOut(this, f, {
              self: id,
              size: 16,
              target: { kind: "side", at: { leaf: id }, side: "right" },
              title: "Pop out beside this page; drag it to choose where",
              drop: (placed) => {
                if (!placed) return;
                // The pages that left are no longer here: back past all of them, or one page when all would go.
                const left = f.tail.length;
                if (left < f.stack.length) f.backBy(left);
                else f.back();
              },
            }),
          );
        }
        if (id !== MAIN && this.isWide && this.dock) {
          const back = button("t-btn icon small quiet t-frame-pop-in", "Pop back in");
          back.title = "Back where it was opened from";
          back.append(icon("pop-in", 16));
          back.addEventListener("click", () => this.popIn(id));
          out.push(back);
        }
        if (id !== MAIN) {
          const close = button("t-btn icon small quiet", "Close");
          close.append(icon("close", 16));
          close.addEventListener("click", () => this.close(id));
          out.push(close);
        }
        return out;
      },
      // A page of a class that has its page in the grid is shown there. One of another class than this page's
      // goes to the drawer. Anything else opens here.
      route: (ref, f) => {
        const cls = classOf(this.#o.pages, ref);
        if (cls === null) return false;
        const held = this.holder(cls);
        if (held !== null && held !== id) return this.show(ref);
        const mine = f.held;
        if (held === id || mine === null || mine === cls || !this.elsewhere) return false;
        this.restore();
        this.elsewhere(ref);
        return true;
      },
      compact: () => this.#isCompact(id) && this.#max !== id,
      onShow: (f) => {
        if (this.#max === id) this.#alone?.fit();
        // Another page showing in it, or one that says something else now, may have a compact version or none.
        if (this.#frames.get(id) === f && f.element.classList.contains("snug") !== this.#isCompact(id)) this.#share();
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
      node.dataset.key = n;
      return node;
    }
    const split = el("div", `t-desk-split t-desk-${n.dir}`);
    split.dataset.key = n.id;
    this.#splits.set(n.id, split);
    n.items.forEach((c, i) => {
      if (i) split.append(this.#gap(n.dir));
      split.append(this.#node(c));
    });
    return split;
  }

  /** Gives each page and split its share of the room, where they are in the document: a compact page in a column
   *  takes only what is on it. `up`: which way the split around it runs. */
  #share(n: GridNode | null = this.#grid.root, up?: "row" | "col") {
    if (!n || !this.isWide) return;
    const key = nodeKey(n);
    const small = snug(n, (id) => this.#isCompact(id));
    const put = (node: HTMLElement) => {
      node.style.flexGrow = small && up === "col" ? "0" : grow(share(this.#grid.root, this.#w, key));
      node.classList.toggle("snug", small);
    };
    if (!isSplit(n)) {
      const node = this.#frames.get(n)?.element;
      if (!node) return;
      put(node);
      this.#watch(node, n, small);
      if (this.#max !== n) return;
      put(this.#hole);
      this.#hole.style.height = small ? `${this.#heights.get(n) ?? 0}px` : "";
      return;
    }
    const split = this.#splits.get(n.id);
    if (!split) return;
    put(split);
    // Never smaller than what is in it: the desk scrolls instead.
    split.style.minWidth = least(n, "row", "var(--page-min-w)", "var(--t-2)");
    split.style.minHeight = least(n, "col", (id) => (this.#isCompact(id) ? `${this.#heights.get(id) ?? 0}px` : "var(--page-min-h)"), "var(--t-2)");
    for (const c of n.items) this.#share(c, n.dir);
    for (const gap of split.children) if (gap.classList.contains("t-desk-gap")) gap.classList.toggle("still", !this.#sides(gap));
  }

  /** From now on (or no longer) how high a compact page is, is known: the splits around it need that room. */
  #watch(node: Element, id: string, on: boolean) {
    if (on === this.#watched.has(node)) return;
    if (on) {
      this.#watched.set(node, id);
      this.#watcher.observe(node);
    } else {
      this.#watched.delete(node);
      this.#watcher.unobserve(node);
      this.#heights.delete(id);
    }
  }

  /** The two that share the room when `gap` is dragged: its neighbours, or in a column the nearest on each side
   *  that is not as high as what is on it. Null when a side has none: there is nothing to drag. */
  #sides(gap: Element): [HTMLElement, HTMLElement] | null {
    const col = gap.parentElement!.classList.contains("t-desk-col");
    const near = (step: "previousElementSibling" | "nextElementSibling") => {
      let n = gap[step];
      while (n && (n.classList.contains("t-desk-gap") || (col && n.classList.contains("snug")))) n = n[step];
      return n as HTMLElement | null;
    };
    const a = near("previousElementSibling");
    const b = near("nextElementSibling");
    return a && b ? [a, b] : null;
  }

  /** The gap between two neighbours: dragged to share the room between them, double-clicked to share it equally. */
  #gap(dir: "row" | "col"): HTMLElement {
    const gap = el("div", "t-desk-gap");
    gap.setAttribute("role", "separator");
    gap.setAttribute("aria-orientation", dir === "row" ? "vertical" : "horizontal");
    gap.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      const sides = this.#sides(gap);
      if (!sides) return;
      const [a, b] = sides;
      const row = dir === "row";
      const ra = a.getBoundingClientRect();
      const rb = b.getBoundingClientRect();
      const px: [number, number] = row ? [ra.width, rb.width] : [ra.height, rb.height];
      const w0: [number, number] = [this.#w[a.dataset.key!] ?? 1, this.#w[b.dataset.key!] ?? 1];
      const start = row ? event.clientX : event.clientY;
      // The least each of the two gets: what the styles hold it to, which for a split is what is in it.
      const leastOf = (node: HTMLElement) => {
        const css = getComputedStyle(node);
        return parseFloat(row ? css.minWidth : css.minHeight) || 0;
      };
      const min: [number, number] = [leastOf(a), leastOf(b)];
      // The other gaps that run the same way and stay where they are while this one moves (those inside the
      // two neighbours move with it): the lines this one snaps to, so pages' edges end up in line.
      const where = (g: Element) => (row ? g.getBoundingClientRect().left : g.getBoundingClientRect().top);
      const at = where(gap);
      const others = [...this.element.querySelectorAll<HTMLElement>(".t-desk-gap")]
        .filter((g) => g !== gap && g.getAttribute("aria-orientation") === gap.getAttribute("aria-orientation") && !a.contains(g) && !b.contains(g))
        // One across a compact page from this one moves with it as well.
        .filter((g) => g.parentElement !== gap.parentElement || this.#sides(g)?.[0] !== a)
        .map((g) => ({ gap: g, at: where(g) }));
      // And where one of the two neighbours is as wide (or as tall) as others in its split, so they are
      // easily made the same size: the ones it is then like are outlined.
      const items = [...gap.parentElement!.children].filter((c): c is HTMLElement => !c.classList.contains("t-desk-gap") && (row || !c.classList.contains("snug")));
      const sizes = alike(
        items.map((c) => (row ? c.getBoundingClientRect().width : c.getBoundingClientRect().height)),
        items.indexOf(a),
      ).map((s) => ({ at: at + s.by, like: s.like.map((i) => items[i]!) }));
      const lit = new Map<HTMLElement, HTMLElement>();
      const light = (on: Set<HTMLElement>) => {
        const desk = this.element.getBoundingClientRect();
        for (const [node, mark] of lit) {
          if (on.has(node)) continue;
          mark.remove();
          lit.delete(node);
        }
        for (const node of on) {
          let mark = lit.get(node);
          if (!mark) {
            mark = el("div", "t-desk-like");
            lit.set(node, mark);
            this.element.append(mark);
          }
          const r = node.getBoundingClientRect();
          mark.style.left = `${r.left - desk.left}px`;
          mark.style.top = `${r.top - desk.top}px`;
          mark.style.width = `${r.width}px`;
          mark.style.height = `${r.height}px`;
        }
      };
      // A stop right where the gap began (it was in line, or its neighbours the same size already) holds
      // nothing back as the drag begins: it counts once the gap has been away and comes back.
      let away = false;
      gap.setPointerCapture(event.pointerId);
      gap.classList.add("on");
      const move = (e: PointerEvent) => {
        const raw = (row ? e.clientX : e.clientY) - start;
        if (Math.abs(raw) > SNAP) away = true;
        const stops = [...others, ...sizes].map((o) => o.at).filter((line) => away || Math.abs(line - at) >= 0.5);
        // Alt held: the gap goes exactly where the pointer is.
        const delta = e.altKey ? raw : snap(raw, at, stops);
        const put = (by: number) => {
          const [x, y] = resize(px, w0, by, min);
          this.#w[a.dataset.key!] = x;
          this.#w[b.dataset.key!] = y;
          a.style.flexGrow = grow(x);
          b.style.flexGrow = grow(y);
        };
        put(delta);
        // Whether it got there, or the least size of a neighbour kept it short.
        const reached = px[0] + delta >= min[0] && px[1] - delta >= min[1];
        // On a line, it is put exactly on it: a neighbour's share is not all of its size (its border is not
        // shared out), so the gap can be a little off where the sums say, and in line means to the pixel.
        const held = delta !== raw && reached;
        if (held) {
          let by = delta;
          for (let i = 0; i < 3; i++) {
            const off = at + delta - where(gap);
            if (Math.abs(off) < 0.05) break;
            put((by += off));
          }
        }
        // The gaps it is now in line with light up as it does, and the neighbours it made the same size.
        for (const o of others) o.gap.classList.toggle("on", held && Math.abs(at + delta - o.at) < 0.5);
        light(new Set(held ? sizes.filter((s) => Math.abs(at + delta - s.at) < 0.5).flatMap((s) => s.like) : []));
      };
      const up = () => {
        gap.classList.remove("on");
        for (const o of others) o.gap.classList.remove("on");
        light(new Set());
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
      const sides = this.#sides(gap);
      if (!sides) return;
      const [a, b] = sides;
      const even = ((this.#w[a.dataset.key!] ?? 1) + (this.#w[b.dataset.key!] ?? 1)) / 2;
      this.#w[a.dataset.key!] = even;
      this.#w[b.dataset.key!] = even;
      a.style.flexGrow = b.style.flexGrow = grow(even);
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

  /** The arrangement as it is now: the tree, how big each part is beside its neighbours, each page's pages, and
   *  which pages are compact.
   *  A copy, plain enough for JSON: an app keeps it (under a name, say) and gives it back to arrangeAs(). */
  get arrangement(): Arrangement {
    const stacks: Record<string, PageRef[]> = {};
    for (const id of leaves(this.#grid.root)) if (id !== MAIN) stacks[id] = this.#frames.get(id)!.stack.map((r) => ({ ...r }));
    const compact = leaves(this.#grid.root).filter((id) => this.#compact.has(id));
    return JSON.parse(JSON.stringify({ root: this.#grid.root, w: this.#w, stacks, next: this.#next, ...(compact.length ? { compact } : {}) })) as Arrangement;
  }

  /** Puts the grid in an arrangement that arrangement() gave, at once: the pages of now go, and its pages are
   *  drawn where it has them, as big as it has them. What is not an arrangement leaves the main page alone,
   *  as reset() does; a page whose stack is not one is left out. It is kept, and "change" is sent. */
  arrangeAs(kept: unknown) {
    if (this.#arr) this.#endArrange();
    this.restore();
    for (const id of [...this.#frames.keys()]) if (id !== MAIN) this.#frames.delete(id);
    this.#grid = { root: MAIN };
    this.#w = {};
    this.#compact.clear();
    this.#take(kept);
    this.#settle();
  }

  #save() {
    if (!this.#o.key) return;
    try {
      localStorage.setItem(this.#o.key, JSON.stringify(this.arrangement));
    } catch {
      // No storage: kept until the page is loaded again.
    }
  }

  #load() {
    if (!this.#o.key) return;
    try {
      this.#sizes = sizesOf(JSON.parse(localStorage.getItem(`${this.#o.key}.sizes`) ?? "null"));
    } catch {
      // Nothing kept that can be read: every page at the size it asks for.
    }
    try {
      this.#take(JSON.parse(localStorage.getItem(this.#o.key) ?? "null"));
    } catch {
      // Nothing kept that can be read: the main page alone.
    }
  }

  /** Makes the grid from a kept arrangement, over the main page alone. */
  #take(raw: unknown) {
    if (!raw || typeof raw !== "object") return;
    const kept = raw as { root?: unknown; w?: unknown; stacks?: unknown; next?: unknown; compact?: unknown };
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
    // A class has one page in the grid: of two kept from before classes, the first stays.
    const classes = new Set<string>();
    const fixed = classOf(this.#o.pages, this.#o.fixed);
    if (fixed !== null) classes.add(fixed);
    for (const id of leaves(grid.root)) {
      if (id === MAIN) continue;
      const stack = (stacks[id] as PageRef[]).map((r) => (typeof r.about === "string" ? { kind: r.kind, about: r.about } : { kind: r.kind }));
      const cls = firstClass(this.#o.pages, stack);
      if (cls !== null && classes.has(cls)) {
        grid = remove(grid, id);
        continue;
      }
      if (cls !== null) classes.add(cls);
      this.#frames.set(id, this.#frame(id, stack));
    }
    this.#grid = grid;
    if (Array.isArray(kept.compact)) for (const id of leaves(grid.root)) if (kept.compact.includes(id)) this.#compact.add(id);
    if (kept.w && typeof kept.w === "object") for (const [k, v] of Object.entries(kept.w)) if (typeof v === "number" && v > 0) this.#w[k] = v;
    const next = Number(kept.next);
    const most = leaves(grid.root).reduce((m, id) => Math.max(m, Number(/^p(\d+)$/.exec(id)?.[1] ?? 0)), 0);
    this.#next = Math.max(Number.isFinite(next) ? next : 1, most + 1, this.#next);
  }

  // --- arranging: the pages as tiles, and two things drawn over them while one is carried. Near a tile's edge,
  // the choices of that edge as steps, each as long as what the page would go beside; and, always, a box where
  // the page would land, which says so when the drop is a swap ---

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
        this.#w = weigh(this.#grid, carry, drop.target, this.#w);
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
    const key = drop ? JSON.stringify(drop.target) : "";
    const r = this.element.getBoundingClientRect();
    const land = drop && carry ? landing(this.#grid, carry, drop.target, this.#w, r.width, r.height, BOX) : null;
    const offer = carry && p ? zones(geo, p, carry, this.#grid) : null;
    const name = carry ? this.#title(carry) : "";
    const what = !drop
      ? null
      : drop.target.kind === "new"
        ? "Drop it here"
        : drop.target.kind === "swap"
          ? `Swap with ${this.#title(drop.target.at)}`
          : `Goes ${SIDE[drop.side!]} ${"leaf" in drop.target.at ? this.#title(drop.target.at.leaf) : drop.whole ? "everything" : `these ${drop.count}`}`;
    const hint = carry ? (what ?? `Drop ${name} on a page's edge to put it beside; closer to the edge takes in more; the middle swaps`) : "Drag a page to move it";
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
    if (offer && drop?.side) {
      // At an edge: its choices, each as long as what the page would go beside, the one a drop takes stronger.
      const flat = drop.side === "top" || drop.side === "bottom";
      for (const c of offer.sides[drop.side].filter((c: Choice) => c.half === undefined || c.half === drop.half)) {
        const step = box(flat ? { x: c.scope.x, y: c.zone.y, w: c.scope.w, h: c.zone.h } : { x: c.zone.x, y: c.scope.y, w: c.zone.w, h: c.scope.h }, "t-arrange-step");
        if (JSON.stringify(c.target) === key) step.classList.add("on");
        parts.push(step);
      }
    }
    if (land && drop) {
      const l = box(land, "t-arrange-land");
      l.append(text("span", "", name));
      if (drop.target.kind === "swap") l.append(text("span", "t-arrange-swaps", `Swaps with ${this.#title(drop.target.at)}`));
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
  const cls = frame.class;
  const held = cls === null ? null : desk.holder(cls);
  const there = (frame.top ? desk.find(frame.top, o.self) : null) ?? (held !== o.self ? held : null);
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
    desk.press(event, { stack: frame.tail, target: o.target, title: view?.title ?? "", icon: view?.icon }, { lift: o.lift, drop: o.drop });
  });
  // From the keyboard: where a press puts it.
  pop.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    desk.add(frame.tail, o.target);
    o.drop(true);
  });
  return pop;
}

/** Puts `node` over everything on the page (the browser's top layer) where it is in the document, or takes it
 *  down again. A browser without popovers leaves it to the styles. */
function topLayer(node: HTMLElement, on: boolean) {
  if (typeof node.showPopover !== "function") return;
  if (on) {
    node.setAttribute("popover", "manual");
    if (node.isConnected && !node.matches(":popover-open")) node.showPopover();
  } else {
    if (node.isConnected && node.matches(":popover-open")) node.hidePopover();
    node.removeAttribute("popover");
  }
}

/** How far from the window's edge a page shown alone stays, when it fills the window: what the styles keep too. */
const ALONE_EDGE = 16;
/** How far an arrow key moves an edge. */
const ALONE_STEP = 16;

/** A page shown alone (Maximize), in the desk or in the drawer. `node` is its box (the page's frame in the
 *  desk, the drawer itself), drawn centred over the window by the styles at the size set here: what its page
 *  asks for, or what the person chose. It gives the box its edges to drag and its head Fit and Fill the window,
 *  and a double-click on the head fills the window too. The desk keeps the sizes. */
class Alone {
  #desk: Desk;
  #node: HTMLElement;
  #frame: () => Frame | null;
  #edges: HTMLElement[];
  #head: HTMLElement | null = null;
  #on = false;
  #twice = (event: MouseEvent) => {
    if (event.target instanceof Element && event.target.closest("button, a, input, select, textarea")) return;
    this.fill(!this.full);
  };

  constructor(desk: Desk, node: HTMLElement, frame: () => Frame | null) {
    this.#desk = desk;
    this.#node = node;
    this.#frame = frame;
    this.#edges = (["e", "w", "s", "se", "sw"] as const).map((edge) => this.#edge(edge));
  }

  /** The name the page showing keeps its size under, and what it asks for. */
  #page(): { name: string; size: PageSize | undefined } | null {
    const frame = this.#frame();
    const top = frame?.top;
    if (!frame || !top) return null;
    const size = frame.view?.size;
    return { name: keptUnder(top.kind, size), size };
  }

  /** Whether it fills the window. */
  get full(): boolean {
    const page = this.#page();
    return !!page && !!this.#desk.kept(page.name)?.full;
  }

  /** From now on the box is this page's alone: its edges are on it. Once is enough. */
  start() {
    if (!this.#on) {
      this.#on = true;
      this.#desk.alone(this, true);
      this.#head = this.#frame()?.head ?? null;
      this.#head?.addEventListener("dblclick", this.#twice);
    }
    this.#node.append(...this.#edges);
    this.fit();
  }

  /** The box is as it was before. */
  stop() {
    if (!this.#on) return;
    this.#on = false;
    this.#desk.alone(this, false);
    this.#head?.removeEventListener("dblclick", this.#twice);
    this.#head = null;
    for (const edge of this.#edges) edge.remove();
    this.#node.classList.remove("wrap", "sizing");
    this.#node.style.removeProperty("--alone-w");
    this.#node.style.removeProperty("--alone-h");
  }

  /** Sizes the box for the page showing now. */
  fit() {
    if (!this.#on) return;
    const page = this.#page();
    this.#put(fitOf(page?.size, page ? this.#desk.kept(page.name) : undefined));
  }

  /** A size changed: the box, and what the head offers. */
  again() {
    this.fit();
    this.#frame()?.drawHead();
  }

  /** Fills the window, or (`on` false) goes back to the size it had. */
  fill(on: boolean) {
    const page = this.#page();
    if (!this.#on || !page) return;
    const kept = this.#desk.kept(page.name);
    this.#desk.keep(page.name, { w: kept?.w, h: kept?.h, full: on });
    this.#frame()?.head.querySelector<HTMLElement>(".t-frame-fill")?.focus({ preventScroll: true });
  }

  /** What its head has before Restore: Fit, once the person chose a size, and Fill the window. */
  tools(size: number): Node[] {
    const page = this.#page();
    if (!this.#on || !page) return [];
    const kept = this.#desk.kept(page.name);
    const full = !!kept?.full;
    const out: Node[] = [];
    if (chosen(kept) && !full) {
      const fit = button("t-chip t-frame-fit", "Back to the size that fits");
      fit.textContent = "Fit";
      fit.title = "Back to the size that fits what it shows";
      fit.addEventListener("click", () => {
        this.#desk.keep(page.name, null);
        this.#frame()?.head.querySelector<HTMLElement>(".t-frame-fill")?.focus({ preventScroll: true });
      });
      out.push(fit);
    }
    const fill = button("t-btn icon small quiet t-frame-fill", full ? "Back to its size" : "Fill the window");
    fill.title = full ? "Back to the size it had" : "Fill the window; a double-click on the head does too";
    fill.setAttribute("aria-pressed", String(full));
    fill.append(icon(full ? "window-fit" : "window-fill", size));
    fill.addEventListener("click", () => this.fill(!full));
    out.push(fill);
    return out;
  }

  #put(box: Fit) {
    const set = (name: string, v: number | "content" | null) => {
      if (typeof v === "number") this.#node.style.setProperty(name, `${v}px`);
      else this.#node.style.removeProperty(name);
    };
    set("--alone-w", box.w);
    set("--alone-h", box.h);
    this.#node.classList.toggle("wrap", box.h === "content");
  }

  /** The most room there is. The styles hold the box to it as well, so what is kept is read from the box. */
  #room(): Size {
    return { w: window.innerWidth - 2 * ALONE_EDGE, h: window.innerHeight - 2 * ALONE_EDGE };
  }

  #size(): Size {
    const r = this.#node.getBoundingClientRect();
    return { w: r.width, h: r.height };
  }

  /** Keeps the size the box has now as the person's choice. */
  #keep() {
    const page = this.#page();
    const now = this.#size();
    if (page) this.#desk.keep(page.name, { w: Math.round(now.w), h: Math.round(now.h) });
  }

  /** An edge of the box: dragged, it moves with the one across from it, so the page stays centred. The right
   *  and the bottom ones take the arrow keys; a double-click goes back to the size that fits. */
  #edge(edge: Edge): HTMLElement {
    const node = el("div", `t-alone-edge ${edge}`);
    if (edge === "e" || edge === "s") {
      node.tabIndex = 0;
      node.setAttribute("role", "separator");
      node.setAttribute("aria-orientation", edge === "e" ? "vertical" : "horizontal");
      node.setAttribute("aria-label", edge === "e" ? "Its width: the arrow keys change it" : "Its height: the arrow keys change it");
      node.addEventListener("keydown", (event) => {
        const by = edge === "e" ? { ArrowRight: 1, ArrowLeft: -1 }[event.key] : { ArrowDown: 1, ArrowUp: -1 }[event.key];
        if (!by) return;
        event.preventDefault();
        const to = pulled(this.#size(), edge, by * ALONE_STEP, by * ALONE_STEP, this.#room());
        this.#node.classList.add("sizing");
        this.#put(to);
        this.#keep();
        this.#node.classList.remove("sizing");
        node.focus({ preventScroll: true });
      });
    }
    node.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      const from = this.#size();
      const room = this.#room();
      let moved = false;
      node.setPointerCapture(event.pointerId);
      const move = (e: PointerEvent) => {
        const dx = e.clientX - event.clientX;
        const dy = e.clientY - event.clientY;
        if (!moved && Math.hypot(dx, dy) < 2) return;
        moved = true;
        this.#node.classList.add("sizing");
        this.#put(pulled(from, edge, dx, dy, room));
      };
      const up = () => {
        node.removeEventListener("pointermove", move);
        node.removeEventListener("pointerup", up);
        node.removeEventListener("pointercancel", up);
        if (moved) this.#keep();
        this.#node.classList.remove("sizing");
      };
      node.addEventListener("pointermove", move);
      node.addEventListener("pointerup", up);
      node.addEventListener("pointercancel", up);
    });
    node.addEventListener("dblclick", () => {
      const page = this.#page();
      if (page) this.#desk.keep(page.name, null);
    });
    return node;
  }
}

/** In the head of a page that has a compact version: makes it compact, or full again while it is (`on`). */
function compactButton(on: boolean, size: number, press: () => void): HTMLButtonElement {
  const b = button("t-btn icon small quiet t-frame-compact", on ? "Make it full again" : "Make it compact");
  b.title = on ? "Full again: all of the page, with its title" : "Compact: only as high as what is on it, with no title";
  b.append(icon(on ? "full" : "compact", size));
  b.addEventListener("click", press);
  return b;
}

/** Maximize in a page's head, or Restore while it is (`on`). */
function maxButton(on: boolean, size: number, press: () => void): HTMLButtonElement {
  const max = button("t-btn icon small quiet t-frame-max", on ? "Restore" : "Maximize");
  max.title = on ? "Back to its place" : "Show it alone, at the size that fits it";
  max.setAttribute("aria-pressed", String(on));
  max.append(icon(on ? "collapse" : "expand", size));
  max.addEventListener("click", press);
  return max;
}

function box(r: Rect, cls: string): HTMLElement {
  return putAt(el("div", cls), r);
}

/** Puts a node that is placed by hand where `r` says. */
function putAt(node: HTMLElement, r: Rect): HTMLElement {
  node.style.left = `${r.x}px`;
  node.style.top = `${r.y}px`;
  node.style.width = `${Math.max(0, r.w)}px`;
  node.style.height = `${Math.max(0, r.h)}px`;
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
