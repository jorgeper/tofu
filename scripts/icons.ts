/* `bun run icons`: writes src/icons.ts, tofu's icons, from Lucide (lucide-static, a dev dependency only).
   To add an icon, add a line below (tofu's name: Lucide's name, from https://lucide.dev/icons) and run it. */

const pick: Record<string, string> = {
  // Doing things
  add: "plus",
  remove: "minus",
  close: "x",
  check: "check",
  search: "search",
  edit: "pencil",
  delete: "trash-2",
  copy: "copy",
  paste: "clipboard-paste",
  download: "download",
  upload: "upload",
  share: "share",
  link: "link",
  "external-link": "external-link",
  refresh: "refresh-cw",
  filter: "list-filter",
  sort: "arrow-up-down",
  swap: "arrow-left-right",
  expand: "maximize-2",
  collapse: "minimize-2",
  "window-fill": "maximize",
  "window-fit": "minimize",
  compact: "chevrons-down-up",
  full: "chevrons-up-down",
  pin: "pin",
  "pop-out": "square-arrow-out-up-right",
  "pop-in": "square-arrow-down-left",
  arrange: "layout-panel-left",
  layouts: "layout-dashboard",
  save: "save",
  star: "star",
  archive: "archive",
  undo: "undo-2",
  "log-out": "log-out",
  stop: "square",
  // Going places
  back: "arrow-left",
  forward: "arrow-right",
  up: "arrow-up",
  "chevron-left": "chevron-left",
  "chevron-right": "chevron-right",
  "chevron-down": "chevron-down",
  "chevron-up": "chevron-up",
  more: "ellipsis",
  "more-vertical": "ellipsis-vertical",
  menu: "menu",
  home: "house",
  settings: "settings",
  // Things
  app: "app-window",
  file: "file",
  "file-text": "file-text",
  folder: "folder",
  image: "image",
  inbox: "inbox",
  bell: "bell",
  camera: "camera",
  mic: "mic",
  "mic-off": "mic-off",
  chat: "message-circle",
  palette: "palette",
  shield: "shield",
  activity: "activity",
  flask: "flask-conical",
  user: "user",
  users: "users",
  lock: "lock",
  unlock: "lock-open",
  eye: "eye",
  "eye-off": "eye-off",
  calendar: "calendar",
  clock: "clock",
  server: "server",
  cloud: "cloud",
  offline: "wifi-off",
  code: "code",
  terminal: "terminal",
  grip: "grip-vertical",
  // How it went
  info: "info",
  warning: "triangle-alert",
  error: "circle-alert",
  success: "circle-check",
  help: "circle-help",
  // Themes
  sun: "sun",
  moon: "moon",
  monitor: "monitor",
};

const dir = new URL("../node_modules/lucide-static/icons/", import.meta.url);
const licence = await Bun.file(new URL("../node_modules/lucide-static/LICENSE", import.meta.url)).text();
const version = (await Bun.file(new URL("../node_modules/lucide-static/package.json", import.meta.url)).json()).version;

const lines: string[] = [];
for (const [name, lucide] of Object.entries(pick)) {
  const svg = await Bun.file(new URL(`${lucide}.svg`, dir)).text();
  const inner = svg
    .replace(/<!--.*?-->/gs, "")
    .replace(/^[\s\S]*?<svg[^>]*>/, "")
    .replace(/<\/svg>[\s\S]*$/, "")
    .replace(/\s*\n\s*/g, "")
    .replace(/ \/>/g, "/>");
  lines.push(`  ${JSON.stringify(name)}: ${JSON.stringify(inner)},`);
}

const out = `/* Tofu's icons: written by scripts/icons.ts (bun run icons), so change that, not this.
   From Lucide ${version} (https://lucide.dev), drawn on a 24px grid with a 2px round stroke.

${licence
  .trim()
  .split("\n")
  .map((l) => `   ${l}`.trimEnd())
  .join("\n")}
*/

export const icons = {
${lines.join("\n")}
} as const;

export type IconName = keyof typeof icons;
`;

await Bun.write(new URL("../src/icons.ts", import.meta.url), out);
console.log(`src/icons.ts: ${lines.length} icons`);
