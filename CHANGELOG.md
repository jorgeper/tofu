# Changelog

## Unreleased

## 0.37.0 (2026-12-30)

### Added

- A person can choose how large the text is. `<html data-text-size="smaller">`, `"small"` or `"large"`, or
  `setTextSize()`, makes all text 82%, 90% or 112% of the usual, at any density; space, icons and pictures stay
  as they are, and a page that sets none looks as before. On a touch screen a field that is typed in stays at
  16px or more. At `large`, the names in a list's rows, on cards and on attachments wrap instead of being cut.
  An app that draws text outside CSS reads `textScale()` and hears of a change with
  `watchTextSize()`. An app that multiplied the `--t-text-…` tokens itself can drop that. The app keeps the choice.
- `--t-text-scale` and `--t-field-min`, for text and fields an app sizes itself.
- A page of the desk may have a compact version: `compact` in what the lookup gives for it draws it. Its head
  then has a button that makes it compact, and one that makes it full again. A compact page is only as high as
  what is on it, also when that changes, and the pages above and below it get the rest. Its head is out of
  sight and comes over the page, moving nothing, when the pointer is on it or the keyboard's focus is in it; on
  a touch screen a small handle brings it. Which pages are compact is kept with the arrangement
  (`desk.arrangement` has a new optional part, `compact`). `desk.compact(id, on)` does it from script. Pages that
  give no compact version are as before.
- Two icons: `compact` and `full`.
- `Layouts`: the arrangements of a `Desk` saved under names. `new Layouts({ desk, key }).button()` is a button for
  the bar, there on a wide screen only, whose menu lists the layouts, each with a small picture of where its pages
  are, and marks the one in use. A press on one puts the pages in it at once; from the menu the open pages are
  saved under a name, and a layout is renamed, saved over (after asking) and deleted. They are kept in the browser,
  or where the app says, with a `store` that loads and saves the list, and `layouts.take(list)` shows a list that
  another device changed. An app that built such a menu on `desk.arrangement` can drop it.
- Two icons: `layouts` and `save`.

### Fixed

- `min` on a `Desk` is now how narrow its pages get when they are laid out too, not only while a gap is dragged:
  with `min: 240`, more pages that are short menus and lists fit beside each other before the desk scrolls. An
  app that says nothing keeps 320px. An app that set `min` already sees it take effect now.
- The pages beside a maximized one no longer move or change size under it.
- The ring around a page of the desk plays once each time the page is pointed to (`desk.flash()`, `desk.show()`).
  It played again around every page pointed to before when a page was closed, added or moved, and when the
  window became narrow and wide again.
- Pages stacked in a column on the desk are no longer covered by the page beside them, nor by the one below:
  a column or a row of pages is never smaller than what is in it, at any depth, and when there is no room the
  desk scrolls.

## 0.36.0 (2026-12-25)

### Added

- `fullScreen(content)`: one thing of a page (a document, a game or a video in a frame, say) that can be shown
  alone on the screen. Put the `stage` it gives back where the content would have gone, and call
  `enter(button)` from a press. It gets the whole display where the browser gives it, and covers the window
  where it does not (an iPhone). The content is never moved, so a frame does not load again. Escape, the
  browser's Back, a button that slides in at the top edge with a mouse and a small tab that stays there on a
  touch screen leave, and the focus goes back to the button that opened it.
- `tile("app", { src })`: an app's icon on a tile, for a list of apps. It shows the picture the app brings, and a
  general drawing until the picture is there, when there is none, or when it cannot be read. It is small for a
  row, and `large: true` for the top of a page. By hand, a `.t-tile` takes an `<img>` in place of an icon, and
  `.large`.
- `pageRow()` and the pages of `Settings` take an icon the app draws, as well as the name of one:
  `icon: () => tile("app", { src })`.
- An icon that means an app: `app`.

## 0.35.0 (2026-12-25)

### Added

- `--t-logo` (32px): how large the app's icon in the bar is. An app that draws its own picture in a bar it
  writes gives it the class `t-logo` in place of a size of its own: the class sizes it and keeps the bar from
  growing. `var(--t-logo)` is the size alone, for something else that has to match the icon.
- A page of the drawer or the grid may have buttons of the app's own in its head: `buttons` in what the lookup
  gives for it, each with a label, an icon, and a press or a link (one that downloads, too). They stand after
  the title, with a thin line between them and Maximize, Pop out and Close, wherever the page is shown. On a
  phone, and in a narrow page, the ones marked `keep` stay in sight and the others go under three dots (a
  single other one stays in sight too); a long title is cut short before a button is. An app with a toolbar
  under the head that named the page again can drop it. A page that gives none looks as before.

