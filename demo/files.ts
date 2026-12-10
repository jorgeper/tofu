/* The Files sample app: a list edited with the pencil (choose several, act on them from the bar), uploads in
   progress, numbered pages, a skeleton while a page "loads", and one file's details in a dialog, where the same
   pencil edits that file. Kept in memory only. */

import { ask, askText, drawPager, editList, toast, type IconName, type TofuTree } from "../src/index.ts";
import { loadFolders } from "./folders.ts";
import "./common.ts";

type File = { id: number; name: string; bytes: number; at: number; kind: "image" | "doc" | "archive" | "code"; uploading?: number };

const per = 10;
const minute = 60_000;
const kinds: Record<File["kind"], { icon: IconName; tile: string }> = {
  image: { icon: "image", tile: "var(--t-accent)" },
  doc: { icon: "file-text", tile: "var(--t-ok)" },
  archive: { icon: "archive", tile: "var(--t-warn)" },
  code: { icon: "code", tile: "var(--t-raised)" },
};
const names: [string, File["kind"]][] = [
  ["beach", "image"], ["invoice", "doc"], ["backup", "archive"], ["notes", "doc"], ["sunset", "image"],
  ["deploy", "code"], ["receipts", "archive"], ["garden", "image"], ["budget", "doc"], ["config", "code"],
];
const ext: Record<File["kind"], string> = { image: "jpg", doc: "pdf", archive: "zip", code: "sh" };

let next = 1;
let files: File[] = Array.from({ length: 47 }, (_, i) => {
  const [base, kind] = names[i % names.length]!;
  return {
    id: next++,
    name: `${base}-${String(i + 1).padStart(2, "0")}.${ext[kind]}`,
    bytes: Math.round((((i * 7919) % 97) + 3) * 1024 * (kind === "archive" ? 900 : kind === "image" ? 60 : 4)),
    at: Date.now() - i * 37 * minute,
    kind,
  };
});

let page = 1;
let query = "";
const chosen = new Set<number>();

const list = document.querySelector<HTMLElement>("#list")!;
const empty = document.querySelector<HTMLElement>("#empty")!;
const range = document.querySelector<HTMLElement>("#range")!;
const pager = document.querySelector<HTMLElement>("#pager")!;
const selbar = document.querySelector<HTMLElement>("#selbar")!;
const all = document.querySelector<HTMLInputElement>("#all")!;
const editing = editList({
  list,
  button: document.querySelector<HTMLElement>("#edit")!,
  bar: selbar,
  count: () => chosen.size,
  onToggle: (on) => {
    document.querySelector<HTMLElement>("#all-wrap")!.hidden = !on;
    if (!on) chosen.clear();
  },
});

function shown(): File[] {
  const words = query.trim().toLowerCase();
  return files.filter((f) => !words || f.name.includes(words));
}

/** A page takes a moment to "arrive", so the skeleton shows. */
function load(to: number) {
  page = to;
  list.setAttribute("aria-busy", "true");
  list.replaceChildren(...Array.from({ length: 6 }, skeletonRow));
  setTimeout(draw, 450);
}

function draw() {
  const matching = shown();
  const pages = Math.max(1, Math.ceil(matching.length / per));
  page = Math.min(page, pages);
  const first = (page - 1) * per;
  const onPage = matching.slice(first, first + per);
  list.removeAttribute("aria-busy");
  list.replaceChildren(...onPage.map(row));
  list.hidden = onPage.length === 0;
  empty.hidden = onPage.length > 0;
  range.textContent = matching.length ? `${first + 1}–${first + onPage.length} of ${matching.length}` : "";
  pager.hidden = pages < 2;
  drawPager(pager, { page, pages, onPage: (n) => load(n) });
  all.checked = onPage.length > 0 && onPage.every((f) => chosen.has(f.id));
  drawSelection();
}

