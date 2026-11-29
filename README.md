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
has three pages:

- **Components**: every component in every state, with its markup to copy.
- **Notes**: a small working app built only from tofu (add, search, pin, copy, delete with Undo).
- **Settings**: a whole settings page, with a theme switch that actually works.

Edit anything in `src/` and the page reloads. Use `PORT=4000 bun run demo` to pick a different port, or
`bun run demo --no-open` to leave the browser closed.

## What's in it

| | |
|---|---|
| `src/tokens.css` | Every colour, size, radius and font as a `--t-*` variable, each with a light and a dark value. |
| `src/base.css` | The page itself: reset, body text, links, code, focus rings. |
| `src/components.css` | Components, each a `t-` class: buttons, segmented control, fields, switch, chips, dots, avatars, cards, settings groups and rows, banners, empty state, toast, dialog, menu. |
| `src/tofu.css` | All three in one file. Link this one. |
| `<tofu-shell>` | The bar on top of every app: the app's name (and a switcher to your other apps), its pages, its actions, and who's signed in. |
| `toast()`, `ask()` | A message that goes away on its own (optionally with Undo), and a confirm dialog that's a bottom sheet on phones. |
| `setTheme()` | Light, dark or system, remembered in that browser. |

Menus need no script of their own. A `.t-menu` with `popover`, opened by a button with `popovertarget`, is
positioned under that button.

## Using it in an app

Pin a tagged version so that changing tofu never changes an app until you choose to update it:

```sh
bun add github:jorgeper/tofu#v0.1.0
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

`user` and `user-pic` are whatever your server knows about who is signed in, for example from the identity
headers an auth proxy adds to each request.

## Rules

- **Only `tokens.css` names colours and sizes.** An app that needs a new one adds a token. A test enforces this.
- **Everything is in the demo.** A new component or state goes on the Components page in the same change.
- **Generic.** No app's names, words or pictures appear in tofu, the demo included. Examples use made-up
  apps and `example.net` addresses.
- **Light DOM only.** Tofu's CSS and the app's own CSS both reach everything.
- **Every class starts with `t-`**, and every variable with `--t-`, so they never clash with an app's own.

## Licence

MIT