### Changed

- The app's icon in the bar is larger: 32px, where it was 26px. The picture, what is given in `slot="logo"`
  and the letter shown when an app has no icon are all that size, and the bar is as tall as before. The name
  beside it starts 6px further right, so a compact bar has 6px less room on a phone.

### Fixed

- A bar whose app has no icon is no longer taller than the others: the letter that stands in for the icon
  made it 40px where it is 34px.

## 0.34.0 (2026-12-23)

### Added

- Four tokens for how wide a small thing is, so an app no longer writes those widths out: `--t-short-w` (120px)
  for a field that takes a number or a code, `--t-label-w` (160px) for a column of labels, `--t-note-w` (320px)
  for a tip or a note, and `--t-cell-w` (448px) for the most a table's cell grows to. They stay the same at
  every density.
- What `during()` returns has `forget()`: it takes back the reason a failed wait left beside its control, with
  Try again, or the toast that said it when the whole window waited. For a view that moved on: when the
  person chooses something else and the app clears what was asked before, the failure of that goes too.
  Called while the work still goes on, the failure is not said when it comes.

### Fixed

- `<tofu-dictate>` keeps the screen on from the press until it is idle again, so a phone no longer locks in
  the middle of dictating and cuts it off. Once it stops, the phone locks after its usual time. In a browser
  with no screen wake lock, dictation works as before.
- The bar no longer marks two links as the current page when they differ only by their query (`/?space=home`
  and `/?space=work`): a link with a query is current only when the page's address has that query too. An app
  that wrote `aria-current` itself to get round this can stop.
- On a sheet, a long page title no longer squeezes Back to one letter on a phone, or runs under Close: the
  title shortens first, and Back keeps its label.
- A wait that `during()` starts on a control while an earlier one there still goes on keeps its line and its
  hold when the earlier one ends. Before, the earlier one took them away with its own.
- `during()` takes a `<select>` as `on`: the line is drawn on the row the select is in, as for an input. Before,
  it was put inside the select itself, so an app had to give the row instead.

## 0.33.0 (2026-12-21)

### Added

- `themePicker()` gives the theme choice for a settings row: System, Light and Dark, with the one in use on.
  Choosing one sets the theme, and it follows a change made anywhere else. An app no longer wires its own.

## 0.32.0 (2026-12-19)

### Added

- A page of the desk can say how high it sits, so that sorts of pages side by side are told apart by their
  shade: `ground: "desk"` makes it part of the desk itself, with no card round it (an app's main page),
  `"card"` a card just over the desk, and `"raised"` a lighter card with a shadow. Lists, groups and the other
  surfaces inside a page follow its ground. A page that says none looks as before.

### Changed

- Arranging the desk is easier to read: two things are drawn while a page is carried, both blue. Near a page's
  edge, the choices of that edge are steps, each as long as the pages it would go beside, the one a drop takes
  stronger, in place of the thin boxes on all four edges. And a dashed box shows where the page would land,
  which says "Swaps with" and the other page's name when the two would change places. Nothing changes for an
  app's code.

### Fixed

- Arranging the desk: a page can be dropped beside only some of the pages in a line. Under four columns it can
  go below one, two, three or all of them, counted from either end, and the same beside pages stacked in a
  column. Before, it was one page or the whole line. The pages beside the new group keep their size.

## 0.31.0 (2026-12-17)

### Added

- One call shows every wait: `during(promise, { on })`. The thing pressed is held at once; an indicator comes
  only after 0.3 seconds, so a quick answer never flashes one, and stays at least half a second once seen.
  After 8 seconds it says that it takes long, and it ends with a tick, or with the reason and Try again where
  it was asked. The indicator follows from what `on` is: a light round the edge of a button, a card or
  a tile; a line under a row, a switch or a chip; the words and the shape of what comes in an empty view; a line along
  the top of a view that keeps its content; a hairline at the top of the window. `.to()` fills it when how far
  is known, and `steps` with `.step()` names the steps of one press in a card. `WAIT` holds the times.
- `.t-trace`, the light round an edge, and `.t-step-list`, steps by name, for an app that draws them itself;
  `mark()` and `shape()` make the turning mark and the shape of a page; `.t-progress.edge.above` and
  `.t-progress.top` put the line along the top of a thing or of the window.
- `late()` and `held()`, for an app that draws its page again from what it knows and its indicators with it:
  the same times, for a mark, a line or a busy button it makes itself.
- `connection()` says that the connection to the server is lost, in a pill at the top, only after two seconds
  without one, and says when it is back.

### Changed

- The spinner is a tile that inches round the corners of a square, thinning as it stretches and fattening as
  it gathers, instead of a ring: `.t-spinner` as before, with `.small`, `.big` and `.busy`. It is the one
  mark for every wait, the step being done in `.t-step-list` included, whose other marks are squares to
  match. An app that set the ring's `border-width` can drop that line.
- A busy button (`aria-busy="true"`) keeps its words, and a light runs round its edge, instead of the words
  making way for a spinner.

## 0.30.0 (2026-12-16)

### Added

- A card that asks the reader to decide something: `.t-ask`, with a label and where it comes from, the
  question, a summary that can fold to two lines behind Show more, what is attached, what a yes means, and
  its buttons. `.waits` gives it a warm edge while it waits for an answer; `.t-ask-said` shows the answer once
  given.
- A tile for a file or a page attached to a message, which opens it: `.t-attach` in a `.t-attach-list`, with a
  picture or a few letters (`.tall` for a page), a name and a few words. `.compact` makes it a pill with the
  name alone.
- Answers to a question as pills to press: `.t-choices` of `.t-choice`, each with its number (`.t-choice-key`). `.first`
  marks the one Enter sends, `.open` is for answering in one's own words (the others step back while the group
  is `.own`), `.more` asks for more to go on, and `.t-choices.row` lays short ones side by side.

