/* The Inbox sample app: threads in a list beside the one open, settings on a sheet with pages, and a sheet to
   write on. Kept in memory only. */

import { getTheme, initials, setTheme, Settings, settingsGroup, type SettingsOptions, Sheet, toast, type Theme } from "../src/index.ts";
import { motionChoice } from "./common.ts";

type Thread = { from: string; subject: string; when: string; letters: string[] };

const threads: Thread[] = [
  { from: "Grace Hopper", subject: "The compiler works", when: "9:41", letters: ["It ran on the first try.", "Well, the third. Come and see."] },
  { from: "Alan Turing", subject: "Tea on Thursday?", when: "Yesterday", letters: ["Thursday at four, if the weather holds."] },
  { from: "Katherine Johnson", subject: "The numbers", when: "Mon", letters: ["I checked them twice. They hold."] },
  { from: "Book club", subject: "Next month", when: "Sun", letters: ["The Left Hand of Darkness. Bring snacks."] },
  { from: "Hedy Lamarr", subject: "Frequency hopping", when: "Fri", letters: ["A sketch is attached. Tell me what you think."] },
];
let open = 0;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const app = $("app");

function make<K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = ""): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text) node.textContent = text;
  return node;
}

function avatar(name: string, large = false): HTMLElement {
  return make("span", large ? "t-avatar large" : "t-avatar", initials(name));
}

/** The list: each thread a row, the open one lit. */
function drawList() {
  $("threads").replaceChildren(
    ...threads.map((t, i) => {
      const li = make("li");
      const row = make("button", "t-item");
      row.type = "button";
      if (i === open) row.setAttribute("aria-current", "true");
      const main = make("span", "t-item-main");
      main.append(make("span", "t-item-title", t.from), make("span", "t-item-sub", t.subject));
      const lead = make("span", "t-item-lead");
      lead.append(avatar(t.from));
      row.append(lead, main, make("span", "t-item-end", t.when));
      row.addEventListener("click", () => {
        open = i;
        app.dataset.show = "main";
        draw();
      });
      li.append(row);
      return li;
    }),
  );
}

/** The thread open: who it is from, and its letters. */
function drawThread() {
  const t = threads[open]!;
  $("who").textContent = t.from;
  $("thread").replaceChildren(
    ...t.letters.map((words) => {
      const card = make("article", "t-card");
      const body = make("div", "t-card-body", words);
      card.append(body);
      return card;
    }),
  );
}

function draw() {
  drawList();
  drawThread();
}

$("back").addEventListener("click", () => {
  app.dataset.show = "list";
});

// ---------- Settings ----------

let notify = true;
let size: "Small" | "Usual" | "Large" = "Usual";

function seg<T extends string>(label: string, choices: T[], now: T, pick: (c: T) => void): HTMLElement {
  const box = make("div", "t-seg small");
  box.setAttribute("role", "group");
  box.setAttribute("aria-label", label);
  for (const c of choices) {
    const b = make("button", "", c);
    b.type = "button";
    b.setAttribute("aria-pressed", String(c === now));
    b.addEventListener("click", () => {
      for (const o of box.querySelectorAll("button")) o.setAttribute("aria-pressed", String(o === b));
      pick(c);
    });
    box.append(b);
  }
  return box;
}

function row(name: string, end: Node, sub = ""): HTMLElement {
  const r = make("div", "t-row");
  const main = make("span", "t-row-main");
  main.append(make("span", "", name));
  if (sub) main.append(make("small", "t-row-sub", sub));
  r.append(main, end);
  return r;
}

function value(name: string, v: string): HTMLElement {
  return row(name, make("span", "t-row-value", v));
}

function switchFor(label: string, on: boolean, flip: (on: boolean) => void): HTMLElement {
  const input = make("input", "t-switch");
  input.type = "checkbox";
  input.checked = on;
  input.setAttribute("aria-label", label);
  input.addEventListener("change", () => flip(input.checked));
  return input;
}

function themeSeg(): HTMLElement {
  const names: Record<Theme, string> = { system: "System", light: "Light", dark: "Dark" };
  const back = Object.fromEntries(Object.entries(names).map(([k, v]) => [v, k])) as Record<string, Theme>;
  return seg("Theme", Object.values(names), names[getTheme()], (c) => setTheme(back[c]!));
}

