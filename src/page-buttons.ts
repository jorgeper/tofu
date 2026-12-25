/** An app's own buttons in a page's head (PageView.buttons): after the title and before Maximize, Pop out and
 *  Close, with a thin line between. Where the head is narrow (a phone, a narrow page of the grid) only those
 *  marked `keep` stay in sight, and the others are in a menu under a button with three dots.
 *
 *  Both are drawn, the buttons and the menu, and the styles show the ones there is room for (pages.css). */

import { foldable } from "./fold.ts";
import { icon } from "./icon.ts";
import type { IconName } from "./icons.ts";
import type { Frame } from "./pages.ts";

/** A page's icon: one of tofu's by name, or the app's own, drawn at the size asked each time it is shown. */
export type PageIcon = IconName | ((size: number) => Node);

/** A page's icon as a node, `size` px. */
export const pageIcon = (ic: PageIcon, size: number): Node => (typeof ic === "function" ? ic(size) : icon(ic, size));

/** A button of the app's own in a page's head. */
export type PageButton = {
  /** What it does, in a word or two: its name for a screen reader, its tip, and its words in the menu. */
  label: string;
  icon: PageIcon;
  /** It stays in sight where there is room for few: for one of a page's buttons, two at most. */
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