## 0.29.0 (2026-12-16)

### Added

- `checklist()`: a question's answer as rows to tick, any number of them, and one button that sends them, small
  enough for a message in a conversation. It gives back what was ticked as places in the list and as one line
  of words ("Weekly review and Design crit"), so an app can send the answer as if it were typed. `answered()`
  locks it as it was answered, by the list or in words typed elsewhere. `joinWords()` and `answerOf()` make
  the line of words on their own.
- Nine more answer parts, each giving back a value and the same as a line of words, and each locked by
  `answered()`: `slots()` (times in a grid, any number picked), `chooseOne()` (one of a few, as cards side by
  side), `draft()` (words to edit in place, then use), `form()` (a few labelled fields), `eachRow()` (the same
  few choices on every row), `findPick()` (one of many, with a filter box), `compare()` (options as the columns
  of a small table, a pick under each), `order()` (rows dragged, or moved with buttons, into an order) and
  `track()` (a checklist that keeps each tick, with a bar of how far along it is). `slotWords()`,
  `formWords()`, `eachWords()`, `orderWords()` and `matches()` make the words and the filter on their own.

## 0.28.0 (2026-12-15)

### Added

- A page says the size it would like when it is shown alone (Maximize): `size` on what the app says a page is.
  `{ width: 760 }` for a text that reads well, `{ width, height: "content" }` for a box around a picture or a
  short page, `"full"` for the whole window. It is read each time the page is drawn, so a page may say it once
  it knows.
- A page shown alone is resized by dragging its left, right or bottom edge, or a bottom corner; it stays
  centred. The right and bottom edges take the arrow keys. Its head has a button that fills the window and
  goes back, which a double-click on the head does too.
- The size a person chose is kept, by the page's kind or the name the page gives (`size.keep`), so the next
  page of that kind opens as the last one was left. Fit, in the head, goes back to the size the page asks for,
  and so does a double-click on an edge. A desk with a `key` keeps the sizes in the browser; an app that keeps
  them elsewhere reads `desk.sizes`, gives them back with `desk.sizesAs()`, and hears `"sizes"` when one
  changes.
- Two icons: `window-fill` and `window-fit`.

### Changed

- Maximize no longer covers the whole window by default. A page that says no `size` is shown 820px wide and as
  tall as the window, centred. To keep a page as it was, give it `size: "full"`. The drawer's maximized page
  follows the same rules.

## 0.27.0 (2026-12-13)

### Added

- With a mouse or a trackpad, compact and dense make buttons and rows shorter too: the least height of a thing
  pressed is `--t-tap` (34px, 30px in compact, 26px in dense) and of a small button `--t-tap-small` (28px,
  25px, 22px). A touch screen keeps 34px and 28px. An app's own buttons follow with `min-height: var(--t-tap)`.

## 0.26.0 (2026-12-13)

### Added

