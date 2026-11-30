# Changelog

## Unreleased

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