function row(f: File): HTMLElement {
  const li = document.createElement("li");
  li.innerHTML = `
    <div class="t-item">
      <span class="t-item-pick"><input type="checkbox" aria-label="Choose"></span>
      <span class="t-tile"><tofu-icon></tofu-icon></span>
      <span class="t-item-main"><span class="t-item-title"></span><span class="t-item-sub"></span></span>
      <span class="t-item-end"></span>
    </div>`;
  const box = li.querySelector("input")!;
  box.checked = chosen.has(f.id);
  box.disabled = f.uploading !== undefined;
  box.addEventListener("change", () => {
    if (box.checked) chosen.add(f.id);
    else chosen.delete(f.id);
    drawSelection();
  });
  const tile = li.querySelector<HTMLElement>(".t-tile")!;
  tile.style.setProperty("--tile", kinds[f.kind].tile);
  if (f.kind === "code") tile.classList.add("muted");
  tile.querySelector("tofu-icon")!.setAttribute("name", kinds[f.kind].icon);
  li.querySelector(".t-item-title")!.textContent = f.name;
  const end = li.querySelector(".t-item-end")!;
  if (f.uploading !== undefined) {
    li.querySelector(".t-item-sub")!.textContent = `Uploading · ${f.uploading}% of ${size(f.bytes)}`;
    const ring = document.createElement("span");
    ring.className = "t-ring";
    ring.style.setProperty("--value", String(f.uploading));
    ring.setAttribute("role", "progressbar");
    ring.setAttribute("aria-valuenow", String(f.uploading));
    ring.setAttribute("aria-label", `Uploading ${f.name}`);
    end.append(ring);
    const bar = document.createElement("progress");
    bar.className = "t-progress edge";
    bar.max = 100;
    bar.value = f.uploading;
    li.append(bar);
  } else {
    li.querySelector(".t-item-sub")!.textContent = `${size(f.bytes)} · ${ago(f.at)}`;
    const info = document.createElement("button");
    info.type = "button";
    info.className = "t-btn icon small quiet";
    info.setAttribute("aria-label", `Details of ${f.name}`);
    info.innerHTML = `<tofu-icon name="info"></tofu-icon>`;
    info.addEventListener("click", (event) => {
      event.preventDefault();
      details(f);
    });
    end.append(info);
  }
  return li;
}

function skeletonRow(): HTMLElement {
  const li = document.createElement("li");
  li.className = "t-item";
  const wide = 35 + Math.round(Math.random() * 35);
  li.innerHTML = `
    <span class="t-item-lead"><span class="t-skeleton circle"></span></span>
    <span class="t-item-main"><span class="t-skeleton line" style="width: ${wide}%"></span><span class="t-skeleton line" style="width: 22%"></span></span>`;
  return li;
}

function drawSelection() {
  editing.refresh();
}

const dialog = document.querySelector<HTMLDialogElement>("#details")!;
function details(f: File) {
  dialog.querySelector("#details-title")!.textContent = f.name;
  const facts: [string, string, string?][] = [
    ["Size", size(f.bytes)],
    ["Kind", { image: "JPEG picture", doc: "PDF document", archive: "ZIP archive", code: "Shell script" }[f.kind]],
    ["Added", new Date(f.at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })],
    ["Checksum", `sha256:${(f.id * 2654435761).toString(16).padStart(8, "0").repeat(4).slice(0, 32)}`, "mono wide"],
  ];
  dialog.querySelector("#details-list")!.replaceChildren(
    ...facts.map(([label, value, cls]) => {
      const div = document.createElement("div");
      const dt = document.createElement("dt");
      dt.textContent = label;
      const dd = document.createElement("dd");
      dd.textContent = value;
      if (cls) dd.className = cls;
      div.append(dt, dd);
      return div;
    }),
  );
  open = f;
  dialog.querySelector<HTMLInputElement>("#details-link")!.value = `https://files.example.net/s/${f.id.toString(36)}-${f.name}`;
  dialog.showModal();
}
dialog.querySelector("#details-close")!.addEventListener("click", () => dialog.close());
let open: File | null = null;
dialog.addEventListener("close", () => (open = null));
dialog.querySelector("#file-rename")!.addEventListener("click", async () => {
  if (!open) return;
  const f = open;
  const name = await askText({ title: "Rename file", value: f.name, ok: "Rename", required: true });
  if (name === null) return;
  f.name = name;
  dialog.querySelector("#details-title")!.textContent = name;
  draw();
});
dialog.querySelector("#file-download")!.addEventListener("click", () => {
  if (open) toast(`Downloading ${open.name} (not really)`);
});
dialog.querySelector("#file-delete")!.addEventListener("click", async () => {
  if (!open) return;
  const f = open;
  if (!(await ask({ title: `Delete ${f.name}?`, body: "It goes to the bin for 30 days first.", ok: "Delete", danger: true }))) return;
  files = files.filter((x) => x !== f);
  chosen.delete(f.id);
  dialog.close();
  draw();
  toast(`Deleted ${f.name}`);
});

