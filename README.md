# tofu

One look for all your self-hosted web apps. Tofu takes on the flavour of whatever it's cooked with: put it under
each of your apps and they share the same buttons, settings pages, navigation, and light and dark themes,
while each app keeps its own content.

It has no framework and no build step. It is plain CSS plus a few light-DOM Web Components, written in
TypeScript for [Bun](https://bun.sh).

## Try the demo

```sh
git clone https://github.com/jorgeper/tofu && cd tofu
bun install
bun run demo
```

That opens <http://localhost:3000> in your browser. It runs only on your machine and needs no server. It
has these pages:

- **Components**: every component in every state, with its markup to copy.
- **Notes**: a small working app built only from tofu (add, search, pin, copy, delete with Undo, Load more).
- **Files**: a file list: choose several, move them to a folder picked from a tree, upload with progress, numbered pages, a file's details to copy.
- **Settings**: a whole settings page, with a theme switch that actually works.
- **Desk**: a sample app whose pages pop out of a drawer into a grid beside its main page, to resize and
  arrange by dragging. Narrow the window to see the phone's layout.
- **Error pages**: not found, something went wrong, offline, no access. Any address the demo doesn't
  have shows the Not found one.

It is also online at <https://jorgeper.github.io/tofu/>. `bun run build:demo` builds it as plain files in
`dist/demo/` for any static host; its links are relative, so it works from any folder.

Edit anything in `src/` and the page reloads. Use `PORT=4000 bun run demo` to pick a different port, or
`bun run demo --no-open` to leave the browser closed.

## What's in it

| | |
|---|---|
| `src/tokens.css` | Every colour, size, radius and font as a `--t-*` variable, each with a light and a dark value. |
| `src/base.css` | The page itself: reset, body text, links, code, focus rings. |
| `src/components.css` | Components, each a `t-` class: buttons, segmented control, fields, switch, chips, dots, avatars, cards, settings groups and rows, banners, empty state, toast, dialog, menu. |
| `src/lists.css` | Lists of rows (with tiles, avatars or checkboxes), a list being edited (a round circle to choose each row), the selection bar, a pager, Load more. |
| `src/tree.css` | A tree: rows that hold rows, set in by how deep they are, and the path on top where one folder shows at a time. |
| `src/progress.css` | Progress bars (known and unknown length), rings, steps, and skeleton placeholders while loading. |
| `src/details.css` | Icons, label/value details, values to copy (and secrets to reveal), code with a Copy button, and whole-page error messages. |
| `src/fonts.css` | [Nunito](https://fonts.google.com/specimen/Nunito) for words, [Manrope](https://fonts.google.com/specimen/Manrope) Medium for big titles and [JetBrains Mono](https://www.jetbrains.com/lp/mono/) for code, shipped in `src/fonts/` so no page asks another site for them. |
| `src/frame.css` | The frame of an app that is a list beside what is open in it: `.t-app` (side by side, framed in the middle of a wide screen, one at a time on a phone), `.t-me` (the button that is you), `.t-bar.solid`, and the look of sheets and settings. |
| `src/tofu.css` | All of the above in one file. Link this one. |
| `<tofu-shell>` | The bar on top of every app: the app's name (and a switcher to your other apps), its pages, its actions, and who's signed in. |
| `<tofu-icon name="…">` | 84 icons from [Lucide](https://lucide.dev), the size and colour of the text around them. `icon()` gives one from script. |
| `<tofu-dictate for="…">` | A mic button beside a text box: what you say is typed in at the cursor, pressed to start and stop or held while speaking. The app hands it a `source` (a speech service's client, matching `DictationSource`); tofu has no speech code of its own. `effect` picks how it shows you are speaking: a live dot, or a halo, blob, liquid fill or spinning ring that follow how loud you are. The box is read-only while it records, the screen is kept on so a phone does not lock while you speak, problems show as a toast, and it is hidden with no source or on a page that is not https. |
| `<tofu-tree>` | Rows that hold rows: a file explorer, a folder picker, an outline. A folder opens in place and asks the app for what is in it (`tree.load = (path, from) => rows`), so tofu has no file code of its own; a long folder comes in parts with Load more, and one that cannot be read offers Try again. `choose="one"` or `"many"` makes rows choosable (`tree.chosen`, the `tree-choose` event); without it a press on a file fires `tree-open`. Where it is narrow it shows one folder at a time with the way back on top (`view` picks one). Arrow keys, Home, End and typing move in it. `reveal(path)` opens the way to a row, `refresh(path)` reads a folder again, and `folder` is the folder in front. |
| `toast()`, `ask()`, `askText()` | A message that goes away on its own (optionally with Undo), a confirm dialog, and one that asks for a line of words. Dialogs are bottom sheets on phones, and stand on the keyboard. |
| `Sheet` | A page of its own over the app, in a `<dialog>`: it rises from the bottom on a phone and is a window in the middle on a wide screen. Its pages open into each other (`push()`), Back named for the page before; Close, Escape and a press outside close it after it has moved away. |
| `Drawer`, `Desk`, `Frame` | Pages that pop out beside an app's main page on a wide screen. The drawer shows pages over the app, with Pop out; the desk is a grid of them beside the main page, resized by its gaps (one dragged near the line of another takes that line, so pages' edges end up in line; Alt held, it does not; no page gets narrower than `min`, 320px unless the app says less) and arranged by dragging a page's dots (near a page's edge it shows that edge's choices as steps, each as long as the pages it would go beside, and a box where the page would land), kept in the browser. A page may say its `class` (a list of tasks and one task are both `tasks`): a class has one place, so popped out it is in the grid and nowhere else, whatever opens one of its pages shows it there (`desk.show(ref)` does it from the app's own code), and a page of another class goes to its own. Every page's head ends with the same three buttons: Maximize, which shows the page alone until Escape, centred over the window at the size the page asks for (`size`: a width for a text, a box around a picture, or the whole window), with edges to drag, a button that fills the window, and the size a person chose kept for the next page of its kind; Pop out in the drawer, or Pop back in in the grid, which puts the page back in the drawer; and Close. Before them stand the buttons a page gives of its own (`buttons`), which on a phone and in a narrow page go under three dots, all but those marked `keep`. A page there to be glanced at may give a compact version (`compact`): a button in its head in the grid then makes it only as high as what is on it, with its head out of sight until it is pointed at, and the pages above and below it get the rest. On a phone, the main page alone and the drawer from the bottom, standing on the keyboard. A page with `fill: true` fills the room under its head and scrolls only what it chooses, as a chat does. The Desk sample shows them. |
| `Layouts` | How the pages of a `Desk` are arranged, saved under names: a button for the bar on a wide screen, whose menu lists the layouts with a small picture of each, puts the pages in the one pressed, and saves, renames and deletes them. Kept in the browser, or where the app says (`store`), so a person has them on every device. |
| `Settings` | An app's settings on a sheet: you at the top, the app's pages in groups of rows (icon, name, a few words, a value), and a row at the foot such as Sign out. On a wide screen the pages are a column beside the one open. `pageRow()` and `settingsGroup()` make the same rows on a page of the app's own. A row's icon is one of tofu's by name, or drawn by the app: `icon: () => tile("app", { src })`. |
| `tile()` | An app's icon on a tile: the picture it brings, or one of tofu's icons until the picture is there and when there is none. Small for a row, `large` for the top of a page. By hand, `<span class="t-tile"><img src="…" alt=""></span>`. |
| `editList()` | Editing a list with one edit button (the `edit` pencil): pressed, each row shows a round circle and a tap chooses the row instead of opening it, and the selection bar shows how many are chosen and what can be done to them (a button marked `data-one` only with one chosen, `data-some` only with any). Pressed again, or Escape, it stops and clears the choice. An item's own page uses the same pencil to open a `.t-menu` of what can be done to it alone, the dangerous last. The Files sample shows both. |
| `pick()` | A picker: many small things to choose one from (emoji, symbols), on a sheet, in titled groups, with a search box. The app says what there is for what is typed. |
| `viewImage()` | A picture over the whole screen, under a toolbar with its name, Download, Share (when the app gives `share`) and Close. |
| `fullScreen()` | One thing of a page (a document, a game or a video in a frame) shown alone on the screen: the whole display where the browser gives it, the window covered where it does not. It never moves in the page, so a frame does not load again. Escape, Back, a button at the top edge and a small tab on a touch screen leave (Escape not from inside a frame where only the window is covered: a page hears no keys there). |
| `drawPager()` | Fills a pager: Previous, page numbers with gaps, Next; "Page 3 of 10" on a phone. |
| `data-copy`, `data-reveal` | Copy and show/hide buttons that need no script of your own. `copy()` works over plain http too. |
| `setTheme()` | Light, dark or system, remembered in that browser. Tofu keeps the browser's own colour (a phone's status bar) matching the page. |
| `setMotion()` | Full, reduced (things fade, nothing slides), off, or what the system says, remembered in that browser. Segmented controls glide on their own. |

Menus need no script of their own. A `.t-menu` with `popover`, opened by a button with `popovertarget`, is
positioned under that button, or over it when the button is at the bottom of the screen. A menu the app opens
itself (after a hold on a button, say) is opened with `openMenu(menu, button)` and placed the same way.

## Instructions for an agent building with it

`skills/building-with-tofu/SKILL.md` comes with the package: the part to use for each thing a view needs, and
what to do when none fits. An app points its agents at it from its own instructions, at
`node_modules/tofu/skills/building-with-tofu/SKILL.md`, so the instructions are always those of the version
the app uses. Change it in the same change as the part it names.

## Using it in an app

Pin a tagged version so that changing tofu never changes an app until you choose to update it:

```sh
bun add github:jorgeper/tofu#v0.3.0
```

```html
<link rel="stylesheet" href="tofu/tofu.css">
<script type="module">import "tofu";</script>

<tofu-shell name="Photos" logo="/icon.svg" user="Ada Lovelace">
  <a slot="nav" href="/">Library</a>
  <a slot="nav" href="/albums">Albums</a>
  <button slot="actions" class="t-btn small">Upload</button>
  <script slot="apps" type="application/json">
    [{ "name": "Photos", "href": "https://photos.example.net" }, { "name": "Files", "href": "https://files.example.net" }]
  </script>

  <main class="t-page">…</main>
</tofu-shell>
```

```ts
import { ask, toast } from "tofu";

if (await ask({ title: "Delete everything?", ok: "Delete", danger: true })) toast("Deleted");
```

The shell takes more when an app needs it: `compact` keeps a short row of pages beside the name on a phone, a
child with `slot="logo"` (an inline `<svg>`, say) stands in for the logo picture, and a child with
`slot="brand"` (an `<a>` or a `<button>`) stands in for the whole name.

The app's icon in the bar is `--t-logo` across (32px): the picture, the letter that stands in when there is
none, and what is given in `slot="logo"`. The bar is no taller for it. An app that draws its own picture in a
bar it writes gives it the class `t-logo`, so that every app's icon is one size: the class sizes it and keeps
the bar from growing. `var(--t-logo)` is the size alone, for something else that has to match the icon.

The shell marks the link to the page it is on. Links that differ only by their query (`/?space=home` and
`/?space=work`) are told apart by it; the rest of the page's query does not matter, so `/albums` is still the
current one at `/albums?sort=new`. A link with an `aria-current` of its own is left as it is.

Density makes everything a little tighter, to fit more on the screen: `<html data-density="compact">` gives
three quarters of the usual room and `"dense"` a little over half. Every space token, and every padding,
margin and gap of tofu's parts, is multiplied by `--t-density`, and rows shrink with it, never under 34px.
Type and icons stay as they are. Corners get a little smaller too (the corner tokens are multiplied by
`--t-corner`, which follows the density half as far), and buttons and segmented controls stop being pills and
become rounded rectangles (`--t-r-btn`). With a mouse or a trackpad, buttons and rows also get shorter, down to
30px in compact and 26px in dense (`--t-tap`, `--t-tap-small` for a small button); a touch screen keeps 34px. The app keeps the choice and sets the attribute; space the app writes
out itself follows when it is a token or `calc(10px * var(--t-density))`, and a corner when it is a token or
`calc(14px * var(--t-corner))`.

Text has sizes of its own to choose from: `<html data-text-size="smaller">`, `"small"` and `"large"` make all
text 82%, 90% and 112% of the usual, at any density; without it nothing changes. Only text follows: every text
token is multiplied by `--t-text-scale`, and space, icons and pictures are not. Text an app sizes itself follows
when it is a token or `calc(14px * var(--t-text-scale))`. A field that is typed in stays at 16px or more on a
touch screen, where a phone would zoom into it; a field of the app's own does with
`font-size: max(var(--t-field-min), var(--t-text-md))`. From code, `setTextSize("small")` and `getTextSize()`;
what draws its text outside CSS (a terminal, a canvas) multiplies its size by `textScale()` and does it again
when `watchTextSize(fn)` calls. At `large`, the names in a list's rows, on cards and on attachments wrap, as they
would be cut sooner. The app keeps the choice and has its row in the settings.

Widths have tokens too, for the small things an app lays out itself: `--t-short-w` for a field that takes a
number or a code, `--t-label-w` for a column of labels, `--t-note-w` for a tip or a note, and `--t-cell-w` for
the most a table's cell grows to. `--t-col` is the width of a whole page's column. Density leaves them as they
are.

To keep a dark page from flashing light while it loads (and motion that was turned off from playing), put
`src/theme-early.js` in the `<head>` before the stylesheets (as a plain `<script>`, or pasted inline).
Don't add a `<meta name="theme-color">` of your own; tofu sets it.

### Fonts

`tofu.css` finds its fonts at `./fonts/` beside it. Bun serving an HTML page keeps them as files. `Bun.build`
does not: it writes every font into the stylesheet, a third of a megabyte. Build with
`external: ["*.woff2"]` and copy `src/fonts/` beside the sheet (`scripts/build-demo.ts` does this), or use
`bundleCss` below.

### A server that writes its own pages

`tofu/server` has what such a server needs, and touches no document:

```ts
import { bundleCss, iconSvg, themeEarly } from "tofu/server";

// app.css starts with `@import "tofu/tofu.css";`. The sheet is small enough to write into the page, and the
// fonts are files to serve at the paths given (each named by what is in it, so it can be cached for good).
const { css, fonts } = await bundleCss("src/web/app.css", { fontsAt: "/fonts/" });

// The theme lines for the head, and what lets them run under a Content-Security-Policy.
const early = await themeEarly();
const head = `<script>${early.code}</script><style>${css}</style>`;
const policy = `default-src 'self'; script-src 'self' ${early.csp}; style-src 'self' 'unsafe-inline'`;

// An icon that is there before any script runs.
const add = `<tofu-icon name="add">${iconSvg("add")}</tofu-icon>`;
```

The bar can be written by the server too, so that it is in the page's first answer. Put it first in the
shell (or use it with no shell at all); the shell keeps it as it is:

```html
<tofu-shell>
  <header class="t-bar">
    <div class="t-bar-in">
      <a class="t-brand" href="/"><img class="t-logo" src="/icon.svg" alt=""><span class="t-brand-name">Photos</span></a>
      <nav class="t-seg t-nav" aria-label="Pages"><a href="/">Library</a><a href="/albums">Albums</a></nav>
      <div class="t-bar-end"><button class="t-btn small">Upload</button></div>
    </div>
  </header>
  <main class="t-page">…</main>
</tofu-shell>
```

### On a phone's home screen

Give the app a manifest and icons so it opens full screen from the home screen. An iPhone needs a square PNG
for its icon (it cannot use an SVG):

```html
<link rel="manifest" href="/manifest.webmanifest">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">   <!-- 180×180 PNG -->
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
```

```json
{
  "name": "Photos",
  "display": "standalone",
  "start_url": "/",
  "background_color": "#1c1c1e",
  "icons": [{ "src": "/icon.svg", "sizes": "any", "type": "image/svg+xml" }]
}
```

`viewport-fit=cover` lets the page reach the screen's edges; tofu's bar and pages already keep clear of the
notch and the home bar.

`user` and `user-pic` are whatever your server knows about who is signed in, for example from the identity
headers an auth proxy adds to each request.

## Checking a change

```sh
bun test            # tokens defined, colours only in tokens.css, every word on a colour readable (4.5:1)
bun run typecheck
bun run shots       # every demo page, light and dark, desktop and phone, against the last run
```

`bun run shots` saves pictures the first time and, after that, lists what looks different, with a picture of
each difference in `.shots/diff/`. Run it before a change and after. `bun run shots --update` accepts the new
look. The pictures stay on your machine, since fonts differ between machines. The first time it needs
Chromium: `bunx playwright-core install chromium`.

## Rules

- **Only `tokens.css` names colours and sizes.** An app that needs a new one adds a token. A test enforces this,
  and another checks that every word on a colour can be read, in both themes.
- **Everything is in the demo.** A new component or state goes on the Components page in the same change.
- **Generic.** No app's names, words or pictures appear in tofu, the demo included. Examples use made-up
  apps and `example.net` addresses.
- **Light DOM only.** Tofu's CSS and the app's own CSS both reach everything.
- **Every class starts with `t-`**, and every variable with `--t-`, so they never clash with an app's own.

## Licence

MIT. The icons are from [Lucide](https://lucide.dev) (ISC); their licence is at the top of `src/icons.ts`. The
fonts, Nunito, Manrope and JetBrains Mono, are under the SIL Open Font License; their licences are in `src/fonts/`.
