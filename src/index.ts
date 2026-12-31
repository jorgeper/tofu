/** Tofu's script. Importing it defines <tofu-shell>, <tofu-icon>, <tofu-dictate> and <tofu-tree>, wires up menus and copy buttons, and
 *  applies the theme and motion the person chose, and makes segmented controls glide. The look itself is in
 *  tofu.css, which the page links on its own. */

import { copyButtons } from "./copy.ts";
import { TofuDictate } from "./dictate.ts";
import { watchBack } from "./full-screen.ts";
import { watchKeyboard } from "./keyboard.ts";
import { TofuIcon } from "./icon.ts";
import { placeMenus } from "./menu.ts";
import { applyMotion } from "./motion.ts";
import { glideSegs } from "./seg.ts";
import { TofuShell } from "./shell.ts";
import { watchTheme } from "./theme.ts";
import { TofuTree } from "./tree.ts";

export { type Answer, answerOf, type AnswerItem, type AnswerPart, type Checklist, checklist, type ChecklistOptions, type ChoiceCard, chooseOne, type ChooseOneOptions, compare, type CompareOptions, draft, type DraftOptions, eachRow, type EachRowOptions, eachWords, findPick, type FindPickOptions, form, type FormField, type FormOptions, formWords, joinWords, matches, order, type OrderOptions, orderWords, type Sent, type SlotColumn, type SlotPick, slots, type SlotsOptions, slotWords, type Track, track, type TrackOptions } from "./answer.ts";
export { ask, askText, type AskOptions, type AskTextOptions } from "./ask.ts";
export { copy } from "./copy.ts";
export { barFor, chosenWords, type EditList, editList, type EditListOptions } from "./edit.ts";
export { type DictationSource, type DictationState, TofuDictate } from "./dictate.ts";
export { icon, icons, type IconName, TofuIcon } from "./icon.ts";
export { iconSvg } from "./icon-svg.ts";
export { initials } from "./initials.ts";
export { openMenu } from "./menu.ts";
export { closePick, pick, type PickGroup, type PickItem, type PickOptions } from "./pick.ts";
export { closeViewer, viewerOpen, viewImage, type ViewOptions } from "./viewer.ts";
export { drawPager, pageList, type PagerOptions } from "./pager.ts";
export { type FullScreen, fullScreen } from "./full-screen.ts";
export { applyMotion, getMotion, type Motion, setMotion } from "./motion.ts";
export { type App, TofuShell } from "./shell.ts";
export { Sheet, type SheetOptions, type SheetPage } from "./sheet.ts";
export { type Kept, type PageSize, type Sizes } from "./fit.ts";
export { type Arrangement, Desk, type DeskOptions, Drawer, type DrawerOptions, Frame, type FrameOptions, type PageButton, type PageIcon, type PageLookup, type PageRef, type PageView, sameRef } from "./pages.ts";
export { Layouts, type LayoutsOptions } from "./layouts.ts";
export type { Layout, LayoutChange, LayoutStore } from "./layout-list.ts";
export * as grid from "./grid.ts";
export { DEFAULT_PALETTE, type Palette, PALETTES, paletteById, setPalette, swatches } from "./palettes.ts";
export { pageRow, Settings, settingsGroup, type SettingsGroup, type SettingsOptions, type SettingsPage } from "./settings.ts";
export { applyTheme, getTheme, setTheme, themePicker, type Theme } from "./theme.ts";
export { getTextSize, setTextSize, textScale, type TextSize, watchTextSize } from "./text-size.ts";
export { tile, type TileOptions } from "./tile.ts";
export { toast, type ToastOptions } from "./toast.ts";
export { connection, during, held, late, mark, shape, type DuringOptions, type Wait, type WaitDrawing } from "./during.ts";
export { WAIT, waitClock, type WaitPhase, type WaitTimers } from "./wait-clock.ts";
export { TofuTree, type TreeChoose, type TreeLoad, type TreeRow, type TreeRows } from "./tree.ts";

watchTheme();
applyMotion();
glideSegs();
watchKeyboard();
watchBack();
placeMenus();
copyButtons();
if (!customElements.get("tofu-icon")) customElements.define("tofu-icon", TofuIcon);
if (!customElements.get("tofu-shell")) customElements.define("tofu-shell", TofuShell);
if (!customElements.get("tofu-dictate")) customElements.define("tofu-dictate", TofuDictate);
if (!customElements.get("tofu-tree")) customElements.define("tofu-tree", TofuTree);
