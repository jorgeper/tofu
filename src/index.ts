/** Tofu's script. Importing it defines <tofu-shell>, places menus, and applies the theme the person chose.
 *  The look itself is in tofu.css, which the page links on its own. */

import { placeMenus } from "./menu.ts";
import { TofuShell } from "./shell.ts";
import { applyTheme } from "./theme.ts";

export { ask, type AskOptions } from "./ask.ts";
export { initials } from "./initials.ts";
export { type App, TofuShell } from "./shell.ts";
export { applyTheme, getTheme, setTheme, type Theme } from "./theme.ts";
export { toast, type ToastOptions } from "./toast.ts";

applyTheme();
placeMenus();
if (!customElements.get("tofu-shell")) customElements.define("tofu-shell", TofuShell);
