/** An app's own buttons in a page's head (PageView.buttons): after the title and before Maximize, Pop out and
 *  Close, with a thin line between. Where the head is narrow (a phone, a narrow page of the grid) only those
 *  marked `keep` stay in sight, and the others are in a menu under a button with three dots.
 *
 *  Both are drawn, the buttons and the menu, and the styles show the ones there is room for (pages.css). */

import { foldable } from "./fold.ts";
import { icon } from "./icon.ts";
import { openMenu } from "./menu.ts";
import { type PageIcon, pageIcon } from "./page-icon.ts";
import type { Frame } from "./pages.ts";

/** A button of the app's own in a page's head. */
export type PageButton = {
  /** What it does, in a word or two: its name for a screen reader, its tip, and its words in the menu. */
  label: string;
  icon: PageIcon;
  /** It stays in sight where there is room for few: for one of a page's buttons, two at most. The others go
   *  under the three dots, but a single one stays in sight as well, where the dots would have been. */
  keep?: boolean;
} & (
  | {
      /** Pressed. `from` is the button in sight that was pressed: this one, or the three dots when it was chosen
       *  in the menu. For during(), say, or a menu of the app's own. */
      press: (frame: Frame, from: HTMLElement) => void;
      href?: undefined;
    }
  | {
      /** A link in place of a press. `download` saves what it leads to, under that name. */
      href: string;
      download?: string;
      press?: undefined;
    }
);

let made = 0;

/** The buttons, and the three dots with their menu when some of them fold. `size`: of their icons, in px. */
export function pageButtons(frame: Frame, buttons: readonly PageButton[], size: number): HTMLElement {
  const box = document.createElement("div");
  box.className = "t-frame-own";
  const under = foldable(buttons);
  for (const b of buttons) {
    const node = control(b, "t-btn icon small quiet", (from) => b.press?.(frame, from));
    if (under.includes(b)) node.classList.add("folds");
    node.setAttribute("aria-label", b.label);
    node.title = b.label;
    node.append(pageIcon(b.icon, size));
    box.append(node);
  }
  if (!under.length) return box;

  const dots = document.createElement("button");
  dots.type = "button";
  dots.className = "t-btn icon small quiet t-frame-more";
  dots.setAttribute("aria-label", "More");
  dots.title = "More";
  dots.append(icon("more", size));
  const menu = document.createElement("div");
  menu.className = "t-menu";
  menu.id = `t-frame-menu-${++made}`;
  menu.popover = "auto";
  dots.setAttribute("popovertarget", menu.id);
  for (const b of under) {
    const item = control(b, "t-menu-item", () => {
      // Closed first: the press may draw the head again, and a menu that is open then stays open.
      menu.hidePopover();
      b.press?.(frame, dots);
    });
    const words = document.createElement("span");
    words.textContent = b.label;
    item.append(pageIcon(b.icon, 18), words);
    menu.append(item);
  }
  box.append(dots, menu);
  return box;
}

/** What the person is at among a page's own buttons: whether the menu is open, and the control with the focus,
 *  by its words, whether it is in the menu, and its place among `count`. */
export type InUse = { open: boolean; focus: { words: string; inMenu: boolean; place: number; count: number } | null };

const controls = (box: Element) => [...box.querySelectorAll<HTMLElement>("a, button")];
const wordsOf = (node: Element) => node.getAttribute("aria-label") ?? node.textContent ?? "";
const inMenu = (node: Element) => node.classList.contains("t-menu-item");

/** What is in use among the buttons in `head`, or null: asked before they are drawn again. */
export function buttonsInUse(head: HTMLElement): InUse | null {
  const box = head.querySelector(".t-frame-own");
  if (!box) return null;
  const all = controls(box);
  const open = !!box.querySelector(".t-menu:popover-open");
  const place = all.indexOf(document.activeElement as HTMLElement);
  const at = all[place];
  if (!open && !at) return null;
  return { open, focus: at ? { words: wordsOf(at), inMenu: inMenu(at), place, count: all.length } : null };
}

/** The same buttons drawn again, in `box`: the menu is open still, when its dots are still in sight, and the
 *  focus is on the button it was on. One whose words changed (a press that turns something on) is known by its
 *  place, as long as there are as many buttons as before. */
export function useAgain(box: HTMLElement, { open, focus }: InUse) {
  const menu = box.querySelector<HTMLElement>(".t-menu");
  const dots = box.querySelector(".t-frame-more");
  if (open && menu && dots?.getClientRects().length) {
    menu.style.animation = "none";
    openMenu(menu, dots);
  }
  if (!focus) return;
  const all = controls(box);
  const same = all.find((n) => inMenu(n) === focus.inMenu && wordsOf(n) === focus.words) ?? (all.length === focus.count ? all[focus.place] : undefined);
  same?.focus({ preventScroll: true });
}

function control(b: PageButton, cls: string, press: (from: HTMLElement) => void): HTMLElement {
  if (b.href !== undefined) {
    const link = document.createElement("a");
    link.className = cls;
    link.href = b.href;
    if (b.download !== undefined) link.download = b.download;
    return link;
  }
  const node = document.createElement("button");
  node.type = "button";
  node.className = cls;
  node.addEventListener("click", () => press(node));
  return node;
}
