/** An icon as the text of an <svg>, for a server that writes its pages (or anything else with no document to
 *  make elements in). It is the same picture icon() gives. Put it inside a <tofu-icon> to have it sized like
 *  the text around it, and it is there before any script has run:
 *
 *    `<tofu-icon name="add">${iconSvg("add")}</tofu-icon>` */

import { icons, type IconName } from "./icons.ts";

export function iconSvg(name: IconName, size?: number): string {
  const sized = size ? ` width="${Number(size)}" height="${Number(size)}"` : "";
  return (
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${sized}>` +
    `${icons[name] ?? ""}</svg>`
  );
}
