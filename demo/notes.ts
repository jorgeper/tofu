/* The Notes sample app: a list of cards with the actions a real app has, kept in memory only. */

import { ask, toast } from "../src/index.ts";
import "./common.ts";

type Note = { id: number; kind: "Text" | "Link" | "Code"; title: string; body: string; at: number; pinned: boolean };

const minute = 60_000;
let next = 1;
const note = (kind: Note["kind"], title: string, body: string, ago: number, pinned = false): Note => ({
  id: next++, kind, title, body, at: Date.now() - ago * minute, pinned,
});

let notes: Note[] = [
  note("Code", "Back up photos", "rsync -a ~/Photos backup:/photos", 2, true),
  note("Link", "Trail map", "https://example.com/trail-map", 45),
  note("Text", "Groceries", "Tofu, rice, spring onions, ginger", 60 * 5),
  note("Text", "Gift ideas", "A good pen, a plant, a puzzle", 60 * 26, true),
  note("Code", "Restart the web server", "sudo systemctl restart nginx", 60 * 24 * 3),
  note("Text", "Book club", "Next month: The Left Hand of Darkness", 60 * 24 * 4),
  note("Link", "Bread recipe", "https://example.com/no-knead-bread", 60 * 24 * 5),
  note("Text", "Bike", "Pump the tyres, oil the chain, new bell", 60 * 24 * 6),
  note("Code", "Disk usage", "du -sh * | sort -h | tail", 60 * 24 * 8),
  note("Text", "Holiday", "Book the train before the 15th", 60 * 24 * 9),
  note("Link", "Weather", "https://example.com/forecast", 60 * 24 * 11),
  note("Text", "Plants", "Water the fern on Sundays", 60 * 24 * 13),
  note("Code", "Find big files", "find . -size +100M", 60 * 24 * 15),
  note("Text", "Ideas", "A shelf for the hallway", 60 * 24 * 20),
];
let show: "all" | "pinned" = "all";
let query = "";
let fresh: number | undefined;
/** How many are on the page; "Load more" adds this many again. */
const step = 6;
let limit = step;

const list = document.querySelector<HTMLElement>("#list")!;
const empty = document.querySelector<HTMLElement>("#empty")!;
const emptyWhy = document.querySelector<HTMLElement>("#empty-why")!;
const more = document.querySelector<HTMLElement>("#more")!;
const moreButton = document.querySelector<HTMLButtonElement>("#more-btn")!;
const moreRange = document.querySelector<HTMLElement>("#more-range")!;

function draw() {
  const words = query.trim().toLowerCase();
  const shown = notes
    .filter((n) => show === "all" || n.pinned)
    .filter((n) => !words || `${n.title} ${n.body}`.toLowerCase().includes(words))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.at - a.at);
  list.removeAttribute("aria-busy");
  list.replaceChildren(...shown.slice(0, limit).map(card));
  more.hidden = shown.length === 0;
  moreButton.hidden = shown.length <= limit;
  moreRange.textContent = `Showing ${Math.min(limit, shown.length)} of ${shown.length}`;
  empty.hidden = shown.length > 0;
  emptyWhy.textContent = notes.length === 0 ? "Write one above." : words ? "Try other words." : "Pin a note to see it here.";
  fresh = undefined;
}

/** The shape of cards that are on their way. */
function skeletons(count: number): HTMLElement[] {
  return Array.from({ length: count }, () => {
    const el = document.createElement("article");
    el.className = "t-card";
    el.innerHTML = `
      <div class="t-card-body">
        <span class="t-skeleton line" style="width: 45%"></span>
        <span class="t-skeleton" style="height: 44px; margin-top: 10px"></span>
      </div>`;
    return el;
  });
}