- In compact and dense, corners get a little smaller with the room around things, and buttons and segmented
  controls become rounded rectangles instead of pills. `--t-corner` says how much (1 at the usual density):
  a corner an app writes out follows as `calc(14px * var(--t-corner))`. `--t-r-btn` is a button's corner, for
  an app's own buttons that should match tofu's.

## 0.25.0 (2026-12-13)

### Changed

- A palette named Tofu, with tofu's own colours (`--t-purple`, `--t-danger`, `--t-ok`, `--t-warn`, `--t-busy`,
  `--t-pink`, and `--t-orange` in the cyan place), is now first in `PALETTES` and the default, in place of Black
  Sun: a page with no `data-palette` has its chips as they were before palettes. Tofu keeps its own light
  colours on a light page. A palette may now give its light colours (`--pal-light-*`); the others still get a
  shade darker. An app that wants Black Sun says so with `setPalette("black-sun")`.

## 0.24.0 (2026-12-13)

### Breaking

- One palette for both modes, instead of one for dark and one for light: `setPalette(id)` and `data-palette` on
  `<html>` replace `setPalettes({ dark, light })`, `data-palette-dark` and `data-palette-light`, and
  `DEFAULT_PALETTES` is now `DEFAULT_PALETTE`. Gruvbox Light and Solarized Light are gone, and a palette has no
  `mode`. On a light page the palette's accent and six colours (`--t-pal-*`) are a shade darker, so chips in
  them can be read there. An app that used 0.23.0's palettes calls `setPalette` with the one palette instead.

### Added

- Density: `<html data-density="compact">` or `"dense"` leaves less room around everything, to fit more on
  the screen. The space tokens and every padding, margin and gap of tofu's parts shrink (to three quarters, or
  a little over half), and rows with them, never under 34px; type and icons stay as they are. The app keeps
  the choice. Space the app writes out itself follows when it is a token or multiplied by `--t-density`.
  Without the attribute nothing changes.

## 0.23.0 (2026-12-13)

### Added

- The desk's pages are easily made the same size: a gap dragged to within 8px of where one of its two
  neighbours is as wide (or as tall) as another page of the same row or column stops there, exactly, and the
  page it is now like is outlined. It also stops where the two are as big as each other, and where one takes
  an equal share of the whole row, so three columns are made equal in two drags. A stop right where the drag
  began holds nothing back until the gap has been away and comes back. Alt held: no stops, as before. Nothing
  to change in an app.
- An app can keep the desk's arrangement and bring it back: `desk.arrangement` gives it (which pages are in
  the grid, where, how big, and the pages each one holds), plain enough for JSON, and `desk.arrangeAs(kept)`
  puts the desk in one at once, with no reload. So an app can save arrangements under names and switch
  between them.
- Palettes: twelve named colour sets, like a terminal's themes (Black Sun, Black Sun TUI, Monokai, Dracula,
  Gruvbox Dark and Light, Solarized Dark and Light, Nord, Tokyo Night, Catppuccin Mocha, One Dark), for things
  told apart by their colour. The `--t-pal-*` tokens (bg, fg, accent, red, green, yellow, blue, magenta, cyan)
  and chips in them (`.t-chip.red` and the rest) follow the palette chosen for the page's mode:
  `setPalettes({ dark, light })` picks one for dark and one for light, Black Sun and Solarized Light when none
  is picked. `PALETTES` lists them, and `swatches(id)` (`.t-swatches`) shows one as a strip of its colours,
  for a list to choose from. Nothing to change in an app.

## 0.22.0 (2026-12-12)

### Added

