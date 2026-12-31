/* The components page: its colour swatches, and what its example buttons do. */

import { ask, askText, checklist, chooseOne, compare, connection, copy, draft, during, eachRow, findPick, form, fullScreen, order, type PageIcon, pageRow, slots, tile, track, PALETTES, setPalette, setTextSize, swatches as paletteStrip, type DictationSource, drawPager, icons, pick as pickOne, Settings, settingsGroup, Sheet, textScale, type TextSize, type TofuDictate, type TofuTree, toast, viewImage, type Wait, watchTextSize } from "../src/index.ts";
import { addFolder, loadAll, loadFolders } from "./folders.ts";
import { motionChoice, showMarkup } from "./common.ts";

const colours = [
  "bg", "surface", "surface-2", "raised", "elevated", "text", "muted", "link",
  "accent", "accent-soft", "ok", "warn", "danger", "pink", "purple", "hair", "scrim", "scrim-deep",
];
const swatches = document.querySelector("#swatches")!;
for (const name of colours) {
  const swatch = document.createElement("div");
  swatch.className = "swatch";
  const chip = document.createElement("i");
  chip.style.background = `var(--t-${name})`;
  const label = document.createElement("span");
  label.textContent = `--t-${name}`;
  swatch.append(chip, label);
  swatches.append(swatch);
}

// Every icon, with its name; a press copies its markup.
const grid = document.querySelector("#icon-grid")!;
for (const name of Object.keys(icons)) {
  const cell = document.createElement("button");
  cell.type = "button";
  cell.className = "icon-cell";
  cell.title = `<tofu-icon name="${name}">`;
  cell.innerHTML = `<tofu-icon name="${name}" size="22"></tofu-icon><span></span>`;
  cell.querySelector("span")!.textContent = name;
  cell.addEventListener("click", async () => {
    if (await copy(`<tofu-icon name="${name}"></tofu-icon>`)) toast(`Copied <tofu-icon name="${name}">`);
  });
  grid.append(cell);
}

// Dictation, from pretend sources that need no microphone. One "hears" a few sentences, a word at a time, and
// says how loud it is; one hears the same but says nothing of loudness, so its effect pulses; the last loses its
// connection a moment in.
const sentences = ["The quick brown fox jumps over the lazy dog.", "Tofu is made from soy milk.", "This is the last thing I heard."];
const pretend = (loudness: boolean): DictationSource => ({
  async start(_options, on) {
    await new Promise((done) => setTimeout(done, 300));
    let sentence = 0;
    let words: string[] = [];
    let heard = 0;
    const timer = setInterval(() => {
      const all = sentences[sentence % sentences.length]!.split(" ");
      if (heard === 0) on.speech(true);
      words = all.slice(0, ++heard);
      if (heard < all.length) on.partial(words.join(" "));
      else {
        on.final(words.join(" "));
        on.speech(false);
        sentence += 1;
        heard = 0;
        words = [];
      }
    }, 220);
    // A voice: syllables four times a second, louder and softer across a phrase, silent between sentences.
    const began = performance.now();
    const meter = loudness
      ? setInterval(() => {
          const t = (performance.now() - began) / 1000;
          const syllable = Math.max(0, Math.sin(2 * Math.PI * 3.6 * t + Math.sin(t * 1.7) * 2)) ** 0.7;
          on.level(heard ? Math.min(1, syllable * (0.6 + 0.4 * Math.sin(t * 2.5)) + Math.random() * 0.12) : 0);
        }, 40)
      : undefined;
    return {
      stop() {
        clearInterval(timer);
        clearInterval(meter);
        setTimeout(() => {
          if (words.length) on.final(words.join(" "));
          on.speech(false);
          on.end();
        }, 250);
      },
    };
  },
});
const failing: DictationSource = {
  async start(_options, on) {
    await new Promise((done) => setTimeout(done, 300));
    on.speech(true);
    on.partial("Hello");
    const timer = setTimeout(() => {
      on.error({ code: "network", message: "Lost the connection to the speech service" });
      on.end();
    }, 1200);
    return { stop: () => (clearTimeout(timer), on.end()) };
  },
};
for (const id of ["dictate-ok", "dictate-ring", "dictate-blob", "dictate-liquid"]) document.querySelector<TofuDictate>(`#${id}`)!.source = pretend(true);
document.querySelector<TofuDictate>("#dictate-hold")!.source = pretend(false);
for (const id of ["dictate-fail", "dictate-off"]) document.querySelector<TofuDictate>(`#${id}`)!.source = failing;

