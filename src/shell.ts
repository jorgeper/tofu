/** <tofu-shell>: the frame every app sits in. A bar across the top with the app's name, its pages and what it can
 *  do; the app's own content under it. It draws into the page itself (no shadow DOM), so tofu's CSS and the
 *  app's own reach everything in it.
 *
 *  <tofu-shell name="Photos" logo="/icon.svg" user="Ada Lovelace" user-pic="/me.png">
 *    <a slot="nav" href="/">Library</a>
 *    <a slot="nav" href="/albums">Albums</a>
 *    <button slot="actions" class="t-btn small">Upload</button>
 *    <script slot="apps" type="application/json">[{ "name": "Photos", "href": "https://photos.example.net" }]</script>
 *    …the page…
 *  </tofu-shell>
 *
 *  With a list of apps, the name opens a switcher to the others.
 *
 *  The link to the page this is gets aria-current="page". Links to one page told apart by their query
 *  (`/?space=home`, `/?space=work`) are matched by it. An app that knows better writes aria-current itself.
 *
 *  More, for an app that needs it:
 *
 *  - `compact` keeps a short row of pages beside the name on a phone, where they would otherwise go on a row
 *    of their own.
 *  - A child with slot="logo" (an inline <svg>, say, that the app colours or moves) stands in for the logo
 *    picture. It is drawn as large as the picture is: --t-logo across.
 *  - A child with slot="brand" (an <a> or a <button>) stands in for the whole name: a link somewhere other
 *    than home, or a button that does something of the app's own. It keeps what the app put in it.
 *  - A bar the server has already written, a <header class="t-bar"> as the shell's first child, is kept as it
 *    is and not drawn again: it is there before any script runs. The shell then only marks the page it is on. */

import { currentLinks } from "./current.ts";
import { icon } from "./icon.ts";
import { initials } from "./initials.ts";

export type App = { name: string; href: string; icon?: string; note?: string };

let made = 0;

export class TofuShell extends HTMLElement {
  #built = false;

  connectedCallback() {
    if (this.#built) return;
    this.#built = true;
    // Defined before the page has finished arriving, the shell waits for its children.
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => this.#build(), { once: true });
    else this.#build();
  }

  #build() {
    // A bar that came with the page is the bar: nothing is drawn, and nothing in it moves.
    const written = this.querySelector<HTMLElement>(":scope > .t-bar");
    if (written) {
      markCurrent([...written.querySelectorAll<HTMLAnchorElement>(".t-nav a")]);
      return;
    }
    const kids = [...this.children];
    const nav = kids.filter((k) => k.getAttribute("slot") === "nav");
    const actions = kids.filter((k) => k.getAttribute("slot") === "actions");
    const appsScript = kids.find((k) => k.getAttribute("slot") === "apps");
    const apps = appsScript ? readApps(appsScript.textContent ?? "") : [];
    appsScript?.remove();

    const bar = el("header", this.hasAttribute("compact") ? "t-bar compact" : "t-bar");
    const inner = el("div", "t-bar-in");
    bar.append(inner);

    // The app's own name, if it brought one, is used as it is; the switcher belongs to the name tofu draws.
    const own = kids.find((k) => k.getAttribute("slot") === "brand") as HTMLElement | undefined;
    const brand = own ?? (apps.length ? el("button", "t-brand") : el("a", "t-brand"));
    if (own) own.classList.add("t-brand");
    else {
      if (brand instanceof HTMLAnchorElement) brand.href = this.getAttribute("home") ?? "/";
      brand.append(this.#logo(kids.find((k) => k.getAttribute("slot") === "logo")));
      const name = el("span", "t-brand-name");
      name.textContent = this.getAttribute("name") ?? document.title;
      brand.append(name);
    }
    inner.append(brand);

    if (apps.length && !own) {
      const menu = this.#switcher(apps);
      brand.setAttribute("type", "button");
      brand.setAttribute("popovertarget", menu.id);
      brand.setAttribute("aria-haspopup", "menu");
      brand.append(caret());
      bar.append(menu);
    }

    if (nav.length) {
      const strip = el("nav", "t-seg t-nav");
      strip.setAttribute("aria-label", "Pages");
      markCurrent(nav.filter((link) => link instanceof HTMLAnchorElement));
      strip.append(...nav);
      inner.append(strip);
    }

    const end = el("div", "t-bar-end");
    end.append(...actions);
    const user = this.getAttribute("user");
    if (user) end.append(avatar(user, this.getAttribute("user-pic")));
    inner.append(end);

    this.prepend(bar);
  }

  #logo(own?: Element): Element {
    if (own) {
      own.classList.add("t-logo");
      return own;
    }
    const src = this.getAttribute("logo");
    if (src) {
      const img = el("img", "t-logo");
      img.src = src;
      img.alt = "";
      return img;
    }
    const letter = el("span", "t-app-icon t-logo");
    letter.textContent = (this.getAttribute("name") ?? "?").slice(0, 1);
    return letter;
  }

  #switcher(apps: App[]): HTMLElement {
    const menu = el("div", "t-menu");
    menu.id = `t-apps-${++made}`;
    menu.setAttribute("popover", "");
    menu.setAttribute("role", "menu");
    const label = el("div", "t-menu-label");
    label.textContent = this.getAttribute("apps-label") ?? "Apps";
    menu.append(label);
    for (const app of apps) {
      const item = el("a", "t-menu-item");
      item.href = app.href;
      item.setAttribute("role", "menuitem");
      if (sameApp(app.href)) item.setAttribute("aria-current", "true");
      const icon = el("span", "t-app-icon");
      if (app.icon) {
        const img = el("img");
        img.src = app.icon;
        img.alt = "";
        icon.append(img);
      } else icon.textContent = app.name.slice(0, 1);
      const words = el("span");
      words.textContent = app.name;
      if (app.note) {
        const note = el("small");
        note.textContent = app.note;
        words.append(note);
      }
      item.append(icon, words);
      menu.append(item);
    }
    return menu;
  }
}

function readApps(json: string): App[] {
  try {
    const list = JSON.parse(json);
    return Array.isArray(list) ? list.filter((a) => typeof a?.name === "string" && typeof a?.href === "string") : [];
  } catch {
    console.warn("tofu-shell: the apps list is not JSON");
    return [];
  }
}

/** The link to the page this is says so. A link the app has already said it of, either way, is left alone. */
function markCurrent(links: HTMLAnchorElement[]) {
  const unsaid = links.filter((link) => !link.hasAttribute("aria-current"));
  const current = currentLinks(unsaid.map((link) => link.href), location.href);
  unsaid.forEach((link, i) => {
    if (current[i]) link.setAttribute("aria-current", "page");
  });
}

function sameApp(href: string): boolean {
  return new URL(href, location.href).origin === location.origin;
}

function avatar(name: string, pic: string | null): HTMLElement {
  const face = el("span", "t-avatar");
  face.title = name;
  if (pic) {
    const img = el("img");
    img.src = pic;
    img.alt = name;
    face.append(img);
  } else {
    face.setAttribute("aria-label", name);
    face.textContent = initials(name);
  }
  return face;
}

function caret(): SVGElement {
  const svg = icon("chevron-down", 14);
  svg.classList.add("t-caret");
  return svg;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  return node;
}
