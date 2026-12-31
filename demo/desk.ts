/* The Desk sample app: a garden journal whose pages (plants, jobs, settings) open in a drawer, and on a wide
   screen pop out beside the journal into a grid that can be arranged. Kept in memory; the arrangement is kept
   in the browser, and so are the layouts saved under names from the Layouts button in the bar. Every page draws
   from the same data, so a change shows wherever the page is.

   Each page says its class: the list of plants is "plants", and one plant with its notes is "plant". Popped out,
   Plants is in the grid alone: its row in the drawer points to it there. A plant chosen in it opens in place
   (the desk's `elsewhere` is null), and Pop out in the head then gives the plant a page of its own beside the
   list; from then on another plant opens in that page. A plant's row for Jobs is of a third class: it goes to
   Jobs in the grid when it is there, and opens in place when it is not.

   Each page says the size it would like when it is shown alone (Maximize): the lists a narrow column, a plant
   a box around what is on it, a plant's notes the whole window, and Settings nothing, which is a moderate
   width. Dragged by an edge, a page keeps that size the next time.

   No page gets narrower than 320px, tofu's own least; /desk?min=240 shows the desk of an app that says 240.

   Each page says how high it sits (its ground): the journal is part of the desk, a plant and its notes are
   cards, and the lists and Settings are raised, so the three sorts are told apart by their shade.

   A plant has buttons of its own in its head: Water today, which stays in sight on a phone, and Save the notes
   and Copy the name, which go under three dots there. Its notes page has one, which never folds. */

import { copy, Desk, Drawer, type Frame, icon, Layouts, type PageButton, type PageRef, type PageView, toast } from "../src/index.ts";

type Plant = { id: string; name: string; latin: string; water: boolean; notes: string[] };
const plants: Plant[] = [
  { id: "basil", name: "Basil", latin: "Ocimum basilicum", water: true, notes: ["Pinch the tops off", "Likes the sunny sill"] },
  { id: "fig", name: "Fig tree", latin: "Ficus carica", water: false, notes: ["Repot in spring"] },
  { id: "mint", name: "Mint", latin: "Mentha spicata", water: true, notes: ["Keep it in its own pot"] },
  { id: "tomato", name: "Tomatoes", latin: "Solanum lycopersicum", water: true, notes: ["Tie the stems", "First flowers on Monday"] },
];
const jobs = [
  { id: "j1", what: "Feed the tomatoes", done: false },
  { id: "j2", what: "Buy compost", done: false },
  { id: "j3", what: "Cut back the mint", done: true },
];
const journal = ["The basil is taller than the pot.", "Rain all afternoon: no watering.", "Two figs, still green."];
const prefs = { latin: false };

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = ""): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text) node.textContent = text;
  return node;
};
const plantName = (p: Plant) => (prefs.latin ? p.latin : p.name);

/** A row that opens another page in the same place. */
function go(frame: Frame, title: string, sub: string, ref: PageRef): HTMLElement {
  const row = make("button", "t-row");
  row.type = "button";
  const main = make("span", "t-row-main");
  main.append(make("span", "", title));
  if (sub) main.append(make("small", "t-row-sub", sub));
  row.append(main, icon("chevron-right", 18));
  row.addEventListener("click", () => frame.push(ref));
  return row;
}
function group(...rows: Node[]): HTMLElement {
  const g = make("div", "t-group-body");
  g.append(...rows);
  return g;
}
function toggle(label: string, on: boolean, flip: () => void): HTMLElement {
  const row = make("label", "t-row");
  const box = make("input", "t-switch");
  box.type = "checkbox";
  box.checked = on;
  box.addEventListener("change", flip);
  row.append(make("span", "t-row-main", label), box);
  return row;
}
/** The app's own drawing for its plants (a page's icon need not be one of tofu's): a leaf, `size` px. */
function leaf(size: number): Node {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", "M5 19C5 10 10 5 19 5c0 9-5 14-14 14zM5 19l7-7");
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", "currentColor");
  path.setAttribute("stroke-width", "2");
  path.setAttribute("stroke-linecap", "round");
  svg.append(path);
  return svg;
}

/** A plant's notes as a file to save: a button that is a link. */
const saveNotes = (p: Plant): PageButton => ({
  label: "Save the notes",
  icon: "download",
  href: `data:text/plain;charset=utf-8,${encodeURIComponent(p.notes.join("\n"))}`,
  download: `${p.id}.txt`,
});
const plantButtons = (p: Plant): PageButton[] => [
  saveNotes(p),
  { label: "Copy the name", icon: "copy", press: async () => void toast((await copy(plantName(p))) ? "Copied" : "This browser would not let the page copy") },
  { label: p.water ? "No water today" : "Water today", icon: p.water ? "check" : "bell", keep: true, press: () => ((p.water = !p.water), changed()) },
];

/** Something changed: every page shown, wherever it is, is drawn again from the data. */
function changed() {
  desk.redraw();
  drawer.redraw();
}

