/** <tofu-icon name="delete">: one of tofu's icons, the size of the text around it and in its colour.
 *  `size="20"` sets it in pixels. It is decoration unless it has a `label`, which screen readers then say; an
 *  icon-only button carries its own aria-label instead.
 *
 *  From script, icon("delete") gives the same picture as an <svg>. The names are in icons.ts. */

import { iconParts } from "./icon-parts.ts";
import { icons, type IconName } from "./icons.ts";

const SVG = "http://www.w3.org/2000/svg";

export function icon(name: IconName, size?: number): SVGSVGElement {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  if (size) {
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
  }
  // Made from elements, not from markup, so a page that allows no markup from strings can use it.
  for (const [tag, attrs] of iconParts(name)) {
    const part = document.createElementNS(SVG, tag);
    for (const [key, value] of attrs) part.setAttribute(key, value);
    svg.append(part);
  }
  if (!(name in icons)) console.warn(`tofu: there is no icon called "${name}"`);
  return svg;
}

export class TofuIcon extends HTMLElement {
  static observedAttributes = ["name", "size", "label"];

  connectedCallback() {
    this.#draw();
  }

  attributeChangedCallback() {
    if (this.isConnected) this.#draw();
  }

  #draw() {
    const size = Number(this.getAttribute("size")) || 0;
    if (size) this.style.setProperty("--icon-size", `${size}px`);
    else this.style.removeProperty("--icon-size");
    const label = this.getAttribute("label");
    if (label) {
      this.setAttribute("role", "img");
      this.setAttribute("aria-label", label);
    } else {
      this.removeAttribute("role");
      this.removeAttribute("aria-label");
    }
    this.replaceChildren(icon((this.getAttribute("name") ?? "") as IconName));
  }
}

export { icons, type IconName };
