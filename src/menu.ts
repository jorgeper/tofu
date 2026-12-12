/** Places every .t-menu popover under the button that opened it, kept on screen: left edges lined up, or right
 *  edges when there is no room to the right, and over the button when there is no room under it (a button at
 *  the bottom of the screen). Popovers open from the button's popovertarget, with no script of
 *  the app's own. */

export function placeMenus() {
  // Toggle events do not bubble, so this listens on the way down.
  document.addEventListener("beforetoggle", place, true);
  // Choosing an item closes its menu.
  document.addEventListener("click", (event) => {
    const item = (event.target as Element | null)?.closest?.(".t-menu-item");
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