/** The arrangement Settings kept, to bring back. */
let keptLayout: unknown = null;

const pages = (ref: PageRef): PageView | null => {
  switch (ref.kind) {
    case "journal":
      return { title: "Journal", icon: "file-text", class: "journal", ground: "desk", fill: true, draw: () => journalPage };
    case "home":
      return {
        title: "Garden",
        icon: "home",
        draw: (f) => [
          group(go(f, "Plants", `${plants.length}`, { kind: "plants" }), go(f, "Jobs", `${jobs.filter((j) => !j.done).length} to do`, { kind: "jobs" })),
          make("div", "desk-gap"),
          group(go(f, "Settings", "", { kind: "settings" })),
        ],
      };
    case "plants":
      return { title: "Plants", icon: leaf, class: "plants", ground: "raised", size: { width: 520 }, draw: (f) => group(...plants.map((p) => go(f, plantName(p), p.water ? "Water today" : "", { kind: "plant", about: p.id }))) };
    case "plant": {
      const p = plants.find((x) => x.id === ref.about);
      if (!p) return null;
      return {
        title: plantName(p),
        icon: leaf,
        class: "plant",
        ground: "card",
        buttons: plantButtons(p),
        // As tall as what is on it; every plant keeps its size under one name.
        size: { width: 560, height: "content", keep: "plant" },
        draw: (f) => [
          group(toggle("Water today", p.water, () => ((p.water = !p.water), changed()))),
          make("div", "desk-gap"),
          group(go(f, "Notes", `${p.notes.length}`, { kind: "notes", about: p.id })),
          make("div", "desk-gap"),
          // A page of another class: it opens in Jobs' own place, not here.
          group(go(f, "Jobs", `${jobs.filter((j) => !j.done).length} to do`, { kind: "jobs" })),
        ],
      };
    }
    case "notes": {
      // A page that fills its frame: the notes scroll, the box to add one stays at the bottom.
      const p = plants.find((x) => x.id === ref.about);
      if (!p) return null;
      return { title: `${plantName(p)} notes`, icon: "file-text", class: "plant", ground: "card", buttons: [saveNotes(p)], fill: true, size: "full", draw: () => notesPage(p) };
    }
    case "jobs":
      return { title: "Jobs", icon: "check", class: "jobs", ground: "raised", size: { width: 520 }, draw: () => group(...jobs.map((j) => toggle(j.what, j.done, () => ((j.done = !j.done), changed())))) };
    case "settings":
      return {
        title: "Settings",
        icon: "settings",
        class: "settings",
        ground: "raised",
        draw: () => {
          const reset = make("button", "t-row", "Reset the layout");
          reset.addEventListener("click", () => desk.reset());
          // An arrangement kept and brought back: what an app builds named layouts on.
          const keep = make("button", "t-row", "Keep this layout");
          keep.addEventListener("click", () => (keptLayout = desk.arrangement));
          const back = make("button", "t-row", "Bring the kept layout back");
          back.addEventListener("click", () => keptLayout && desk.arrangeAs(keptLayout));
          return [group(toggle("Latin names", prefs.latin, () => ((prefs.latin = !prefs.latin), changed()))), make("div", "desk-gap"), group(keep, back, reset)];
        },
      };
  }
  return null;
};

/** A plant's notes, with a box under them to add one. */
function notesPage(p: Plant): Node[] {
  const notes = make("div", "desk-entries desk-scroll t-keep-scroll");
  notes.append(...p.notes.map((n) => make("p", "t-card", n)));
  const write = make("form", "desk-write");
  const box = make("input", "t-input");
  box.placeholder = "Add a note";
  box.setAttribute("aria-label", "Add a note");
  write.append(box);
  write.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!box.value.trim()) return;
    p.notes.push(box.value.trim());
    changed();
  });
  return [notes, write];
}

// The journal is the main page: one element, kept, with its own field.
const journalPage = make("div", "desk-journal");
const list = make("div", "desk-entries desk-scroll t-keep-scroll");
const form = make("form", "desk-write");
const field = make("input", "t-input");
field.placeholder = "Write in the journal";
field.setAttribute("aria-label", "Write in the journal");
form.append(field);
form.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!field.value.trim()) return;
  journal.push(field.value.trim());
  field.value = "";
  drawJournal();
});
function drawJournal() {
  list.replaceChildren(...journal.map((j) => make("p", "t-card", j)));
}
drawJournal();
journalPage.append(list, form);

const min = Number(new URLSearchParams(location.search).get("min")) || undefined;
const desk = new Desk({ element: document.getElementById("desk")!, pages, fixed: { kind: "journal" }, key: "tofu-demo.desk", min });
const drawer = new Drawer({ pages, desk });
// A page of another class opened in the grid opens in place, and pops out from there (not into the drawer).
desk.elsewhere = null;
document.getElementById("me")!.addEventListener("click", () => drawer.open([{ kind: "home" }]));
document.getElementById("tools")!.append(new Layouts({ desk, key: "tofu-demo.layouts" }).button(), desk.arrangeButton());
