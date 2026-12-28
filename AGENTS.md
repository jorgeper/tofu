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
- **The skill names every part.** `skills/building-with-tofu/SKILL.md` ships with the package and tells an
  app's agents which part to use for each need. A new part, variant or state gets its row there in the same
  change, as it gets its place in the demo.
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

In the same commit as the change, add a line under `## Unreleased` in `CHANGELOG.md`, under `### Added`,
`### Changed`, `### Fixed` or `### Breaking`. Say what an app gets or what changed for it, in words a person
using tofu understands, not file names alone. Put anything that makes an app change its markup or code to keep
working (a renamed class or token, a removed component) under `### Breaking`, with what to change.

Before you commit or push, check that every change in it an app would notice has its changelog line. Changes
only to the demo, the tests or the scripts need none.

## After pushing to main, ask about a release

Apps only get a change once it is in a release, so whenever you push changes to `main` and `## Unreleased` is
not empty, end your reply by listing what is unreleased and asking Jorge whether to release it now, with the
version you suggest. Don't release without his yes.

Versions, while tofu is 0.x: the middle number for anything added or changed (`0.2.0` → `0.3.0`), the last
number for fixes only (`0.2.0` → `0.2.1`). Anything under `### Breaking` also bumps the middle number, and the
reply says so.

To release, with his yes:

1. Check that `bun test` and `bun run typecheck` pass and the tree is clean and in sync with `origin/main`.
2. In `CHANGELOG.md`, put `## X.Y.Z (YYYY-MM-DD)` under `## Unreleased`, so the lines move under the new
   version and `## Unreleased` is left empty.
3. Commit it as `Tofu X.Y.Z`, tag it `git tag -a vX.Y.Z -m "Tofu X.Y.Z: <the headline change>"`, and push the
   commit and the tag.
4. Rebuild the online demo: `bun run build:demo`, copy `dist/demo/` over `tofu/` in the
   jorgeper/jorgeper.github.io repo, commit and push.
5. Tell him the new tag and the line each app needs: `bun add github:jorgeper/tofu#vX.Y.Z`.

## How work is done here

This project follows the `spacemonkey-*` skills (spacemonkey-start, spacemonkey-review, spacemonkey-address, spacemonkey-done, spacemonkey-issues, spacemonkey-release, spacemonkey-deploy).
They read this table. `spacemonkey-setup` wrote it; change a row by hand when it is wrong.

| | |
|---|---|
| Kind | client app: a library that apps depend on by git tag; nothing is installed anywhere |
| Worktrees | `../../src-worktrees/tofu/<slug>` (beside the folder the clones are in), on the branch `work/<slug>` |
| After making a worktree | `bun install --frozen-lockfile` |
| Check a change | `bun run typecheck`, then the nearest test file |
| Check before landing | `bun run typecheck`, then `bun test`; for a change to how anything looks, `bun run shots` before and after |
| Try a change | `PORT=<a free port> bun run demo -- --no-open` in the worktree, looked at in light, dark and at phone width (390px); not port 3000, which the main checkout's demo uses |
| Channels | stable only: every version is a plain `vX.Y.Z` |
| Version is kept in | the tag and the version's heading in `CHANGELOG.md` (`package.json` is not bumped) |
| Release | the steps in "After pushing to main, ask about a release" above: the `Tofu X.Y.Z` commit, the tag pushed, the online demo rebuilt. Nothing builds on a tag |
| Deploy | none |
| More | the sections above: Rules, Checks, the changelog, and the release steps |
