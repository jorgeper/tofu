/** Places every .t-menu popover under the button that opened it, kept on screen: left edges lined up, or right
 *  edges when there is no room to the right, and over the button when there is no room under it (a button at
 *  the bottom of the screen). Popovers open from the button's popovertarget, with no script of
 *  the app's own.
 *
 *  A menu the app opens itself (after a hold on a button, say, or only when there is something to choose) is
 *  opened with openMenu(menu, button): it is placed the same way. Give such a menu popover="manual" when a tap
 *  elsewhere must not close it; the app then closes it with menu.hidePopover(). */

/** The button each menu opened by openMenu() was opened from. */
const openers = new WeakMap<HTMLElement, Element>();

/** Opens `menu`, a .t-menu popover, from `opener`, placed as one opened by a popovertarget is. Already open, it stays. */
export function openMenu(menu: HTMLElement, opener: Element) {
  if (menu.matches(":popover-open")) return;
  openers.set(menu, opener);
  menu.showPopover();
}

export function placeMenus() {
  // Toggle events do not bubble, so this listens on the way down.
  document.addEventListener("beforetoggle", place, true);
  // Choosing an item, or one of a strip's, closes its menu.
  document.addEventListener("click", (event) => {
    const item = (event.target as Element | null)?.closest?.(".t-menu-item, .t-menu-strip > button");
    const menu = item?.closest(".t-menu");
    if (menu instanceof HTMLElement && menu.matches(":popover-open")) menu.hidePopover();
  });
}

function place(event: Event) {
  const menu = event.target;
  if (!(menu instanceof HTMLElement) || !menu.classList.contains("t-menu")) return;
  if ((event as ToggleEvent).newState !== "open") return;
  const opener =
    ((event as ToggleEvent & { source?: Element }).source as Element | undefined) ??
    openers.get(menu) ??
    document.querySelector(`[popovertarget="${CSS.escape(menu.id)}"]`);
  if (!opener) return;
  const at = opener.getBoundingClientRect();
  menu.style.top = `${Math.round(at.bottom + 6)}px`;
  menu.style.left = `${Math.max(8, Math.round(at.left))}px`;
  menu.style.right = "auto";
  // Once it is open its width is known: if it runs off the right, its right edge lines up with the button's.
  requestAnimationFrame(() => {
    const box = menu.getBoundingClientRect();
    if (box.right > innerWidth - 8) {
      menu.style.left = "auto";
      menu.style.right = `${Math.max(8, Math.round(innerWidth - at.right))}px`;
    }
    // And if it runs off the bottom, it stands on the button instead of hanging from it.
    if (box.bottom > innerHeight - 8) menu.style.top = `${Math.max(8, Math.round(at.top - 6 - box.height))}px`;
  });
}