function card(n: Note): HTMLElement {
  const el = document.createElement("article");
  el.className = "t-card" + (n.id === fresh ? " new" : "");
  el.innerHTML = `
    <header class="t-card-head">
      <span class="t-chip${n.kind === "Code" ? " ok" : n.kind === "Link" ? "" : " muted"}"></span>
      <h3 class="t-card-title"></h3>
      <span class="t-chip warn" data-pinned>Pinned</span>
      <span class="t-card-meta"></span>
    </header>
    <div class="t-card-body"></div>
    <footer class="t-card-acts">
      <button class="t-btn small" type="button" data-act="copy">Copy</button>
      <button class="t-btn small quiet" type="button" data-act="pin"></button>
      <span class="t-spacer"></span>
      <button class="t-btn small quiet danger" type="button" data-act="delete">Delete</button>
    </footer>`;
  el.querySelector(".t-chip")!.textContent = n.kind;
  el.querySelector(".t-card-title")!.textContent = n.title;
  if (!n.pinned) el.querySelector("[data-pinned]")!.remove();
  el.querySelector(".t-card-meta")!.textContent = ago(n.at);
  const body = el.querySelector(".t-card-body")!;
  if (n.kind === "Code") {
    const pre = document.createElement("pre");
    const code = document.createElement("code");
    code.textContent = n.body;
    pre.append(code);
    body.append(pre);
  } else if (n.kind === "Link") {
    const a = document.createElement("a");
    a.href = n.body;
    a.textContent = n.body;
    a.target = "_blank";
    a.rel = "noreferrer";
    body.append(a);
  } else {
    const p = document.createElement("p");
    p.className = "note-text";
    p.textContent = n.body;
    body.append(p);
  }
  el.querySelector('[data-act="pin"]')!.textContent = n.pinned ? "Unpin" : "Pin";
  el.addEventListener("click", (event) => act(n, (event.target as Element).closest<HTMLElement>("[data-act]")?.dataset.act));
  return el;
}

async function act(n: Note, what: string | undefined) {
  if (what === "copy") {
    try {
      await navigator.clipboard.writeText(n.body);
      toast("Copied");
    } catch {
      toast("This browser would not let the page copy", { tone: "bad" });
    }
  } else if (what === "pin") {
    n.pinned = !n.pinned;
    draw();
    toast(n.pinned ? "Pinned" : "Unpinned");
  } else if (what === "delete") {
    if (n.pinned && !(await ask({ title: "Delete a pinned note?", body: `“${n.title}” is pinned.`, ok: "Delete", danger: true }))) return;
    const before = notes;
    notes = notes.filter((m) => m !== n);
    draw();
    toast("Deleted", {
      action: {
        label: "Undo",
        run: () => {
          notes = before;
          draw();
        },
      },
    });
  }
}

function ago(at: number): string {
  const minutes = Math.round((Date.now() - at) / minute);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.round(hours / 24)} d ago`;
}

document.querySelector<HTMLFormElement>("#add")!.addEventListener("submit", (event) => {
  event.preventDefault();
  const input = document.querySelector<HTMLInputElement>("#new")!;
  const text = input.value.trim();
  if (!text) return;
  const kind = /^https?:\/\//.test(text) ? "Link" : /[{};$]|^\w+ --?\w/.test(text) ? "Code" : "Text";
  const made = note(kind, text.split(/\s+/).slice(0, 5).join(" "), text, 0);
  notes.unshift(made);
  fresh = made.id;
  input.value = "";
  draw();
});

moreButton.addEventListener("click", () => {
  moreButton.setAttribute("aria-busy", "true");
  list.append(...skeletons(2));
  setTimeout(() => {
    moreButton.removeAttribute("aria-busy");
    limit += step;
    draw();
  }, 500);
});

document.querySelector("#search")!.addEventListener("input", (event) => {
  query = (event.target as HTMLInputElement).value;
  limit = step;
  draw();
});

const seg = document.querySelector(".t-seg[aria-label=Show]")!;
seg.addEventListener("click", (event) => {
  const pressed = (event.target as Element).closest<HTMLButtonElement>("button");
  if (!pressed) return;
  for (const b of seg.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b === pressed));
  show = pressed.dataset.show as typeof show;
  limit = step;
  draw();
});

// The notes take a moment to "arrive", so the page shows their shape first.
list.setAttribute("aria-busy", "true");
list.replaceChildren(...skeletons(3));
setTimeout(draw, 600);
