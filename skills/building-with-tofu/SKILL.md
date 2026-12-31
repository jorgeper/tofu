---
name: building-with-tofu
description: The parts a view is assembled from in an app that uses tofu, and what to do when none fits. Use before building or restyling any screen, list, toolbar, button, menu or settings page in such an app, or when a view looks unlike its neighbours.
---

# Building a view with tofu

A view is assembled from tofu's parts, top to bottom. Each part exists once; the same need gets the same
part in every view, so the app looks like one thing. `demo/index.html` in the tofu package shows every part
with its markup, in light and dark: copy from it.

## What a page is built from

In order, each optional:

1. **The head**: the frame's own (`Frame`, `Drawer`, `Sheet`): a title and Back.
2. **One toolbar**: `.t-toolbar`.
3. **One find row**: `.t-find`.
4. **Groups**: a title, a card, a sentence. As many as the page needs.
5. **One row of actions**: `.t-cluster` of `.t-btn`.

## The part for each need

| The view needs | The part |
|---|---|
| A few words about what is here (a count, a path) and the page's actions | `.t-toolbar`: `.t-toolbar-words` on the left, `.t-btn.icon` buttons on the right, three at most, the rest in a menu behind the last |
| To find something in a long list | `.t-find`: a `.t-find-box` around an `<input>` with one icon button after it (sorting), or a `.t-seg` that filters |
| What can be done to the thing shown | `.t-menu` (a `popover`) of `.t-menu-item`, an icon before each one's words, the dangerous one last, `.danger`, under a `.t-menu-sep`. Opened by `popovertarget`, or by `openMenu(menu, button)` from script. A few quick choices go in a `.t-menu-strip` on top; a grey last line is `.t-menu-note` |
| To choose one of many small things (an emoji, a symbol) | `pick()`: a sheet with a search box and titled groups |
| A picture shown whole | `viewImage()`: over the whole screen, under a toolbar with its name, Download, Share and Close. Pass `share` only where the app can share (`navigator.canShare`), with nothing in its place elsewhere |
| One thing of a page alone on the screen (a document, a game or a video in a frame), with nothing of the app around it | `const alone = fullScreen(content)`: put `alone.stage` where the content would go, in a column with a height (a page with `fill: true`, say), and call `alone.enter(button)` from the press on a Full screen button (the icon `window-fill`; in a page's head, `buttons` with `keep: true` and `press: (_, from) => alone.enter(from)`). The ways back come with it. Drawing the page again without the same stage leaves, so keep the stage while its content is the same. A toast is not seen over it. An app that leaves by itself waits for `await alone.leave()` before it goes to another address. For a picture alone, `viewImage()`; for a page with its head, Maximize |
| A page of its own over the app | `Sheet` |
| Pages that open beside the app's main page on a wide screen | `Drawer` and `Desk`, each page named by a ref and drawn by the app's lookup; a row opens another with `frame.push(ref)`. Pages that are short menus and lists may get narrower than 320px, so more fit beside each other: `min: 240` on the `Desk` |
| Pages of one sort that share one place (a list and each thing in it) | the same `class` in what the lookup gives for them: popped out, they are in the grid only, and whatever opens one shows it there. From the app's own code, `desk.show(ref)` first, and open the page yourself only when it says false. A list and its things can be two classes, with `desk.elsewhere = null`: a thing opens in the list's page, and Pop out in the head gives it a page of its own, where the next thing opens |
| Sorts of pages told apart at a glance when several are side by side | `ground` in what the lookup gives for a page: `"desk"` for the app's main page (part of the desk, no card round it), `"card"` for pages of one sort (conversations, say), `"raised"` for the others (lighter, with a shadow). Shades only, no colour; the surfaces inside a page follow its ground. Seen only in the grid on a wide screen |
| To see one page alone, to move it beside the main page or back, to close it | the three buttons every page's head ends with: Maximize, Pop out (in the drawer) or Pop back in (in the grid), Close. Nothing to add, and no button of the app's own for any of them (`desk.maximize(id)`, `desk.restore()`, `desk.popIn(id)`, `drawer.maximize()` from script; `desk.dock` to choose where a page popped back in opens) |
| Buttons of the app's own for one page of a `Drawer` or `Desk` (Download, Copy link) | `buttons` on the page: `{ label, icon, press: (frame, from) => … }`, or `{ label, icon, href, download }` for a link. They stand in its head before Maximize, Pop out and Close; no toolbar that names the page again. `keep: true` on the one or two that stay in sight on a phone and in a narrow page: the others go under three dots by themselves. For a button that changes, give it anew and redraw. The app's main page has no head while it is alone or on a phone: its buttons go in the bar |
| A page shown alone (Maximize) at a size that suits it, not over the whole window | `size` on the page: `{ width: 760 }` for a text, `{ width, height: "content" }` for a box around a picture or a short page (say it once the picture's size is known: it is read at each draw), `"full"` for a board, code, or anything that uses all the width. Without one: 820px wide, the window's height. The edges that drag, Fit and the button that fills the window come with it; nothing to add. `size.keep` names what a size the person chose is kept under when not the page's kind (one name for all pictures of one thing, say). To keep the sizes somewhere other than the browser: `desk.sizes`, `desk.sizesAs(kept)`, and the desk's `"sizes"` event |
| A page beside the others that is only glanced at (a few meters, a small graph), in as little room as it needs | `compact` on the page: a function like `draw`, giving a few lines that say what they are about without the title. In the grid its head then has a button that makes it compact, and full again; nothing to add. Compact, it is as high as what is on it and has no head until it is pointed at (a small handle brings it on a touch screen). Its first lines are under the head then, so put nothing there that must be pressed. `desk.compact(id, on)` from script. Kept with the arrangement |
| To save how the pages of a `Desk` are arranged under names, and bring it back | `new Layouts({ desk, key: "photos.layouts" }).button()` in the bar, beside `desk.arrangeButton()`: its menu saves, chooses, renames, saves over and deletes them, and it hides itself on a phone. Kept in the browser; for all of a person's devices give `store: { load, save }`, whose `save(list, change)` returns a promise that fails when it could not be kept, and call `layouts.take(list)` when another device changed them. `layouts.use(name)` chooses one from script |
| One arrangement kept and brought back by the app itself, without names or a menu | `desk.arrangement` gives it, plain enough for JSON; `desk.arrangeAs(kept)` puts the desk in it at once |
| A button | `.t-btn`: `.primary` for the page's one main action, plain for the others, `.small` inside a card or a bar, `.icon` in a toolbar, `.risk` for what stops or removes (the dialog that confirms has the `.danger` one) |
| A question answered with a small control instead of typing, in a message or anywhere (always a shortcut: typing the answer must still work) | The answer part for its shape, each giving back a value and one line of words, and locked by `answered()`: `checklist()` several of a list, `slots()` times in a grid, `chooseOne()` one of a few side by side, `draft()` words to edit then use, `form()` a few fields, `eachRow()` the same few choices on every row, `findPick()` one of many with a filter, `compare()` options as a table's columns, `order()` rows put in order. `track()` is a checklist that keeps its ticks |
| To ask before something dangerous, or for a line of words | `ask()`, `askText()` |
| To ask the reader to decide something in the flow of a page or a conversation (approve a change, allow a step) | `.t-ask`: `.t-ask-head` (a `.t-chip` and `.t-ask-meta`, where it comes from), `.t-ask-q` the question, `.t-ask-body` a summary (`.folded` for two lines, with a `.t-ask-fold` button, Show more), what is attached, `.t-ask-note` what a yes means, `.t-ask-acts` of `.t-btn` (the yes `.primary`). `.waits` while it waits for an answer; once answered, drop `.waits` and put the answer and its time in `.t-ask-said` as a `.t-chip ok` |
| A file or a page attached to a message or a question, which opens it | `.t-attach` (a `<button>` or an `<a>`) in a `.t-attach-list`: `.t-attach-thumb` (an `<img>`, or two or three letters; `.tall` for a page), `.t-attach-words` with `.t-attach-name` and `.t-attach-meta`, and a `.t-chev`. `.compact` on it, or on the list, makes each a pill with its name alone, side by side, for where room is short |
| Answers to a question, to choose one with a press or its number | `.t-choices` of `.t-choice`: a `.t-choice-key` (1, 2, 3) and a `.t-choice-label`. `.first` on the one Enter sends; `.open` to answer in one's own words (`aria-pressed` while typing, with `.own` on the group); `.more` to ask for more to go on instead of answering. `.t-choices.row` for short answers side by side |
| A list of things | `.t-list` of `.t-item`: `.t-item-lead` (a dot, a tile, an avatar), `.t-item-main` with `.t-item-title` and one `.t-item-sub` (chips at its end), `.t-item-end` (a value, a count), and a chevron when the row opens something. `.t-list.pictures` when rows start with a picture to look at, not a mark. `.past` for what is finished, `.wrap` for a sentence, `.more` for "Show 20 more" as the last row |
| To choose several rows and act on them | `editList()`: the pencil, a circle on each row, the selection bar |
| The state of something that runs | `.t-dot`: `.busy`, `.warn` (waits for you), `.done`, `.danger`; `.live` while it is happening |
| How many wait for you | `.t-count` |
| A label on a thing | `.t-chip`: grey for a label, a colour only for a state (`.ok`, `.warn`, `.danger`) |
| Kinds of thing told apart by colour alone (the kinds of row in a log, say) | `.t-chip` in a palette colour: `.accent`, `.red`, `.green`, `.yellow`, `.blue`, `.magenta`, `.cyan` (`--t-pal-*`). The person picks the palettes: `PALETTES` lists them, `swatches(id)` shows one, `setPalette(id)` uses one, in light and in dark |
| A title over a card | `.t-group-title`, with `<small>4</small>` for a count and an icon before the words for a lock |
| A sentence that explains a card | `.t-group-foot`, under the card, one a card |
| Settings | `.t-group-body` of `.t-row`: a name, a few words, then a switch, a value or a chevron. `Settings`, `pageRow()`, `settingsGroup()` |
| The icon of an app (or of anything that may bring a picture of its own) in a list, a row or at the top of its page | `tile("app", { src })`: the picture on a tile, with the `app` icon until it is there and when there is none. In a `.t-item-lead`; as `icon: () => tile("app", { src })` in `pageRow()` and in a page of `Settings`; `large: true` at the top of a page. By hand, `<span class="t-tile">` (`.large`) with an `<img alt="">` or a `<tofu-icon>` in it. Never a size or a corner written out. For the app's own icon in the bar, the row below on `--t-logo` |
| A choice of two to four | `.t-seg`; `.fill` in a setting's own row or in the find row |
| The theme choice in settings | `themePicker()`: System, Light and Dark, already wired. Put it at the end of a `.t-row` |
| On or off | `.t-switch` |
| Labels and their values | `.t-details` |
| Nothing to show | `.t-empty` |
| Anything that takes time: a read, a save, a press that starts something | `during(promise, { on })`, and nothing else: no spinner of the app's own, no timer, no "Loading…" put up at once. It holds the thing at once, shows an indicator only after 0.3 s, keeps it at least 0.5 s, says after 8 s that it takes long (`slow`), and ends with a tick or with the reason and Try again (`again`). The indicator follows from `on`: a button, card or tile gets a light round its edge; a row, a switch, a select or a chip a line under it, or under the row it is in; an empty view its `words` and the shape of what comes; a view with content a line along its top while the content stays; no `on` a hairline at the top of the window. Draw the result with `.done(draw)`, which runs only when it went well; `.settled` is the promise, for an app that also wants the failure. A switch or a select moves at once and goes back only when `.settled` fails |
| An app that draws its whole page again from what it knows, its indicators with it, so that nothing `during()` drew would last | Its own `mark()`, line or busy button, held back with `late(node, since)` (`since` is `Date.now()` when the wait began, kept by the app), and its answers through `held(promise)` so one that was shown is seen long enough |
| A failure that is no longer the view's own: the person chose something else (another folder, another account) and what was asked before is cleared | `.forget()` on what `during()` returned: the reason left beside the control, with Try again, is taken away (or the toast, when the whole window waited). Called while the work still goes on, its failure is not said when it comes. Not needed before a new wait on the same control, which takes the old reason away itself |
| How far along, when that is known | `.to(0.42)` on what `during()` returned: the edge or the line fills. Never a made-up percentage |
| One press that does several things | `steps: [names]` in `during()` on a card, and `.step(n)` as each ends; by hand, `<ol class="t-step-list">` with `.done` and `aria-current="step"` |
| The mark that moves in place, by hand (beside words that say what is going on) | `mark()`, or `<span class="t-spinner">`: a tile that inches round a square, the one mark for every wait; `.small`, `.big`, `.busy` |
| The shape of what is loading, by hand | `shape(lines)`, `.t-skeleton` |
| The connection to the server is lost, or back | `const online = connection()`, then `online(false)` and `online(true)`: a pill at the top after 2 s without one |
| Something happened | `toast()`; `.t-banner` for what stays true |
| A colour, a size, a corner, a font | a `--t-…` token from `tokens.css`, named directly |
| How wide a small thing is, or may grow | A measure token, never a width written out: `--t-short-w` a field for a number or a code, or a name cut short in a bar; `--t-label-w` a column of labels; `--t-note-w` a tip or a note; `--t-cell-w` the most a table's cell grows to. Take the nearest one by what the thing is, as `max-width` (as a column's width for labels). Where a phone may have less room, a note is `min(var(--t-note-w), 100%)`; a cell takes the token alone (a percentage there takes the limit away), in a table inside a box with `overflow-x: auto`. A whole page's column is `--t-col` |
| The app's icon in the bar | `<tofu-shell logo="/icon.svg">` draws it, or the first letter of `name` with no `logo`; a child with `slot="logo"` (an inline `<svg>` the app colours or moves) stands in for the picture. All are `--t-logo` across (32px), the same in every app. A picture the app draws in a bar it writes itself takes the class `t-logo`, on the picture inside the `.t-brand`: the class sizes it and keeps the bar from growing, so never a size written out. `var(--t-logo)` is the size alone, for something else that has to match the icon |
| Less room around things, to fit more (a density setting) | `data-density="compact"` or `"dense"` on `<html>`. A padding, margin or gap the app writes out shrinks with the parts when it is `calc(10px * var(--t-density))` or a space token; a corner it writes out, when it is `calc(14px * var(--t-corner))` or a corner token. A button of the app's own that should look like tofu's takes `--t-r-btn`: a pill, or a rounded rectangle when tighter, and `min-height: var(--t-tap)`: 34px on a touch screen, less with a mouse when tighter |
| Smaller or larger text, as the person chose (a text size setting) | `setTextSize("smaller" \| "small" \| "normal" \| "large")`, or `data-text-size` on `<html>`; the app keeps the choice. Do not redefine the `--t-text-…` tokens. Text the app sizes itself follows when it is a text token or `calc(14px * var(--t-text-scale))`, and a field typed in when it is `max(var(--t-field-min), …)`. Text drawn outside CSS (a terminal, a canvas): its size times `textScale()`, again on `watchTextSize(fn)` |
| An icon | `<tofu-icon name="…">` |

## The rules

- **Look before building.** Find the row of the table that names the need, and the part's markup in the demo.
- **Everything belongs to a page.** A thing with something to do to it has a page of its own, opened from its
  row; nothing opens in place under a row, and nothing floats that is not a menu, a sheet, a dialog, the viewer or the stage of `fullScreen()`.
- **No colour written out.** Every colour is a token of `tokens.css`; one that is missing is added there, under
  a name that says what it is for.
- **The same pattern everywhere.** What does the same thing looks and behaves the same in every view. A
  list's rows carry no buttons: what is done to a thing is on its own page, and the row opens it.
- **When no part fits, add the part.** To tofu when any app could use it: named for what it is, with its
  changelog line and its place in the demo, in the same change as the view that needs it. As one shared part
  of the app when it is that app's alone.
- **When a part is nearly right, change the part** for every view that uses it. A copy bent for one view is
  the one-off this skill exists to prevent.
- **Say it in the commit**: which parts the view is built from, and what was added to tofu for it.

Done when every element of the view is a part from the table or a part added by this change, and the view
has been looked at beside its neighbours at a phone's width, wide, in light and in dark.
