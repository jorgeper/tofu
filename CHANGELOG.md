# Changelog

## Unreleased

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