// The first mic's effect, chosen.
const effectSeg = document.querySelector("#dictate-effect")!;
effectSeg.addEventListener("click", (event) => {
  const pressed = (event.target as Element).closest<HTMLButtonElement>("button");
  if (!pressed) return;
  for (const b of effectSeg.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b === pressed));
  document.querySelector("#dictate-ok")!.setAttribute("effect", pressed.dataset.effect!);
});

// Markup is taken before any example is pressed, so it shows what was written.
showMarkup();

// Choosing rows brings up the bar that says how many.
const pick = document.querySelector("#pick")!;
const bar = pick.querySelector<HTMLElement>(".t-selbar")!;
pick.addEventListener("change", () => {
  const n = pick.querySelectorAll("input:checked").length;
  bar.hidden = n === 0;
  bar.querySelector("span")!.textContent = `${n} selected`;
});
bar.addEventListener("click", (event) => {
  if (!(event.target as Element).closest("button")) return;
  for (const box of pick.querySelectorAll<HTMLInputElement>("input:checked")) box.checked = false;
  bar.hidden = true;
  toast("Done (not really)");
});

// A pager that pages.
const pagerNav = document.querySelector<HTMLElement>("#pager-demo")!;
const goTo = (page: number) => drawPager(pagerNav, { page, pages: 12, onPage: goTo });
goTo(5);

// The upload runs: the bar and the ring fill together.
const meter = document.querySelector<HTMLProgressElement>("#meter")!;
const meterValue = document.querySelector<HTMLElement>("#meter-value")!;
const ring = document.querySelector<HTMLElement>("#meter-ring")!;
const run = document.querySelector<HTMLButtonElement>("#meter-run")!;
run.addEventListener("click", () => {
  run.disabled = true;
  let value = 0;
  const step = setInterval(() => {
    value = Math.min(100, value + 4);
    meter.value = value;
    meterValue.textContent = `${value}%`;
    ring.style.setProperty("--value", String(value));
    if (value === 100) {
      clearInterval(step);
      run.disabled = false;
      toast("Uploaded", { tone: "ok" });
    }
  }, 80);
});

// A segmented control's buttons take turns being on.
for (const seg of document.querySelectorAll(".ex .t-seg")) {
  seg.addEventListener("click", (event) => {
    const pressed = (event.target as Element).closest("button");
    if (!pressed) return;
    for (const b of seg.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b === pressed));
  });
}

const busy = document.querySelector<HTMLButtonElement>("#busy")!;
busy.addEventListener("click", () => {
  busy.setAttribute("aria-busy", "true");
  setTimeout(() => {
    busy.removeAttribute("aria-busy");
    toast("Done", { tone: "ok" });
  }, 1500);
});

for (const button of document.querySelectorAll<HTMLElement>("[data-toast]")) {
  button.addEventListener("click", () => {
    toast(button.dataset.toast!, { tone: button.dataset.tone as "ok" | "bad" | undefined });
  });
}

document.querySelector("#undo-toast")!.addEventListener("click", () => {
  toast("Moved to the archive", { action: { label: "Undo", run: () => toast("Put back") } });
});

// The picker: symbols in groups, and what the search finds among their names.
const symbols = [
  { name: "Weather", items: [["☀️", "sun"], ["🌤️", "sun behind cloud"], ["☁️", "cloud"], ["🌧️", "rain"], ["⛈️", "storm"], ["❄️", "snow"], ["🌈", "rainbow"], ["🌙", "moon"]] },
  { name: "Food", items: [["🍎", "apple"], ["🍋", "lemon"], ["🥕", "carrot"], ["🍞", "bread"], ["🧀", "cheese"], ["🍜", "noodles"], ["🍰", "cake"], ["☕", "coffee"]] },
  { name: "Places", items: [["🏠", "house"], ["🏫", "school"], ["🏖️", "beach"], ["⛰️", "mountain"], ["🏕️", "camp"], ["🌋", "volcano"], ["🗼", "tower"], ["🌉", "bridge"]] },
].map((g) => ({ name: g.name, items: g.items.map(([value, label]) => ({ value: value!, label: label! })) }));
document.querySelector("#demo-pick")!.addEventListener("click", async () => {
  const chosen = await pickOne({
    title: "Choose a symbol",
    search: "Search",
    empty: "No symbol found.",
    groups: (query: string) => {
      const q = query.trim().toLowerCase();
      return q ? [{ items: symbols.flatMap((g) => g.items).filter((i) => i.label.includes(q)) }] : symbols;
    },
  });
  toast(chosen === null ? "Nothing chosen" : `Chosen: ${chosen}`);
});