function motionSeg(): HTMLElement {
  const box = make("div", "t-seg small");
  box.setAttribute("role", "group");
  box.setAttribute("aria-label", "Motion");
  for (const [choice, words] of [["system", "System"], ["full", "Full"], ["reduced", "Reduced"], ["off", "Off"]]) {
    const b = make("button", "", words);
    b.type = "button";
    b.dataset.motionChoice = choice;
    box.append(b);
  }
  motionChoice(box);
  return box;
}

const base: SettingsOptions = {
  me: {
    name: "Ada Lovelace",
    sub: "ada@example.net",
    picture: () => avatar("Ada Lovelace", true),
    draw: () => [
      settingsGroup(undefined, [value("Name", "Ada Lovelace"), value("Address", "ada@example.net")], "Your name is what others see beside your letters."),
    ],
  },
  groups: [
    {
      title: "You",
      pages: [
        {
          name: "Appearance",
          icon: "palette",
          sub: "Theme, motion, text size",
          draw: () => [
            settingsGroup(undefined, [row("Theme", themeSeg()), row("Motion", motionSeg())]),
            settingsGroup(undefined, [row("Text size", seg("Text size", ["Small", "Usual", "Large"], size, (c) => (size = c)))]),
          ],
        },
        {
          name: "Notifications",
          icon: "bell",
          sub: "What tells you a letter came",
          value: "On",
          draw: () => [
            settingsGroup(undefined, [
              row("New letters", switchFor("New letters", notify, (on) => {
                notify = on;
                settings.update(options());
              })),
            ]),
          ],
        },
        { name: "Privacy", icon: "shield", sub: "Your devices, who may write", value: "2", draw: () => devices() },
      ],
    },
    {
      title: "This inbox",
      pages: [
        { name: "People", icon: "users", sub: "Who has an address here", value: "5", draw: () => people() },
        {
          name: "Advanced",
          icon: "flask",
          sub: "Versions, the logs",
          value: "1.4.2",
          draw: () => [
            settingsGroup("Versions", [value("Inbox", "1.4.2"), value("Server", "2.0.1")]),
            settingsGroup(undefined, [
              (() => {
                const logs = make("button", "t-row");
                logs.type = "button";
                const main = make("span", "t-row-main");
                main.append(make("span", "", "The logs"));
                const chev = make("span", "t-chev");
                logs.append(main, chev);
                logs.addEventListener("click", () =>
                  settings.sheet.push({
                    title: "The logs",
                    draw: () => [settingsGroup(undefined, ["Started", "Connected", "Checked for letters"].map((w, i) => value(w, `9:4${i}`)))],
                  }),
                );
                return logs;
              })(),
            ]),
          ],
        },
      ],
    },
  ],
  foot: { name: "Sign out", danger: true, act: () => void settings.close().then(() => toast("Signed out (not really)")) },
};
const settings = new Settings(base);

/** The options again, with what has changed since: a value in a row follows the setting. */
function options(): SettingsOptions {
  return {
    ...base,
    groups: base.groups.map((g) => ({
      ...g,
      pages: g.pages.map((p) => (p.name === "Notifications" ? { ...p, value: notify ? "On" : "Off" } : p)),
    })),
  };
}

function devices(): Node[] {
  return [
    settingsGroup(
      "Signed in",
      [value("This phone", "Now"), value("The laptop", "Yesterday")],
      "Sign out of a device you no longer have from the device's own settings.",
    ),
  ];
}

function people(): Node[] {
  return [settingsGroup(undefined, threads.slice(0, 5).map((t) => {
    const r = make("div", "t-row");
    const main = make("span", "t-row-main");
    main.append(make("span", "", t.from));
    r.append(avatar(t.from), main);
    return r;
  }))];
}

$("me").addEventListener("click", () => settings.open());

// ---------- Writing: a sheet of its own ----------

const write = new Sheet();
$("write").addEventListener("click", () =>
  write.open({
    title: "New message",
    draw: () => {
      const to = make("input", "t-input");
      to.placeholder = "To";
      to.setAttribute("aria-label", "To");
      const words = make("textarea", "t-textarea");
      words.placeholder = "Write something";
      words.setAttribute("aria-label", "The message");
      words.rows = 5;
      const send = make("button", "t-btn primary", "Send");
      send.type = "button";
      send.addEventListener("click", () => void write.close().then(() => toast("Sent (not really)")));
      const acts = make("div", "inbox-acts");
      acts.append(send);
      const box = make("div", "t-stack");
      box.append(to, words, acts);
      return box;
    },
  }),
);

draw();