- The viewer can offer Share, after Download: give `viewImage()` a `share` function, called when the icon is
  pressed. The picture stays open. Pass it only where the app can share (a phone's share sheet, mostly);
  without it the viewer is as it was.

## 0.21.0 (2026-12-12)

### Added

- The desk's pages line up when resized: a gap dragged to within 8px of the line of another gap that runs
  the same way takes that line, exactly, and the gaps now in line light up. Dragging on leaves the line, and
  with Alt held the gap goes just where the pointer is. Nothing to change in an app.

## 0.20.0 (2026-12-12)

### Added

- A page of another class can open in place in a page of the grid: set `desk.elsewhere` to `null`. It was
  always sent to the drawer when its class had no page in the grid. The head then has Pop out, which gives
  the pages of that class a page of their own beside this one, and this one goes back to where it was. From
  then on pages of that class open there. For an app whose list and its things are two classes: a thing opens
  in the list's page until the person pops it out.

### Changed

- A page of the grid holds the class it started with (`frame.held`), whatever is opened in it after. It held
  the class of the last page opened in it.

## 0.19.0 (2026-12-12)

### Changed

- The pages of the desk keep the same room from its top edge as from the other three. There was none at the
  top, which showed when the desk starts at the top of the window, with no bar over it.

### Fixed

- A page opened again while its class's page in the grid shows another one on top of it is gone back to. It
  was only pointed to when it was the page the grid's page started from, and opened a second time on top
  otherwise. `frame.backTo(ref)` does it for a frame.

## 0.18.0 (2026-12-12)

### Added

- Every page's head ends with the same three buttons. In the drawer, on a wide screen: Maximize, Pop out,
  Close. In the grid: Maximize, Pop back in, Close. The main page has Maximize alone.
- Pop back in, on a page of the grid: the page leaves the grid and opens in the drawer, with the pages under
  it, so Back still works. `desk.popIn(id)` does it from script. `desk.dock` is where the page goes: the drawer
  sets it, and an app may set its own (to put its menu under the pages, say).
- Maximize in the drawer: its page is shown over the whole window until Escape or the button again; closing the
  drawer ends it. `drawer.maximize()`, `drawer.maximize(false)` and `drawer.maximized` go with it.
- An icon, `pop-in`, beside `pop-out`.

## 0.17.0 (2026-12-12)

### Added

- Classes of page: a page may say its `class` in what the app's lookup gives for it (a list of tasks and one
  task are both `"tasks"`). A class has one place. Once popped out, its pages are in the grid and nowhere else:
  a row for one of them, in the drawer or on another page, shows it in that page of the grid, which is pointed
  to with a ring, and the drawer closes. A page of another class than the one it is opened from goes to its
  class's page in the grid, or into the drawer when it has none. Only the pages of the class leave the drawer
  on Pop out, not the menu under them. `desk.show(ref)` does the same from the app's own code (true when the
  page was shown in the grid), and `desk.holder(class)` says which page of the grid holds a class.
- Maximize, in the head of every page in the grid: the page is shown alone over the whole window, with the rest
  dimmed under it, until Escape, the button again or a press beside it. The arrangement does not change, and
  what is in the page (a frame, a video, where it was scrolled to) stays as it was. `desk.maximize(id)`,
  `desk.restore()` and `desk.maximized` go with it.

### Changed

- A page with a class that is opened inside a page of the grid has no Pop out of its own: it stays with its
  class. Pages with no class are as before.
- An arrangement kept in the browser from before, with two pages of what is now one class, comes back with the
  first of them.

## 0.16.0 (2026-12-12)

### Added

- `.t-list.pictures`: a list whose rows start with a picture to look at (56px) in place of a mark (30px). The
  picture is fitted whole into its slot, and the line between rows starts where the words do.
- A strip in a menu, `.t-menu-strip`: a row of things to press at the top of any menu (reactions, a few quick
  choices), the one chosen marked with `aria-pressed="true"`. Pressing one closes the menu, as an item does. And
  `.t-menu-note`, a grey last line in a menu.
- A picker, `pick()`: many small things to choose one from (emoji, symbols), on a sheet, in titled groups, with
  a search box. The app says what there is for what is typed; tofu has no list of its own. `closePick()` closes
  it with nothing chosen.
- A viewer, `viewImage()`: a picture over the whole screen under a toolbar with its name, Download and Close.
  `closeViewer()` and `viewerOpen()` go with it.
- Tokens for a conversation: `--t-mine` and `--t-on-mine` (what the person said themselves), `--t-choice` (an
  option offered or chosen), `--t-quote` (the rule beside quoted words), `--t-off` (a round control with nothing
  to act on yet). And `--t-orange`, `--t-warn-fill` (the warning colour where nothing is written in it),
  `--t-paper` and `--t-ink` (something shown as it was made, whatever the theme).

## 0.15.0 (2026-12-12)

### Added

- A toolbar for a page, `.t-toolbar`: the one row under a page's head, with a few words on the left
  (`.t-toolbar-words`: a count or a path) and icon buttons on the right, which have no fill until pressed.
- A find row, `.t-find`, under the toolbar of a page with a long list: a search box (`.t-find-box` around an
  `<input>`) with one icon button after it, or a `.t-seg` that fills the row.
- `.t-btn.risk`: red words on the plain button, for something dangerous that will still be asked about. The
  filled `danger` button is for the dialog that confirms.
