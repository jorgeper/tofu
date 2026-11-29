/** <tofu-shell>: the frame every app sits in. A bar across the top with the app's name, its pages and what it can
 *  do; the app's own content under it. It draws into the page itself (no shadow DOM), so tofu's CSS and the
 *  app's own reach everything in it.
 *
 *  <tofu-shell name="Pasta" logo="/icon.svg" user="Ada Lovelace" user-pic="/me.png">
 *    <a slot="nav" href="/">Scratchpad</a>
 *    <a slot="nav" href="/pantry">Pantry</a>
 *    <button slot="actions" class="t-btn small">Shelve all</button>
 *    <script slot="apps" type="application/json">[{ "name": "Pasta", "href": "https://pasta.example.ts.net" }]</script>
 *    …the page…
 *  </tofu-shell>
 *
 *  With a list of apps, the name opens a switcher to the others. */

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
    const kids = [...this.children];
    const nav = kids.filter((k) => k.getAttribute("slot") === "nav");
    const actions = kids.filter((k) => k.getAttribute("slot") === "actions");
    const appsScript = kids.find((k) => k.getAttribute("slot") === "apps");
    const apps = appsScript ? readApps(appsScript.textContent ?? "") : [];
    appsScript?.remove();

    const bar = el("header", "t-bar");
    const inner = el("div", "t-bar-in");
    bar.append(inner);

    const brand = apps.length ? el("button", "t-brand") : el("a", "t-brand");
    if (brand instanceof HTMLAnchorElement) brand.href = this.getAttribute("home") ?? "/";
    brand.append(this.#logo());
    const name = el("span", "t-brand-name");
    name.textContent = this.getAttribute("name") ?? document.title;
    brand.append(name);
    inner.append(brand);

    if (apps.length) {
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
      for (const link of nav) {
        if (link instanceof HTMLAnchorElement && !link.hasAttribute("aria-current") && samePage(link.href)) {
          link.setAttribute("aria-current", "page");
        }
        strip.append(link);
      }
      inner.append(strip);
    }

    const end = el("div", "t-bar-end");
    end.append(...actions);
    const user = this.getAttribute("user");
    if (user) end.append(avatar(user, this.getAttribute("user-pic")));
    inner.append(end);

    this.prepend(bar);
  }

  #logo(): Element {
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

function samePage(href: string): boolean {
  const url = new URL(href, location.href);
  return url.origin === location.origin && url.pathname.replace(/\/$/, "") === location.pathname.replace(/\/$/, "");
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
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "t-caret");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", "14");
  svg.setAttribute("height", "14");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = `<path d="M7 10l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
  return svg;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  return node;
}