// The viewer: a picture drawn here, so the demo asks no other site for one.
document.querySelector("#demo-view")!.addEventListener("click", () => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 260"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(215 70% 62%)"/><stop offset="1" stop-color="hsl(160 50% 50%)"/></linearGradient></defs><rect width="400" height="260" fill="url(#g)"/><circle cx="300" cy="80" r="34" fill="hsl(48 95% 70%)"/><path d="M0 260L120 120l80 90 60-50 140 100z" fill="hsl(215 40% 30%)"/></svg>`;
  viewImage({ src: `data:image/svg+xml,${encodeURIComponent(svg)}`, name: "hills.svg", about: "a drawing", download: true, share: () => toast("Sharing hills.svg (not really)") });
});

// Full screen: a game in a frame of its own, which counts presses and keys, so that one that started over shows.
const game = document.createElement("iframe");
game.title = "A game that counts";
game.setAttribute("sandbox", "allow-scripts");
game.srcdoc = `<!doctype html><meta name="viewport" content="width=device-width"><style>
  html,body{height:100%;margin:0}
  button{width:100%;height:100%;border:0;font:600 24px system-ui;color:white;background:linear-gradient(135deg,hsl(215 60% 45%),hsl(160 50% 32%))}
</style><button>Press me, or a key: 0</button><script>
  let n=0;const b=document.querySelector("button");const add=()=>b.textContent="Press me, or a key: "+ ++n;
  b.onclick=add;onkeydown=e=>{if(!e.repeat&&e.key.length===1&&e.key!==" ")add()}
</script>`;
const alone = fullScreen(game);
document.querySelector("#demo-stage")!.append(alone.stage);
const fullButton = document.querySelector<HTMLButtonElement>("#demo-full")!;
fullButton.addEventListener("click", () => alone.enter(fullButton));

document.querySelector("#ask")!.addEventListener("click", async () => {
  const yes = await ask({ title: "Share this?", body: "Anyone with the link can open it.", ok: "Share" });
  toast(yes ? "Shared" : "Not shared");
});

document.querySelector("#ask-danger")!.addEventListener("click", async () => {
  const yes = await ask({ title: "Delete everything?", body: "This cannot be undone.", ok: "Delete", danger: true });
  toast(yes ? "Deleted (not really)" : "Kept", { tone: yes ? "bad" : undefined });
});

document.querySelector("#ask-text")!.addEventListener("click", async () => {
  const name = await askText({ title: "Name this album", body: "You can change it later.", value: "Summer", ok: "Save", required: true });
  toast(name === null ? "Not named" : `Named “${name}”`);
});

// Motion: the choice, what the system says, and things to try it on.
motionChoice(document.querySelector("#motion-seg")!);
const systemSays = document.querySelector("#motion-system")!;
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const showSystem = () => {
  systemSays.textContent = reduce.matches ? "This device asks for reduced motion." : "This device asks for full motion.";
};
reduce.addEventListener("change", showSystem);
showSystem();

const cards = document.querySelector("#motion-cards")!;
let cardCount = 0;
document.querySelector("#motion-card")!.addEventListener("click", () => {
  cardCount += 1;
  const card = document.createElement("article");
  card.className = "t-card new";
  card.innerHTML = `<header class="t-card-head"><h3 class="t-card-title"></h3><span class="t-card-meta">just now</span></header>`;
  card.querySelector("h3")!.textContent = `Card ${cardCount}`;
  cards.prepend(card);
  while (cards.children.length > 3) cards.lastElementChild!.remove();
});
document.querySelector("#motion-toast")!.addEventListener("click", () => toast("Saved", { tone: "ok" }));
document.querySelector("#motion-dialog")!.addEventListener("click", async () => {
  await ask({ title: "How did that feel?", body: "On a phone this comes up from the bottom as a sheet.", ok: "Nice" });
});

// ---------- The frame: a sheet with a page on top, and settings ----------

{
  const line = (words: string) => {
    const p = document.createElement("p");
    p.textContent = words;
    return p;
  };
  const sheet = new Sheet();
  const more = document.createElement("button");
  more.className = "t-btn";
  more.type = "button";
  more.textContent = "Open a page on top";
  more.addEventListener("click", () => sheet.push({ title: "A page on top with a long title", draw: () => line("Back, at the top, returns to the page before as it was.") }));
  document.querySelector("#demo-sheet")?.addEventListener("click", () =>
    sheet.open({ title: "A sheet", draw: () => [line("A page of its own over the app. Close it, press Escape, or press outside it."), more] }),
  );

  const page = (words: string) => () => {
    const row = document.createElement("div");
    row.className = "t-row";
    const main = document.createElement("span");
    main.className = "t-row-main";
    main.textContent = words;
    row.append(main);
    return [settingsGroup(undefined, [row])];
  };
  const settings = new Settings({
    me: { name: "Ada Lovelace", sub: "ada@example.net", picture: () => Object.assign(document.createElement("span"), { className: "t-avatar large", textContent: "AL" }) },
    groups: [
      { title: "You", pages: [
        { name: "Appearance", icon: "palette", sub: "Theme and motion", draw: page("How the app looks.") },
        { name: "Notifications", icon: "bell", sub: "What tells you", value: "On", draw: page("What tells you something happened.") },
      ] },
      { title: "This app", pages: [{ name: "Storage", icon: "server", sub: "What is kept", value: "2 GB", draw: page("What the app keeps, and where.") }] },
    ],
    foot: { name: "Sign out", danger: true, act: () => void settings.close().then(() => toast("Signed out (not really)")) },
  });
  document.querySelector("#demo-me")?.addEventListener("click", () => settings.open());
}

// Rows that open an app: one with a picture, one whose picture is not there, and a plain icon among them.
{
  const row = (name: string, sub: string, icon: PageIcon) =>
    pageRow({ name, sub, icon }, () => toast(`${name} would open here`));
  document.querySelector("#demo-tiles")!.append(
    settingsGroup("Apps", [
      row("Recipes", "Brings a picture", () => tile("app", { src: "icon.svg" })),
      row("Files", "Its picture cannot be read", () => tile("app", { src: "data:image/png,none" })),
      row("All apps", "An icon by its name", "app"),
    ]),
  );
}

// Trees over made-up folders (folders.ts): an explorer, a folder picker, one to choose several in, and one that
// shows a folder at a time.
{
  const tree = (id: string) => document.querySelector<TofuTree>(id)!;
  const words = (path: string[]) => path.join(" / ");

  const files = tree("#tree-files");
  files.load = loadAll;
  files.addEventListener("tree-open", (event) => {
    const { path } = (event as CustomEvent<{ path: string[] }>).detail;
    document.querySelector("#tree-opened")!.textContent = `Opened ${words(path)}`;
  });

  const pick = tree("#tree-pick");
  pick.load = loadFolders;
  const picked = document.querySelector("#tree-picked")!;
  pick.addEventListener("tree-choose", () => {
    picked.textContent = pick.chosen[0] ? `Chosen: ${words(pick.chosen[0])}` : "No folder chosen.";
  });
  document.querySelector("#tree-new")!.addEventListener("click", async () => {
    // In the folder chosen, or with none chosen in the folder in front.
    const into = pick.chosen[0] ?? pick.folder;
    const name = (await askText({ title: "New folder", body: into.length ? `In ${words(into)}.` : "At the top.", label: "Name", ok: "Make it" }))?.trim();
    if (!name) return;
    if (!addFolder(into, name)) return void toast(`There is a ${name} there already`);
    await pick.refresh(into);
    await pick.reveal([...into, name]);
    pick.chosen = [[...into, name]];
    picked.textContent = `Chosen: ${words([...into, name])}`;
  });

  const many = tree("#tree-many");
  // The same rows, with the text files marked as ones that cannot be chosen.
  many.load = async (path, from) => {
    const got = await loadAll(path, from);
    const rows = Array.isArray(got) ? got : got.rows;
    return { rows: rows.map((row) => ({ ...row, disabled: row.name.endsWith(".txt") })), more: !Array.isArray(got) && got.more };
  };
  many.addEventListener("tree-choose", () => {
    const n = many.chosen.length;
    document.querySelector("#tree-many-count")!.textContent = n ? `${n} chosen: ${many.chosen.map((p) => p.at(-1)).join(", ")}` : "None chosen.";
  });

  tree("#tree-column").load = loadAll;
}

// The palettes: a row each, its strip at the end; a tap uses it, and its row is ticked.
let chosen = "tofu";
const paletteList = document.querySelector("#palettes")!;
function drawPalettes() {
  paletteList.replaceChildren();
  for (const p of PALETTES) {
    const li = document.createElement("li");
    const row = document.createElement("button");
    row.type = "button";
    row.className = "t-item";
    const lead = document.createElement("span");
    lead.className = "t-item-lead";
    if (chosen === p.id) {
      const tick = document.createElement("tofu-icon");
      tick.setAttribute("name", "check");
      lead.append(tick);
    }
    const main = document.createElement("span");
    main.className = "t-item-main";
    const title = document.createElement("span");
    title.className = "t-item-title";
    title.textContent = p.name;
    main.append(title);
    const end = document.createElement("span");
    end.className = "t-item-end";
    end.append(paletteStrip(p.id));
    row.append(lead, main, end);
    row.addEventListener("click", () => {
      chosen = p.id;
      setPalette(chosen);
      drawPalettes();
    });
    li.append(row);
    paletteList.append(li);
  }
}
drawPalettes();

// Density: set on the page's root, so the whole gallery shows it. The demo does not keep it; an app does.
const densitySeg = document.querySelector("#density-seg")!;
densitySeg.addEventListener("click", (event) => {
  const pressed = (event.target as Element).closest<HTMLButtonElement>("button");
  if (!pressed) return;
  const density = pressed.dataset.densityChoice!;
  if (density === "normal") delete document.documentElement.dataset.density;
  else document.documentElement.dataset.density = density;
  for (const b of densitySeg.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b === pressed));
});

// Text size: the same way. The canvas is text no stylesheet reaches: it is drawn again when the size changes.
const textSizeSeg = document.querySelector("#text-size-seg")!;
textSizeSeg.addEventListener("click", (event) => {
  const pressed = (event.target as Element).closest<HTMLButtonElement>("button");
  if (pressed) setTextSize(pressed.value as TextSize);
});
const textCanvas = document.querySelector<HTMLCanvasElement>("#text-size-canvas")!;
function drawTextSize() {
  const dots = devicePixelRatio;
  textCanvas.width = 260 * dots;
  textCanvas.height = 32 * dots;
  const pen = textCanvas.getContext("2d")!;
  const style = getComputedStyle(textCanvas);
  pen.scale(dots, dots);
  pen.font = `${15 * textScale()}px ${style.fontFamily}`;
  pen.fillStyle = style.color;
  pen.textBaseline = "middle";
  pen.fillText(`Drawn by a script at ${Math.round(textScale() * 100)}%`, 0, 16);
}
watchTextSize((size) => {
  for (const b of textSizeSeg.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.value === size));
  drawTextSize();
});
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", drawTextSize);
addEventListener("tofu-theme", drawTextSize);
void document.fonts.load("15px Nunito").then(drawTextSize, drawTextSize);

// An answer to tick: what is sent shows as a toast, and the list locks as it was sent.
const answer = checklist({
  label: "Which ones get a summary?",
  items: [
    { text: "Weekly review", sub: "9:00" },
    { text: "Budget check-in", sub: "11:30" },
    { text: "Design crit", sub: "13:00" },
    { text: "Planning", sub: "16:00" },
  ],
  picked: [0, 2],
  send: (n) => (n === 0 ? "None of them" : `Summarize ${n}`),
  all: "All",
  clear: "Clear",
  onSend: ({ words }) => toast(`Sent: ${words}`),
});
document.querySelector("#demo-answer")!.append(answer.el);

// The other answers, one after another, each with what it sends as a toast.
const sent = ({ words }: { words: string }) => toast(`Sent: ${words}`);
const answers = document.querySelector("#demo-answers")!;
answers.append(
  slots({
    label: "When can we meet?",
    columns: [
      { name: "Tue 17", slots: ["9:30", "13:00", "16:00"] },
      { name: "Wed 18", slots: ["10:00", "14:30", "16:30"] },
      { name: "Thu 19", slots: ["9:00", "11:00", "15:00"] },
    ],
    picked: [[0, 0]],
    send: (n) => (n === 0 ? "None of these" : `Offer ${n}`),
    onSend: sent,
  }).el,
  chooseOne({
    label: "Which one?",
    options: [
      { title: "Design crit", about: "3:00 to 4:00, eight people" },
      { title: "Planning", about: "3:00 to 3:30, two people" },
    ],
    pick: "Keep",
    onSend: sent,
  }).el,
  draft({ head: "To: Robin · Re: The offsite", text: "Hi Robin, the week of the 12th works for me. Tuesday or Wednesday would be best.", send: "Use this", onSend: sent }).el,
  form({
    label: "Booking",
    fields: [{ label: "Day", type: "date", value: "2027-01-08" }, { label: "Time", type: "time", value: "20:00" }, { label: "People", type: "number", value: "4" }],
    send: "Book it",
    onSend: sent,
  }).el,
  eachRow({
    label: "Triage",
    rows: [{ text: "Robin", sub: "The offsite" }, { text: "Billing", sub: "Your invoice" }, { text: "Digest", sub: "This week" }],
    choices: ["Reply", "Later", "Archive"],
    set: [0, null, 2],
    send: (n) => `Do these ${n}`,
    onSend: sent,
  }).el,
  findPick({
    label: "Which Sam?",
    items: [
      { text: "Sam Lee", sub: "Design, Lisbon" },
      { text: "Sam Ortiz", sub: "Sales, Remote" },
      { text: "Sam Patel", sub: "Design systems, Oslo" },
      { text: "Sam Weber", sub: "Finance, Berlin" },
    ],
    filter: "Filter",
    empty: "Nobody matches.",
    onSend: sent,
  }).el,
  compare({
    label: "Three trains",
    options: ["07:10", "11:45", "15:20"],
    facts: [
      { label: "Changes", values: ["None", "One", "One"] },
      { label: "Takes", values: ["2h 40", "3h 15", "3h 05"] },
      { label: "Price", values: ["$61", "$48", "$45"] },
    ],
    pick: "Pick",
    onSend: sent,
  }).el,
  order({ label: "What first?", items: [{ text: "Budget deck" }, { text: "Contract reply" }, { text: "Hiring feedback" }, { text: "Expenses" }], send: "Use this order", onSend: sent }).el,
  track({ label: "Packing", items: [{ text: "Passport" }, { text: "Charger" }, { text: "Rain jacket" }, { text: "Tickets" }], ticked: [0, 1], onTick: (i, done) => toast(`${done ? "Ticked" : "Unticked"} ${i + 1}`) }).el,
);

// A folded question: Show more opens the summary and lays the attachments out whole, Show less folds them again.
const folded = document.querySelector<HTMLElement>("#demo-fold")!;
folded.querySelector(".t-ask-fold")!.addEventListener("click", (event) => {
  const button = event.currentTarget as HTMLButtonElement;
  const open = button.getAttribute("aria-expanded") !== "true";
  button.setAttribute("aria-expanded", String(open));
  button.textContent = open ? "Show less" : "Show more";
  folded.querySelector(".t-ask-body")!.classList.toggle("folded", !open);
  folded.querySelector(".t-attach-list")!.classList.toggle("compact", !open);
});

// Choices: the open one puts the reader in the message box (here, it only steps the others back); any other
// one is sent.
const choices = document.querySelector<HTMLElement>("#demo-choices")!;
choices.addEventListener("click", (event) => {
  const choice = (event.target as Element).closest<HTMLButtonElement>(".t-choice");
  if (!choice) return;
  if (choice.classList.contains("open")) {
    const own = choice.getAttribute("aria-pressed") !== "true";
    choice.setAttribute("aria-pressed", String(own));
    choices.classList.toggle("own", own);
    return;
  }
  toast(`Answered: ${choice.querySelector(".t-choice-label")!.textContent}`);
});

// Waiting: every press here goes through during(), with an answer that takes as long as chosen.
const waitMs = document.querySelector<HTMLElement>("#wait-ms")!;
waitMs.addEventListener("click", (event) => {
  const chosen = (event.target as HTMLElement).closest("button");
  if (!chosen) return;
  for (const b of waitMs.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b === chosen));
});
const chosenWait = () => waitMs.querySelector<HTMLElement>('[aria-pressed="true"]')!;
/** Work that ends, or fails, after the time chosen above. */
const waitAnswer = (times = 1) => {
  const chosen = chosenWait();
  return new Promise<void>((resolve, reject) =>
    setTimeout(() => (chosen.dataset.fail === undefined ? resolve() : reject(new Error("The server refused it"))), Number(chosen.dataset.ms) * times),
  );
};
for (const button of document.querySelectorAll<HTMLButtonElement>("[data-wait-try]")) {
  const press = () => {
    const ms = Number(chosenWait().dataset.ms);
    const wait = during(waitAnswer(), { on: button, slow: "The server is slow to answer", again: press });
    if (button.dataset.known === undefined) return;
    const started = Date.now();
    const step = setInterval(() => {
      const sent = (Date.now() - started) / ms;
      wait.to(sent);
      if (sent >= 1) clearInterval(step);
    }, 40);
  };
  button.addEventListener("click", press);
}
for (const box of document.querySelectorAll<HTMLInputElement>("[data-wait-switch]")) {
  // The switch moves at once and stays; it goes back, with the reason, only when the change is refused.
  box.addEventListener("change", () => void during(waitAnswer(), { on: box }).settled.catch(() => (box.checked = !box.checked)));
}
for (const select of document.querySelectorAll<HTMLSelectElement>("[data-wait-select]")) {
  // A select does as a switch does: it shows the new choice at once, and the one before when it is refused.
  let kept = select.value;
  select.addEventListener("change", () => {
    during(waitAnswer(), { on: select }).settled.then(
      () => (kept = select.value),
      () => (select.value = kept),
    );
  });
}
document.querySelector("#wait-chip-run")!.addEventListener("click", () => during(waitAnswer(), { on: document.querySelector<HTMLElement>("#wait-chip")! }));
const waitCard = document.querySelector<HTMLElement>("#wait-card")!;
const approveInSteps = () => {
  const ms = Number(chosenWait().dataset.ms);
  const wait = during(waitAnswer(3), { on: waitCard, steps: ["Written to the server", "Starting the build", "Moving the card"], again: approveInSteps });
  setTimeout(() => wait.step(1), ms);
  setTimeout(() => wait.step(2), ms * 2);
};
document.querySelector("#wait-card-run")!.addEventListener("click", approveInSteps);
const waitView = document.querySelector<HTMLElement>("#wait-view")!;
const readView = () => {
  const wait = during(waitAnswer(), { on: waitView, words: "Reading the page from the server…", slow: "The server is slow to answer", again: readView });
  // A failure is already said in the view, with Try again: nothing more to do for it here.
  wait.done(() => {
    waitView.textContent = `The page, as it was read at ${new Date().toLocaleTimeString()}. Read it again: these words stay, and a line runs along the top.`;
  });
};
document.querySelector("#wait-view-first")!.addEventListener("click", () => {
  waitView.replaceChildren();
  readView();
});
document.querySelector("#wait-view-again")!.addEventListener("click", readView);
// A failure belongs to the album it was asked of: when another is chosen, the count takes its own back.
const countRun = document.querySelector<HTMLButtonElement>("#wait-forget-run")!;
let counting: Wait<void> | undefined;
const count = () => {
  counting = during(waitAnswer(), { on: countRun, again: count });
};
countRun.addEventListener("click", count);
document.querySelector("#wait-forget-album")!.addEventListener("change", () => counting?.forget());
document.querySelector("#wait-top")!.addEventListener("click", () => during(waitAnswer()));
const online = connection();
document.querySelector("#wait-net")!.addEventListener("click", () => {
  online(false);
  setTimeout(() => online(true), 5000);
});