- Two more states for `.t-dot`: `busy` (being worked on now, in the new `--t-busy`) and `done` (a ring with
  nothing in it). With `warn` and `danger` they are the four states of something that runs.
- `.t-count`: a number on the accent, for what waits for you, at the end of a row or beside a name.
- A list's row can carry chips at the end of its second line (`.t-chip` in `.t-item-sub`), and a list with more
  to show can end in a row that shows it: `.t-item.more`.
- `.t-item.past`, a grey title for a row whose thing is finished or old, and `.t-item.wrap`, for a row whose
  words are a sentence and are read whole.
- A skill for agents that build with tofu comes with the package, `skills/building-with-tofu/SKILL.md`: the
  part to use for each thing a view needs, and what to do when none fits.
- `.t-seg.fill`: a segmented control as wide as what it is in, its choices sharing the width.
- `openMenu(menu, button)` opens a `.t-menu` from the app's own script (after a hold on a button, say), placed
  as one opened by a `popovertarget` is.
- A `.t-group-title` can carry a count (`<small>4</small>` after the words) and an icon before them, such as a
  lock over what cannot be changed here.

### Changed

- A `.t-menu` whose button is at the bottom of the screen opens over the button instead of running off the
  screen.

### Fixed

- On the desk, a page left alone after a neighbour is closed fills the whole width again. A page that had been
  dragged narrower than its neighbour kept that share, and stopped short of the edge with nothing beside it.


## 0.14.1 (2026-12-10)

### Fixed

- `<tofu-tree>` showing one folder at a time: two or more folders deep, Back and the names in the path did
  nothing unless they led to the top. They now go to the folder they name.

## 0.14.0 (2026-12-10)

### Added

- `<tofu-tree>`: rows that hold rows, for a file explorer, a folder picker or anything nested. A folder opens in
  place and asks the app for what is in it: `tree.load = (path, from) => rows`, where a row is `{ id, name,
  folder?, icon?, end?, disabled? }` and a long folder answers `{ rows, more: true }` for a Load more row. A
  folder being read shows a spinner, one that could not be read offers Try again, and an empty one says so.
  `choose="one"` makes it a picker (a press chooses, the chevron or a double press opens) and `choose="many"`
  gives each row the round circle; `tree.chosen` holds the paths and `tree-choose` says when they change. With
  no `choose`, a press on a row that is not a folder fires `tree-open`. Where it is narrower than 420px it shows
  one folder at a time, with the way back and the path on top; `view="tree"` or `view="column"` picks one
  whatever the width. Up, down, left, right, Home, End, Enter and typing a name work in both. `reveal(path)`
  opens every folder on the way to a row, `refresh(path)` reads a folder again and keeps what is open in it,
  and `folder` is the folder in front, where a new one would go. Its look is `src/tree.css`, part of `tofu.css`.

## 0.13.0 (2026-12-09)

### Added

- Editing a list with one edit button: `editList({ list, button, bar })`. The button (the `edit` pencil) is
  pressed while editing; each row then shows a round circle (`.t-item-pick`), a tap on a row chooses it instead
  of opening it, and the selection bar shows how many are chosen, a `data-one` button only when one is and
  `data-some` buttons only when any is. Pressing it again or Escape stops and clears the choice; a row whose
  circle is disabled cannot be chosen. `onChange` and `onToggle` tell the app. An item's own page uses the same
  pencil for a `.t-menu` of what can be done to it alone.
- A pressed look for an icon button (`.t-btn.icon[aria-pressed="true"]`).

## 0.12.0 (2026-12-07)

### Added

- `<tofu-dictate effect="…">` picks how the mic button shows you are speaking while it records: `dot` (the
  default, as before), `halo` (a red halo that swells), `blob` (a soft shape behind it that wobbles), `liquid`
  (the button fills up) or `ring` (a many-coloured ring spins around it). All but the dot follow how loud you
  are: a speech source may now call `level(loudness)`, from 0 to 1, beside `speech()`. A source that does not
  makes them pulse gently while speech is heard, so existing sources keep working.
- The colours `--t-pink` and `--t-purple`, for lively things such as the dictation ring (not for words).

## 0.11.0 (2026-12-07)

### Added

