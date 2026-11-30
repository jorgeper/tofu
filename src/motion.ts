/** How much things move: as the system says, full, reduced (they fade, but nothing slides or scales), or
 *  off. The choice is kept in this browser, for this app, like the theme. theme-early.js applies it too, before
 *  the page is first drawn. */

export type Motion = "system" | "full" | "reduced" | "off";

const KEY = "tofu-motion";

export function getMotion(): Motion {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "full" || saved === "reduced" || saved === "off") return saved;
  } catch {
    // Storage can be blocked; the system's choice it is.
  }
  return "system";
}

export function setMotion(motion: Motion) {
  try {
    if (motion === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, motion);
  } catch {
    // Not kept, but still used.
  }
  applyMotion(motion);
  // Anything showing the choice hears of it.
  dispatchEvent(new CustomEvent<Motion>("tofu-motion", { detail: motion }));
}

export function applyMotion(motion: Motion = getMotion()) {
  const root = document.documentElement;
  if (motion === "system") delete root.dataset.motion;
  else root.dataset.motion = motion;
}
