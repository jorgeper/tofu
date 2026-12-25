/** An app's icon on a tile: the picture the app brings, or a general drawing when it brings none.
 *
 *    tile("app", { src: "/icons/photos.png" })               small, for the start of a row
 *    tile("app", { src: "/icons/photos.png", large: true })  large, for the top of a page
 *
 *  The drawing shows until the picture is there, and stays when there is no picture or it cannot be read, so a
 *  tile is never empty or broken. It is decoration: the name stands beside it. A server that writes its pages
 *  puts the picture in the tile itself: <span class="t-tile"><img src="…" alt=""></span>. */

import type { IconName } from "./icons.ts";

export type TileOptions = {
  /** The picture's address. */
  src?: string;
  /** For the top of a page: twice as large as the icon in the bar. */
  large?: boolean;
};

/** The pictures that could not be read, so that a list drawn again does not ask for each of them again. They are
 *  asked for again when the page is loaded again. */
const missing = new Set<string>();

export function tile(name: IconName, { src, large }: TileOptions = {}): HTMLElement {
  const box = document.createElement("span");
  box.className = large ? "t-tile large" : "t-tile";
  const drawing = document.createElement("tofu-icon");
  drawing.setAttribute("name", name);
  box.append(drawing);
  if (!src || missing.has(src)) return box;
  const picture = document.createElement("img");
  picture.alt = "";
  const show = () => box.replaceChildren(picture);
  picture.addEventListener("load", show);
  picture.addEventListener("error", () => missing.add(src));
  picture.src = src;
  // Seen before, it is there at once, and the drawing does not flash by.
  if (picture.complete && picture.naturalWidth) show();
  return box;
}
