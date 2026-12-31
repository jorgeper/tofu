# How this project works

Tofu is a library of CSS and Web Components that apps depend on by git tag. What it is made of, and the rules
for changing it, are in `AGENTS.md`: read that first.

## Run it
Needs Bun. In a fresh copy of the repo, or a new worktree: `bun install --frozen-lockfile`.

    bun run demo

It serves the demo pages at `http://localhost:3000` and opens them. There is no build step. Port 3000 is the
owner's: in a copy you work in, use a port of your own, as "Try a change" says.

A session that works on an issue makes its worktree in `../../src-worktrees/tofu/<slug>`, beside the folder the
clones are in, on the branch `work/<slug>`. The team has its own folders, `.work/<name>/`.

## Check it
Three levels. Each is one command, and each prints clearly whether it passed.

| Level | Command | It takes | Who runs it, and when |
|---|---|---|---|
| **Unit tests** | `bun test` | 1 second | the developer, all the time while building |
| **Smoke test**: does it still start | `bun run smoke` | 2 seconds | the developer, before asking for a review and after every fix |
| **Full test**: everything | `bun run check` | 15 seconds | the tester, and the developer again right before the merge |

Every change brings its own unit tests, and a fix brings a test that fails without it. What can only
be seen or heard needs none, and the developer says so on the pull request. Nobody weakens or removes
a test to make a change pass.

The smoke test opens every demo page once in a hidden browser, and fails on any error. The full test is the
typecheck, the unit tests, the build of the online demo, and `bun run shots`, which takes a picture of every
page in light and dark, on a desktop and on a phone, and fails when one differs from the last saved ones.

- **Save the pictures before you change anything:** a new worktree has none, and the first `bun run shots`
  only saves them. Without that the full test cannot see what your change did to the look.
- **A difference you meant** also fails. Look at the pictures in `.shots/diff/` and `.shots/current/`, say on the pull request
  what looks different, then `bun run shots --update` and run the full test again.
- **A few pixels on a moving part** (the progress bar on the components page) can differ by chance. Run it
  again before you look for a cause.

## Try a change
In the copy that holds the change, `PORT=<a free port> bun run demo -- --no-open`, and open the page that shows
the part that changed. Look at it in light, in dark, and at phone width (390px). Stop the server when you are
done.

## Do not change
- `src/fonts.css`, `src/fonts/` and `src/icons.ts` by hand: scripts write them, as `AGENTS.md` says.

Nothing else is off limits.

## Limits
- One `bun run smoke`, `bun run shots` or `bun run check` at a time in one copy: they share its `.shots/` and
  `dist/`. At most three at once on this machine, for everybody together. That is a careful guess, not measured.
- Not with the installed Chrome: it can take 30 seconds to close. `scripts/browser.ts` takes it only when there
  is no other browser.
- Leave no server and no browser running when your turn ends.

## Team
`software-factory` builds what is queued.

## Release
The version is in the tag `vX.Y.Z` and in its heading in `CHANGELOG.md`. The number in `package.json` is not
changed. There are only stable versions.

There is no release command. The steps are in `AGENTS.md`, "After pushing to main, ask about a release", and
they hold where the Deliverator's differ: the commit is `Tofu X.Y.Z`, the heading is `## X.Y.Z (YYYY-MM-DD)`,
and the online demo, in another repo, is rebuilt.

Nothing is installed anywhere: an app gets a version by naming its tag.
