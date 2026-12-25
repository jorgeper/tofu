import { icon } from "./icon.ts";
import type { IconName } from "./icons.ts";

/** A page's icon: one of tofu's by name, or the app's own, drawn at the size asked each time it is shown. */
export type PageIcon = IconName | ((size: number) => Node);

/** A page's icon as a node, `size` px. */
export const pageIcon = (ic: PageIcon, size: number): Node => (typeof ic === "function" ? ic(size) : icon(ic, size));
