# Working on tofu

For any agent (Claude Code, Codex, Copilot) changing this repo. `CLAUDE.md` is a link to this file. The README
says what tofu is and how apps use it.

## What tofu is

A shared look for any set of self-hosted web apps: CSS tokens, component classes, and a few Web Components.
Apps depend on it by git tag (`github:jorgeper/tofu#vX.Y.Z`), so a change here reaches an app only when that
app's tag is bumped.

## Rules

- **No framework, no runtime dependencies, no build step.** Plain `.css` and `.ts` that Bun serves and bundles
  as they are.
- **Only `src/tokens.css` names colours, sizes and fonts**, each colour with a light and a dark value
  (`light-dark()`). `tests/tokens.test.ts` fails on a raw colour anywhere else in `src/`, and on a `var(--t-…)`
  that no token defines.
- **Every class is `t-…`, every variable `--t-…`**, and a component's private variables have no prefix
  (`--btn-bg`).
- **Tofu knows nothing about the apps that use it.** No app's name, wording, pictures or setup (its hosting,
  its sign-in) goes in tofu: not in the code, the comments, the demo or the docs. Examples use made-up apps
  (Photos, Files, Notes) and `example.net` addresses. Something an app needs goes in as a general component,
  named for what it is, not for that app.
- **Web Components draw into the light DOM** (no shadow root) so the CSS reaches them.
- **The demo shows everything.** A new component, variant or state goes on `demo/index.html` in the same
  change, and a new pattern (a page layout, say) on a sample page. Check it with `bun run demo` in light,
  dark, and at phone width (390px).
- **Phones first.** Nothing typed into is under 16px, buttons a thumb presses are at least 34px tall, and
  bars and pages respect `env(safe-area-inset-*)`.
- Comments say what a thing is for, in plain sentences, as the rest of the code does.

## Checks

```sh
bun test            # tokens, colours, readable contrast, helpers
bun run typecheck
bun run shots       # before and after a change: lists every demo page that looks different
bun run demo        # look at it
```

- **Fonts** come from Fontsource through `scripts/fonts.ts` (`bun run fonts`); never edit `src/fonts.css` or
  `src/fonts/` by hand.
- **Icons** come from Lucide through `scripts/icons.ts`: add a line there and run `bun run icons`; never edit
  `src/icons.ts` by hand.
- **A colour change** must keep `tests/contrast.test.ts` passing; add a pair there for any new
  words-on-colour combination.

## Every change an app would notice goes in the changelog

Add a line under `## Unreleased` in `CHANGELOG.md` saying what an app gets or what changed for it. Say clearly
when an app must change its markup to keep working (a renamed class, say). A release is a tag (`v0.2.0`) with
those lines moved under it.