all.addEventListener("change", () => {
  const first = (page - 1) * per;
  for (const f of shown().slice(first, first + per)) {
    if (f.uploading !== undefined) continue;
    if (all.checked) chosen.add(f.id);
    else chosen.delete(f.id);
  }
  draw();
});

document.querySelector("#rename")!.addEventListener("click", async () => {
  const f = files.find((x) => chosen.has(x.id));
  if (!f) return;
  const name = await askText({ title: "Rename file", value: f.name, ok: "Rename", required: true });
  if (name === null) return;
  f.name = name;
  draw();
});

// Move: the folder is picked from a tree in a dialog, which is narrow enough to show one folder at a time.
const moveTo = document.querySelector<HTMLDialogElement>("#move-to")!;
const moveTree = document.querySelector<TofuTree>("#move-tree")!;
const moveOk = document.querySelector<HTMLButtonElement>("#move-ok")!;
const moveWhere = document.querySelector<HTMLElement>("#move-where")!;
moveTree.addEventListener("tree-choose", () => {
  const to = moveTree.chosen[0];
  moveOk.disabled = !to;
  moveWhere.textContent = to ? to.join(" / ") : "Choose a folder.";
});
document.querySelector("#move")!.addEventListener("click", () => {
  moveTree.load = loadFolders;
  moveOk.disabled = true;
  moveWhere.textContent = "Choose a folder.";
  moveTo.showModal();
});
document.querySelector("#move-cancel")!.addEventListener("click", () => moveTo.close());
moveOk.addEventListener("click", () => {
  const to = moveTree.chosen[0];
  if (!to) return;
  const n = chosen.size;
  files = files.filter((f) => !chosen.has(f.id));
  chosen.clear();
  moveTo.close();
  editing.stop();
  draw();
  toast(`Moved ${n} ${n === 1 ? "file" : "files"} to ${to.join(" / ")}`);
});

document.querySelector("#download")!.addEventListener("click", () => {
  toast(`Downloading ${chosen.size} ${chosen.size === 1 ? "file" : "files"} (not really)`);
});

document.querySelector("#delete")!.addEventListener("click", async () => {
  const n = chosen.size;
  const yes = await ask({
    title: `Delete ${n} ${n === 1 ? "file" : "files"}?`,
    body: "They go to the bin for 30 days first.",
    ok: "Delete",
    danger: true,
  });
  if (!yes) return;
  const before = files;
  files = files.filter((f) => !chosen.has(f.id));
  chosen.clear();
  draw();
  toast(`Deleted ${n} ${n === 1 ? "file" : "files"}`, {
    action: {
      label: "Undo",
      run: () => {
        files = before;
        draw();
      },
    },
  });
});

// Two pretend uploads: they go to the top of the first page and fill up.
document.querySelector("#upload")!.addEventListener("click", () => {
  const fresh: File[] = [
    { id: next++, name: "new-photo.jpg", bytes: 3_400_000, at: Date.now(), kind: "image", uploading: 0 },
    { id: next++, name: "slides.pdf", bytes: 9_100_000, at: Date.now(), kind: "doc", uploading: 0 },
  ];
  files.unshift(...fresh);
  query = "";
  document.querySelector<HTMLInputElement>("#search")!.value = "";
  page = 1;
  draw();
  const tick = setInterval(() => {
    for (const [i, f] of fresh.entries()) f.uploading = Math.min(100, (f.uploading ?? 0) + (i === 0 ? 9 : 5));
    for (const f of fresh) if (f.uploading === 100) delete f.uploading;
    if (fresh.every((f) => f.uploading === undefined)) {
      clearInterval(tick);
      toast("Uploaded 2 files", { tone: "ok" });
    }
    if (page === 1) draw();
  }, 160);
});

document.querySelector("#search")!.addEventListener("input", (event) => {
  query = (event.target as HTMLInputElement).value;
  page = 1;
  draw();
});

function size(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
}

function ago(at: number): string {
  const minutes = Math.round((Date.now() - at) / minute);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.round(hours / 24)} d ago`;
}

load(1);