- `<tofu-dictate for="box">`: a mic button that types what you say into a text box, at its cursor, keeping
  what is there and never submitting it. The app gives it a `source`, an object matching `DictationSource`
  that turns the microphone into words (a speech service's own client), so tofu knows nothing of the service.
  `mode="hold"` records while held, `size="small"` and `disabled` do what they say, and `language` goes to the
  source. While it records the button is red with a stop icon, a live dot shows while speech is heard, and the
  box is read-only. It fires `partial`, `final`, `statechange` and `error`; a problem shows as a toast and the
  control goes back to idle with what was said kept. It is hidden with no source, or on a page that is not
  https.
- The icons `mic`, `mic-off` and `stop`.

## 0.10.0 (2026-12-06)

### Added

- A page in the desk with a page opened inside it (Tasks, then a task) has Pop out in its head, as the
  drawer's pages do: pressed, the page it shows goes into a column of its own beside it, with Back still
  working there, and the page it came from goes back one page; dragged, it lands where it is dropped. A page
  the grid already shows elsewhere gets "In the grid" instead.
- A page can fill the room under its head wherever it is shown, in the drawer or in the desk (`fill: true` on
  what the app's lookup gives for it). Only the parts it chooses scroll, so a chat's messages can scroll above a
  box that stays at the bottom. Without it, the whole page scrolls, as before.

### Fixed

- On a phone, the drawer stands on the on-screen keyboard, so a box at its bottom stays in view while typing.

## 0.9.0 (2026-12-06)

### Added

- Pages that pop out beside an app's main page on a wide screen. A page is named by a small ref (`{ kind,
  about }`) that the app turns into its title, icon and what it draws; it opens others in its place, with Back.
  `Drawer` shows pages over the app (from the left on a wide screen, from the bottom on a phone), with Pop out:
  pressed, the page joins `Desk`, a grid beside the main page; dragged, it lands where it is dropped. The desk's
  pages are resized by the gaps between them, moved by the dots in their heads in an arrange view that shows
  each place a page could land and how big it would be, and closed; a page already in the grid is not popped
  out again. The arrangement is kept in the browser under a key the app names. On a phone the desk shows the
  main page alone, without a head, and so does a wide one with no other page; the pages beside it look as
  they do in the drawer. A page's icon is one of tofu's
  or the app's own drawing; a page that is drawn again with the nodes it shows already is left as it is (a
  frame in it does not load again); `desk.shown` lists the pages the desk shows, and the drawer's `onMove` says
  when it moved to another page. The demo's new Desk sample shows it all.
- The icons `pop-out` and `arrange`.

## 0.8.0 (2026-12-02)

### Added

- A switch or a segmented control that is saving: `aria-busy="true"` on it, or on what holds several, and it
  takes no press and keeps its look (with `disabled` too, it is not faded). A page that holds its controls
  while a change is saved no longer blinks.

## 0.7.0 (2026-11-30)

### Added

- The frame of an app that is a list beside what is open in it, as mail or messages are: `.t-app` with
  `.t-app-list` and `.t-app-main` (side by side, framed in the middle of a wide screen on `--t-desk`, one at a
  time on a phone by `data-show`), `.t-list.nav` for rounded rows in that list, and `.t-me`, the button with
  your picture that opens your settings. The demo's new Inbox sample shows it all.
- `Sheet`: a page of its own over the app. It rises from the bottom on a phone and is a window in the middle
  on a wide screen; its pages open into each other with `push()`, with Back named for the page before, and it
  moves away when closed (Close, Escape, or a press outside).
- `Settings`: an app's settings laid out on a sheet, with you at the top, the app's pages in groups of rows
  (an icon, a name, a few words under it, a value), and a row at the foot such as Sign out. On a wide screen
  the pages are a column beside the one open. `pageRow()` and `settingsGroup()` make the same rows elsewhere.
- `.t-bar.solid`, a bar with no blur, for one with nothing scrolling under it; `.t-row-glyph`, a plain icon at
  the start of a row.
- Six icons: `camera`, `chat`, `palette`, `shield`, `activity` and `flask`.

### Changed

- `icon()` makes its picture from elements rather than from markup, so it works on a page that allows no
  markup from strings.

## 0.6.0 (2026-11-30)

### Changed

- Big titles are Manrope Medium instead of Figtree Medium: `--t-font-title` is now Manrope, at the same
  weight (`--t-title-weight` 500). Figtree is no longer shipped.

## 0.5.0 (2026-11-30)

### Changed

- Big titles (`.t-page-title`, `.t-section-title`, `.t-dialog-title`, `.t-status-title`) are Figtree Medium
  instead of Sora Light: easier to tell from the words around them, without being heavy. `--t-font-title` is
  now Figtree and `--t-title-weight` 500, so an app's own titles that use those tokens change too. Sora is no
  longer shipped.

## 0.4.0 (2026-11-30)

### Added

- Motion that can be chosen: `setMotion("full" | "reduced" | "off" | "system")`, kept in the browser like
  the theme, or `data-motion` on `<html>`. Reduced means things fade but nothing slides or scales; off means
  nothing moves; system (the default) follows the device's reduce-motion setting. `theme-early.js` (and so
  `themeEarly()`) applies it before the page is drawn, so its CSP hash changes.
- Motion tokens: `--t-dur-1`, `--t-dur-2`, `--t-dur-3` for durations, `--t-ease-glide` for a curve that
  settles with a slight overshoot, and `--t-motion` and `--t-move` under them. Every animation in tofu now
  uses them.
- A segmented control's pill glides to the button pressed. Tofu's script does it for every `.t-seg`, including
  ones added later, with no change to an app's markup; without the script it looks as it did.

### Changed

- A device asking for reduced motion no longer stops every animation in the page, an app's own included:
  tofu's own fade instead of moving, and spinners keep turning.

## 0.3.0 (2026-11-30)

### Added

- `tofu/server`, for a server that writes its own pages: `bundleCss()` bundles a stylesheet that imports
  tofu and hands back the fonts as files to serve (left to itself `Bun.build` writes every font into the
  sheet), `themeEarly()` gives the theme lines for the head and the `'sha256-…'` that lets them run under a
  Content-Security-Policy, and `iconSvg()` gives an icon as text, so it is in the page before any script runs.
- `askText()`: a dialog that asks for a line of words. Return is the OK button; Cancel, Escape or a press
  outside gives `null`.
- A dialog that is a sheet on a phone stands on the keyboard. Tofu's script keeps the new `--t-keyboard`
  token at the keyboard's height.
- `<tofu-shell>` keeps a bar the server has already written (a `<header class="t-bar">` as its first child),
  so the bar can be in the page's first answer. The README has the markup.
- `<tofu-shell compact>`, or `.t-bar.compact`: a short row of pages stays beside the name on a phone.
- `<tofu-shell>` takes a child with `slot="logo"` in place of the logo picture, and one with `slot="brand"`
  in place of the whole name.
- Icons: `expand`, `collapse` and `swap`.
- `--t-scrim-deep`: what is behind one thing shown whole, such as a picture.
- `.t-select.small`, a small pill of a select, and `<select class="t-chip">`, a chip that is a choice.

### Changed

- A field in a dialog (`.t-input`, `.t-select`, `.t-textarea` in `.t-dialog`) is in the page's colour, so
  its edges show in the dark theme.
- A name in the bar that is a `<span>` or a `<div>`, not a link or a button, no longer looks pressable.

### Fixed

- `theme-early.js` has no markup in its comment, so pasting it into a page whole no longer upsets what counts
  the page's script blocks.

## 0.2.0 (2026-11-30)

### Changed

- Big titles (`.t-page-title`, `.t-section-title`, `.t-dialog-title`, `.t-status-title`) are Sora Light, thin
  and clean, instead of bold Nunito. Words stay Nunito. New tokens: `--t-font-title` and `--t-title-weight`.
  No markup changes.

## 0.1.0 (2026-11-30)

### Added

- The first tofu: tokens for light and dark, buttons, segmented control, text fields, switches, chips, dots,
  avatars, cards, settings groups and rows, banners, empty state, toast, confirm dialog, menus, and
  `<tofu-shell>`, the bar with the app's name, its pages, an app switcher and who is signed in.
- `bun run demo`: every component on one page, plus a sample Notes app and a Settings page, served on this
  machine.
- Lists of rows with tiles, avatars or checkboxes; a bar for what to do with the rows chosen; a pager and
  Load more.
- Progress: bars, rings, steps, and skeleton placeholders while a page loads.
- Every word on a colour reads at 4.5:1 or better in both themes, and a test keeps it so.
- `<tofu-icon>`: 62 icons from Lucide.
- Nunito for words and JetBrains Mono for code, shipped inside tofu. Pages no longer use each device's own
  font.
- Details (labels and values), values to copy, secrets to reveal, and code with a Copy button.
- Error pages: not found, something went wrong, offline, no access.
- The browser's own colour (a phone's status bar) follows the page's theme, and `theme-early.js` keeps a dark
  page from flashing light while it loads.
- `bun run shots`: pictures of every demo page in light and dark, on desktop and phone, compared with the
  last run.

