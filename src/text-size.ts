/** How large the text is: smaller, small, normal or large, set as data-text-size on <html>, as a density is.
 *  Only text follows it: the room around things, icons and pictures stay as they are. Tofu does not keep the
 *  choice: where it is kept, and its row in the settings, are the app's. */

export type TextSize = "smaller" | "small" | "normal" | "large";

export function getTextSize(): TextSize {
  const size = document.documentElement.dataset.textSize;
  return size === "smaller" || size === "small" || size === "large" ? size : "normal";
}

export function setTextSize(size: TextSize) {
  const root = document.documentElement;
  if (size === "normal") delete root.dataset.textSize;
  else root.dataset.textSize = size;
}

/** What the usual text sizes are multiplied by now: 1 at normal, less when smaller. For text that CSS does not
 *  size, such as a terminal's or a canvas's. */
export function textScale(): number {
  return Number(getComputedStyle(document.documentElement).getPropertyValue("--t-text-scale")) || 1;
}

/** Calls `changed` each time the text size changes while the page is open, however it was set. Gives back what
 *  stops it.
 *
 *    const fit = () => (terminal.options.fontSize = 14 * textScale());
 *    fit();
 *    const stop = watchTextSize(fit);
 */
export function watchTextSize(changed: (size: TextSize, scale: number) => void): () => void {
  let last = getTextSize();
  const watcher = new MutationObserver(() => {
    const size = getTextSize();
    if (size === last) return;
    last = size;
    changed(size, textScale());
  });
  watcher.observe(document.documentElement, { attributes: true, attributeFilter: ["data-text-size"] });
  return () => watcher.disconnect();
}
