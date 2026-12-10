/* Made-up folders for the trees in the demo: nothing is read from a disk. One folder is slow, one is empty, one
   is long and comes twenty rows at a time, and one fails every other time it is opened. */

import type { TreeLoad, TreeRow } from "../src/index.ts";

type Entry = { name: string; size?: string; inside?: Entry[] };

const photos = (year: number, n: number): Entry[] => Array.from({ length: n }, (_, i) => ({ name: `${year}-${String(i + 1).padStart(3, "0")}.jpg`, size: `${2 + ((i * 7) % 5)}.${i % 10} MB` }));

const top: Entry[] = [
  {
    name: "Documents",
    inside: [
      { name: "Invoices", inside: [{ name: "march.pdf", size: "220 KB" }, { name: "april.pdf", size: "231 KB" }] },
      { name: "Letters", inside: [] },
      { name: "budget.ods", size: "48 KB" },
      { name: "notes.md", size: "12 KB" },
    ],
  },
  {
    name: "Photos",
    inside: [
      { name: "2025", inside: [{ name: "Garden", inside: photos(2025, 6) }, { name: "Holiday", inside: photos(2025, 9) }] },
      { name: "2026", inside: [{ name: "Beach", inside: photos(2026, 4) }] },
      { name: "Archive (long)", inside: photos(2019, 53) },
    ],
  },
  { name: "Music (slow)", inside: [{ name: "Evening", inside: [{ name: "one.flac", size: "31 MB" }] }, { name: "two.flac", size: "28 MB" }] },
  { name: "Shared drive (fails at first)", inside: [{ name: "Team", inside: [] }, { name: "readme.txt", size: "1 KB" }] },
  { name: "todo.txt", size: "2 KB" },
];

const PER = 20;
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const failed = new Set<string>();

function inside(path: string[]): Entry[] {
  let rows = top;
  for (const id of path) rows = rows.find((e) => e.name === id)?.inside ?? [];
  return rows;
}

const row = (e: Entry): TreeRow => ({ id: e.name, name: e.name, folder: e.inside !== undefined, end: e.size });

/** Every folder and file. */
export const loadAll: TreeLoad = async (path, from) => {
  const name = path.at(-1) ?? "";
  await wait(name.includes("slow") ? 1500 : 250);
  if (name.includes("fails") && !failed.has(name)) {
    failed.add(name);
    throw new Error("The shared drive did not answer.");
  }
  failed.delete(name);
  const all = inside(path);
  return { rows: all.slice(from, from + PER).map(row), more: from + PER < all.length };
};

/** Folders only, for choosing one to put something in. */
export const loadFolders: TreeLoad = async (path) => {
  await wait(200);
  return inside(path).filter((e) => e.inside).map(row);
};

/** Makes a folder in the folder at `path`; false when one of that name is there. */
export function addFolder(path: string[], name: string): boolean {
  const rows = inside(path);
  if (rows.some((e) => e.name === name)) return false;
  rows.push({ name, inside: [] });
  rows.sort((a, b) => Number(!a.inside) - Number(!b.inside) || a.name.localeCompare(b.name));
  return true;
}
