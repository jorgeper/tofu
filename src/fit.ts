/** The size of a page shown alone (Maximize): what the page asks for, what the person dragged it to, and what
 *  is kept of that. No DOM here: pages.ts draws with it.
 *
 *  A page shown alone is centred over the window. It starts at the size its content asks for (PageView.size),
 *  is dragged by its edges, and fills the window when asked. A size the person chose is kept under a name, so
 *  the next page kept under that name opens as the last one was left. */

/** What a page asks for when it is shown alone. "full": all the room there is. Otherwise its width and its
 *  height in CSS px, each all the room when left out; a height of "content" is as tall as what is on the page,
 *  for a picture, say. `keep` names what a size the person chose is kept under: pages with the same name share
 *  it. Without one it is the page's kind. */
export type PageSize = "full" | { width?: number; height?: number | "content"; keep?: string };

export type Size = { w: number; h: number };

/** What is kept for one name: the size the person dragged it to, and whether it fills the window. */
export type Kept = { w?: number; h?: number; full?: boolean };
export type Sizes = Record<string, Kept>;

/** A box to draw: each side in px, or null for all the room; a height may be the content's. */
export type Fit = { w: number | null; h: number | "content" | null };

export type Edge = "e" | "w" | "s" | "se" | "sw";

/** The width of a page that asks for nothing. */
export const FIT_WIDTH = 820;
/** The smallest a page shown alone is dragged to. */
export const FIT_MIN: Size = { w: 320, h: 200 };
/** How many names are kept: the ones changed longest ago go first. */
export const KEPT_MAX = 64;

const px = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v > 0;

/** What a page asks for, as a box. */
export function wanted(size: PageSize | undefined): Fit {
  if (size === "full") return { w: null, h: null };
  if (!size || typeof size !== "object") return { w: FIT_WIDTH, h: null };
  return { w: px(size.width) ? size.width : null, h: size.height === "content" ? "content" : px(size.height) ? size.height : null };
}

/** The name a page's size is kept under. */
export function keptUnder(kind: string, size: PageSize | undefined): string {
  return size && typeof size === "object" && typeof size.keep === "string" && size.keep !== "" ? size.keep : kind;
}

/** The box to draw for a page that asks for `size`, with `kept` for its name. */
export function fitOf(size: PageSize | undefined, kept: Kept | undefined): Fit {
  if (kept?.full) return { w: null, h: null };
  if (kept && px(kept.w) && px(kept.h)) return { w: kept.w, h: kept.h };
  return wanted(size);
}

/** Whether the person chose a size for this name: what "Fit" undoes. */
export function chosen(kept: Kept | undefined): boolean {
  return !!kept && px(kept.w) && px(kept.h);
}

/** `s` no smaller than a page is dragged to and no larger than `room`. */
export function within(s: Size, room: Size): Size {
  const side = (v: number, min: number, max: number) => Math.round(Math.min(Math.max(v, Math.min(min, max)), max));
  return { w: side(s.w, FIT_MIN.w, room.w), h: side(s.h, FIT_MIN.h, room.h) };
}

/** The size after `edge` was pulled by (dx, dy) from `from`. The page stays centred, so the edge across from
 *  it moves as far the other way: a pull of d changes the size by 2d. */
export function pulled(from: Size, edge: Edge, dx: number, dy: number, room: Size): Size {
  const w = edge.includes("e") ? from.w + 2 * dx : edge.includes("w") ? from.w - 2 * dx : from.w;
  const h = edge.includes("s") ? from.h + 2 * dy : from.h;
  return within({ w, h }, room);
}

/** What was kept, taking only what is whole: from the browser, or from an app that keeps it elsewhere. */
export function sizesOf(raw: unknown): Sizes {
  const out: Sizes = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [name, v] of Object.entries(raw as Record<string, unknown>).slice(-KEPT_MAX)) {
    if (!v || typeof v !== "object") continue;
    const k = v as Kept;
    const one: Kept = {};
    if (px(k.w) && px(k.h)) Object.assign(one, { w: Math.round(k.w), h: Math.round(k.h) });
    if (k.full === true) one.full = true;
    if (name !== "" && (one.full || one.w !== undefined)) out[name] = one;
  }
  return out;
}

/** `sizes` with `kept` for `name`, last (the newest), or without the name when there is nothing to keep. */
export function keepSize(sizes: Sizes, name: string, kept: Kept | null): Sizes {
  const out: Sizes = {};
  for (const [k, v] of Object.entries(sizes)) if (k !== name) out[k] = v;
  const one = kept ? sizesOf({ [name]: kept })[name] : undefined;
  if (one) out[name] = one;
  return Object.fromEntries(Object.entries(out).slice(-KEPT_MAX));
}
