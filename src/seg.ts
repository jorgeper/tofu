/** Every segmented control (.t-seg) on the page, now and later, gets one pill that glides to the button that
 *  is on. The script only says where the pill is; tofu.css draws and moves it, and without the script each
 *  button draws its own. An app does nothing: it marks the one that is on as it always has. */

const ON = ':scope > :is(.on, [aria-pressed="true"], [aria-selected="true"], [aria-current="page"])';
const WATCHED = ["class", "aria-pressed", "aria-selected", "aria-current"];

const pending = new Map<HTMLElement, boolean>();
let frame = 0;
let sizes: ResizeObserver | undefined;

/** Places the pill of one control, at the end of this frame, when every change to it has been made. A move
 *  glides; a change of size (`still`) does not. */
function schedule(seg: HTMLElement, still = false) {
  pending.set(seg, (pending.get(seg) ?? true) && still);
  frame ||= requestAnimationFrame(flush);
}

function flush() {
  frame = 0;
  const now = [...pending];
  pending.clear();
  for (const [seg, still] of now) place(seg, still);
}

function place(seg: HTMLElement, still: boolean) {
  if (!seg.isConnected) return;
  const on = seg.querySelector<HTMLElement>(ON);
  // To the fraction of a pixel, and from where the pill starts: inside the control's edge, scrolled with it.
  const box = on?.getBoundingClientRect();
  const left = box ? box.left - seg.getBoundingClientRect().left - seg.clientLeft + seg.scrollLeft : 0;
  const x = box ? `${left.toFixed(2)}px` : seg.style.getPropertyValue("--x");
  const w = box ? `${box.width.toFixed(2)}px` : "0px";
  if (x === seg.style.getPropertyValue("--x") && w === seg.style.getPropertyValue("--w")) return;

  if (still) seg.setAttribute("data-still", "");
  seg.style.setProperty("--x", x);
  seg.style.setProperty("--w", w);
  if (!seg.dataset.glide) {
    // The first time it is placed, it is simply there.
    seg.dataset.glide = "on";
    sizes?.observe(seg);
  } else if (!still) {
    seg.dataset.glide = seg.dataset.glide === "a" ? "b" : "a";
  }
  if (still) requestAnimationFrame(() => seg.removeAttribute("data-still"));
}

function controlsIn(node: Node): HTMLElement[] {
  if (!(node instanceof HTMLElement)) return [];
  const found = [...node.querySelectorAll<HTMLElement>(".t-seg")];
  if (node.classList.contains("t-seg")) found.push(node);
  const parent = node.parentElement;
  if (parent?.classList.contains("t-seg")) found.push(parent);
  return found;
}

export function glideSegs() {
  if (typeof ResizeObserver === "undefined") return;
  sizes = new ResizeObserver((entries) => {
    for (const entry of entries) schedule(entry.target as HTMLElement, true);
  });

  for (const seg of document.querySelectorAll<HTMLElement>(".t-seg")) schedule(seg, true);

  new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === "attributes") {
        const target = record.target as HTMLElement;
        if (target.parentElement?.classList.contains("t-seg")) schedule(target.parentElement);
        else if (record.attributeName === "class" && target.classList.contains("t-seg") && !target.dataset.glide)
          schedule(target, true);
      } else {
        for (const node of record.addedNodes) for (const seg of controlsIn(node)) schedule(seg, !seg.dataset.glide);
        if ((record.target as HTMLElement).classList?.contains("t-seg")) schedule(record.target as HTMLElement);
      }
    }
  }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: WATCHED });
}
