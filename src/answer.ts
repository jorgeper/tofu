/** Answer parts: a question's answer as a small control, small enough for a message in a conversation. Each is a
 *  convenience over typing the answer, so each gives back what was picked twice: as data, and as one line of
 *  words a person could have typed. The app sends those words as an ordinary message if it likes.
 *
 *  The parts: checklist (several of a list), slots (times in a grid), chooseOne (one of a few, side by side),
 *  draft (words to edit, then use), form (a few fields), eachRow (one choice for each row), findPick (one of
 *  many, with a filter), compare (options as columns of a table), order (rows put in order), and track (a
 *  checklist that keeps its ticks). Each answers once and then locks (`answered`), except track, which stays.
 *
 *  The first is the checklist: any number of the rows ticked, then one button sends them.
 *
 *    const list = checklist({
 *      items: [{ text: "Weekly review", sub: "9:00" }, { text: "Design crit", sub: "13:00" }],
 *      send: (n) => (n === 0 ? "None of them" : `Send ${n}`),
 *      all: "All",
 *      onSend: ({ picked, words }) => post(words),
 *    });
 *    bubble.append(list.el);
 *    // Later, however it was answered (by this list, or in words typed elsewhere):
 *    list.answered([0, 1]);
 *
 *  Tofu knows nothing of what the rows are: their words, and the words on every button, are the app's. */

export type AnswerItem = {
  /** What the row says. */
  text: string;
  /** A short grey line beside it (a time, a size), or nothing. */
  sub?: string;
  /** What it is called in the line of words given back: its text when left out. */
  words?: string;
};

/** What was picked: the rows' places in `items`, in order, and the line of words that says the same. */
export type Answer = { picked: number[]; words: string };

export type ChecklistOptions = {
  items: AnswerItem[];
  /** The words on the button that sends, for how many are ticked. With none ticked it still sends: an answer of none. */
  send: (count: number) => string;
  /** The words on the button that ticks every row, and on the same button once all are ticked (`clear`). Left
   *  out, there is no such button. */
  all?: string;
  clear?: string;
  /** Ticked at first. */
  picked?: number[];
  /** What the group is called, for a screen reader. */
  label?: string;
  /** How the last two words are joined in the line of words: "and" when left out. */
  and?: string;
  /** With the line of words for "none ticked": "none" when left out. */
  none?: string;
  /** Called once, when the button that sends is pressed. The list is answered from then on. */
  onSend: (answer: Answer) => void;
};

export type Checklist = {
  el: HTMLElement;
  /** What is ticked now. */
  readonly picked: number[];
  /** Locks the list on these rows, ticked: it was answered, here or in words typed elsewhere. */
  answered(picked: number[]): void;
};

/** One line from a list of words: "a", "a and b", "a, b and c". */
export function joinWords(words: string[], and = "and"): string {
  if (words.length <= 1) return words.join("");
  return `${words.slice(0, -1).join(", ")} ${and} ${words[words.length - 1]}`;
}

/** The answer for these rows ticked: their places in order, without repeats or places past the list, and the words. */
export function answerOf(items: AnswerItem[], picked: number[], words: { and?: string; none?: string } = {}): Answer {
  const places = [...new Set(picked)].filter((i) => Number.isInteger(i) && i >= 0 && i < items.length).sort((a, b) => a - b);
  const said = places.map((i) => items[i]!.words ?? items[i]!.text);
  return { picked: places, words: places.length === 0 ? (words.none ?? "none") : joinWords(said, words.and) };
}

export function checklist(options: ChecklistOptions): Checklist {
  const { items } = options;
  const el = document.createElement("div");
  el.className = "t-answer";
  el.setAttribute("role", "group");
  if (options.label) el.setAttribute("aria-label", options.label);

  const rows = document.createElement("div");
  rows.className = "t-answer-rows";
  const boxes = items.map((item, i) => {
    const row = document.createElement("label");
    row.className = "t-answer-row";
    const box = document.createElement("input");
    box.type = "checkbox";
    box.checked = options.picked?.includes(i) ?? false;
    const main = document.createElement("span");
    main.className = "t-answer-text";
    main.textContent = item.text;
    row.append(box, main);
    if (item.sub) {
      const sub = document.createElement("span");
      sub.className = "t-answer-sub";
      sub.textContent = item.sub;
      row.append(sub);
    }
    rows.append(row);
    return box;
  });

  const acts = document.createElement("div");
  acts.className = "t-answer-acts";
  const send = document.createElement("button");
  send.type = "button";
  send.className = "t-btn primary small";
  acts.append(send);
  let toggle: HTMLButtonElement | null = null;
  if (options.all) {
    toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "t-btn small";
    acts.append(toggle);
  }
  el.append(rows, acts);

  const picked = () => boxes.flatMap((b, i) => (b.checked ? [i] : []));
  const update = () => {
    const n = picked().length;
    send.textContent = options.send(n);
    if (toggle) toggle.textContent = n === items.length && n > 0 ? (options.clear ?? options.all!) : options.all!;
  };
  rows.addEventListener("change", update);
  toggle?.addEventListener("click", () => {
    const every = picked().length !== items.length;
    for (const b of boxes) b.checked = every;
    update();
  });

  let done = false;
  const answered = (places: number[]) => {
    done = true;
    const on = answerOf(items, places).picked;
    boxes.forEach((b, i) => {
      b.checked = on.includes(i);
      b.disabled = true;
    });
    el.classList.add("answered");
    acts.remove();
  };
  send.addEventListener("click", () => {
    if (done) return;
    const answer = answerOf(items, picked(), options);
    answered(answer.picked);
    options.onSend(answer);
  });
  update();

  return {
    el,
    get picked() {
      return picked();
    },
    answered,
  };
}

// ---------- what every part shares ----------

/** What a part gives back when it is sent: the value, and the same as one line of words. */
export type Sent<V> = { value: V; words: string };

/** A part on the page: its element, and `answered` to lock it on a value however it was answered. */
export type AnswerPart<V> = { el: HTMLElement; answered(value: V): void };

function make<K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text?: string): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = text;
  return el;
}

function frame(kind: string, label?: string): HTMLElement {
  const el = make("div", `t-answer ${kind}`);
  el.setAttribute("role", "group");
  if (label) el.setAttribute("aria-label", label);
  return el;
}

/** One of tofu's icons, as <tofu-icon>: answer.ts loads nothing that needs a page, so its words can be tested alone. */
function icon(name: string, size: number): HTMLElement {
  const i = document.createElement("tofu-icon");
  i.setAttribute("name", name);
  i.setAttribute("size", String(size));
  return i;
}

function button(cls: string, text: string): HTMLButtonElement {
  const b = make("button", cls, text);
  b.type = "button";
  return b;
}

/** Locks a part: every control in it is disabled, and its row of buttons goes. */
function lock(el: HTMLElement) {
  el.classList.add("answered");
  for (const c of el.querySelectorAll<HTMLInputElement | HTMLButtonElement | HTMLTextAreaElement>("input, button, textarea, select")) c.disabled = true;
  el.querySelector(".t-answer-acts")?.remove();
}

// ---------- slots: times in a grid ----------

export type SlotColumn = { name: string; slots: string[] };
/** A slot picked: its column and its place in that column. */
export type SlotPick = [column: number, slot: number];

/** The line of words for these slots: "Tue 17 at 9:30 and Wed 18 at 14:30", in the grid's order. */
export function slotWords(columns: SlotColumn[], picked: SlotPick[], words: { at?: string; and?: string; none?: string } = {}): string {
  const sorted = [...picked].filter(([c, s]) => columns[c]?.slots[s] !== undefined).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (sorted.length === 0) return words.none ?? "none";
  return joinWords(sorted.map(([c, s]) => `${columns[c]!.name} ${words.at ?? "at"} ${columns[c]!.slots[s]}`), words.and);
}

export type SlotsOptions = {
  columns: SlotColumn[];
  /** The words on the button that sends, for how many are picked. */
  send: (count: number) => string;
  picked?: SlotPick[];
  label?: string;
  at?: string;
  and?: string;
  none?: string;
  onSend: (sent: Sent<SlotPick[]>) => void;
};

/** Times in a grid, a column for each day (or any heading), any number of them picked. */
export function slots(options: SlotsOptions): AnswerPart<SlotPick[]> {
  const el = frame("t-answer-slots", options.label);
  const grid = make("div", "t-answer-grid");
  grid.style.setProperty("--cols", String(options.columns.length));
  const cells: { pick: SlotPick; b: HTMLButtonElement }[] = [];
  options.columns.forEach((col, c) => {
    const column = make("div", "t-answer-col");
    column.append(make("div", "t-answer-head", col.name));
    col.slots.forEach((slot, s) => {
      const b = button("t-answer-slot", slot);
      b.setAttribute("aria-label", `${col.name} ${options.at ?? "at"} ${slot}`);
      b.setAttribute("aria-pressed", String(options.picked?.some(([pc, ps]) => pc === c && ps === s) ?? false));
      b.addEventListener("click", () => {
        b.setAttribute("aria-pressed", String(b.getAttribute("aria-pressed") !== "true"));
        update();
      });
      cells.push({ pick: [c, s], b });
      column.append(b);
    });
    grid.append(column);
  });
  const acts = make("div", "t-answer-acts");
  const send = button("t-btn primary small", "");
  acts.append(send);
  el.append(grid, acts);
  const picked = () => cells.filter((x) => x.b.getAttribute("aria-pressed") === "true").map((x) => x.pick);
  const update = () => (send.textContent = options.send(picked().length));
  const answered = (value: SlotPick[]) => {
    for (const x of cells) x.b.setAttribute("aria-pressed", String(value.some(([c, s]) => c === x.pick[0] && s === x.pick[1])));
    lock(el);
  };
  send.addEventListener("click", () => {
    const value = picked();
    answered(value);
    options.onSend({ value, words: slotWords(options.columns, value, options) });
  });
  update();
  return { el, answered };
}

// ---------- chooseOne: one of a few, side by side ----------

export type ChoiceCard = { title: string; about?: string };

export type ChooseOneOptions = {
  options: ChoiceCard[];
  /** The words on each card's button ("Keep"). */
  pick: string;
  label?: string;
  onSend: (sent: Sent<number>) => void;
};

/** One of two or three things, shown side by side as cards, each with a button that picks it. */
export function chooseOne(options: ChooseOneOptions): AnswerPart<number> {
  const el = frame("t-answer-cards", options.label);
  const cards = options.options.map((o, i) => {
    const card = make("div", "t-answer-card");
    card.append(make("div", "t-answer-card-title", o.title));
    if (o.about) card.append(make("div", "t-answer-card-about", o.about));
    const b = button("t-btn small", options.pick);
    b.setAttribute("aria-label", `${options.pick}: ${o.title}`);
    b.addEventListener("click", () => {
      answered(i);
      options.onSend({ value: i, words: o.title });
    });
    card.append(b);
    el.append(card);
    return card;
  });
  const answered = (i: number) => {
    cards.forEach((c, n) => c.classList.toggle("on", n === i));
    lock(el);
  };
  return { el, answered };
}

// ---------- draft: words to edit, then use ----------

export type DraftOptions = {
  /** A line above the words (who it is to, what it is about). */
  head?: string;
  text: string;
  /** The words on the button that uses it. */
  send: string;
  label?: string;
  onSend: (sent: Sent<{ text: string; edited: boolean }>) => void;
};

/** Words the app wrote for the person, editable in place, then used with one button. */
export function draft(options: DraftOptions): AnswerPart<{ text: string }> {
  const el = frame("t-answer-draft", options.label);
  const box = make("div", "t-answer-paper");
  if (options.head) box.append(make("div", "t-answer-paper-head", options.head));
  const area = make("textarea", "t-answer-text-edit");
  area.value = options.text;
  area.rows = Math.min(10, Math.max(3, options.text.split("\n").length + 1));
  area.setAttribute("aria-label", options.label ?? options.send);
  box.append(area);
  const acts = make("div", "t-answer-acts");
  const send = button("t-btn primary small", options.send);
  acts.append(send);
  el.append(box, acts);
  const answered = (value: { text: string }) => {
    area.value = value.text;
    lock(el);
  };
  send.addEventListener("click", () => {
    const text = area.value.trim();
    if (text === "") return area.focus();
    answered({ text });
    options.onSend({ value: { text, edited: text !== options.text.trim() }, words: text });
  });
  return { el, answered };
}

// ---------- form: a few fields ----------

export type FormField = { label: string; type?: "text" | "date" | "time" | "number"; value?: string };

/** The line of words for a form's values: "Day: Friday; People: 4", leaving out the empty ones. */
export function formWords(fields: FormField[], values: string[]): string {
  return fields.flatMap((f, i) => ((values[i] ?? "").trim() === "" ? [] : [`${f.label}: ${values[i]!.trim()}`])).join("; ");
}

export type FormOptions = {
  fields: FormField[];
  send: string;
  label?: string;
  onSend: (sent: Sent<string[]>) => void;
};

/** A few labelled fields, filled in where the app knows the answer, sent with one button. */
export function form(options: FormOptions): AnswerPart<string[]> {
  const el = frame("t-answer-form", options.label);
  const inputs = options.fields.map((f) => {
    const field = make("label", "t-field");
    field.append(make("span", "t-label", f.label));
    const input = make("input", "t-input");
    input.type = f.type ?? "text";
    if (f.type === "number") input.inputMode = "decimal";
    input.value = f.value ?? "";
    field.append(input);
    el.append(field);
    return input;
  });
  const acts = make("div", "t-answer-acts");
  const send = button("t-btn primary small", options.send);
  acts.append(send);
  el.append(acts);
  const answered = (values: string[]) => {
    inputs.forEach((x, i) => (x.value = values[i] ?? ""));
    lock(el);
  };
  send.addEventListener("click", () => {
    const values = inputs.map((x) => x.value.trim());
    if (values.every((v) => v === "")) return inputs[0]?.focus();
    answered(values);
    options.onSend({ value: values, words: formWords(options.fields, values) });
  });
  return { el, answered };
}

// ---------- eachRow: one choice for each row ----------

/** The line of words for a choice on each row: "Ana: Reply; IT: Later", leaving out the rows not set. */
export function eachWords(rows: AnswerItem[], choices: string[], set: (number | null)[], none = "nothing"): string {
  const said = rows.flatMap((r, i) => {
    const c = set[i];
    return c === null || c === undefined || choices[c] === undefined ? [] : [`${r.words ?? r.text}: ${choices[c]}`];
  });
  return said.length === 0 ? none : said.join("; ");
}

export type EachRowOptions = {
  rows: AnswerItem[];
  /** The same two to four choices on every row. */
  choices: string[];
  /** Set at first, a place for each row (null: none). */
  set?: (number | null)[];
  send: (count: number) => string;
  label?: string;
  none?: string;
  onSend: (sent: Sent<(number | null)[]>) => void;
};

/** Rows, each with the same few choices as a segmented control; the ones set are sent with one button. */
export function eachRow(options: EachRowOptions): AnswerPart<(number | null)[]> {
  const el = frame("t-answer-each", options.label);
  const state: (number | null)[] = options.rows.map((_, i) => options.set?.[i] ?? null);
  const segs = options.rows.map((r, i) => {
    const row = make("div", "t-answer-each-row");
    const words = make("div", "t-answer-each-words");
    words.append(make("span", "t-answer-text", r.text));
    if (r.sub) words.append(make("span", "t-answer-sub", r.sub));
    const seg = make("div", "t-seg");
    seg.setAttribute("role", "group");
    seg.setAttribute("aria-label", r.text);
    const buttons = options.choices.map((c, n) => {
      const b = button("", c);
      b.addEventListener("click", () => {
        state[i] = state[i] === n ? null : n;
        show();
        update();
      });
      seg.append(b);
      return b;
    });
    row.append(words, seg);
    el.append(row);
    return buttons;
  });
  const acts = make("div", "t-answer-acts");
  const send = button("t-btn primary small", "");
  acts.append(send);
  el.append(acts);
  const show = () => segs.forEach((bs, i) => bs.forEach((b, n) => b.setAttribute("aria-pressed", String(state[i] === n))));
  const update = () => (send.textContent = options.send(state.filter((x) => x !== null).length));
  const answered = (value: (number | null)[]) => {
    value.forEach((v, i) => (state[i] = v));
    show();
    lock(el);
  };
  send.addEventListener("click", () => {
    const value = [...state];
    answered(value);
    options.onSend({ value, words: eachWords(options.rows, options.choices, value, options.none) });
  });
  show();
  update();
  return { el, answered };
}

// ---------- findPick: one of many, with a filter ----------

export type FindPickOptions = {
  items: AnswerItem[];
  /** The words in the filter box. */
  filter: string;
  /** What shows when nothing matches. */
  empty: string;
  label?: string;
  onSend: (sent: Sent<number>) => void;
};

/** Whether a row matches what is typed in the filter: every word of it, anywhere in its words, case ignored. */
export function matches(item: AnswerItem, typed: string): boolean {
  const hay = `${item.text} ${item.sub ?? ""}`.toLowerCase();
  return typed.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
}

/** One of many rows, with a filter box above them; a press on a row sends it. */
export function findPick(options: FindPickOptions): AnswerPart<number> {
  const el = frame("t-answer-find", options.label);
  const box = make("label", "t-find-box");
  box.append(icon("search", 16));
  const input = make("input");
  input.type = "search";
  input.placeholder = options.filter;
  input.setAttribute("aria-label", options.filter);
  box.append(input);
  const list = make("div", "t-answer-rows");
  const empty = make("div", "t-answer-empty", options.empty);
  const rows = options.items.map((item, i) => {
    const b = button("t-answer-row", "");
    const words = make("span", "t-answer-text");
    words.append(make("span", "", item.text));
    if (item.sub) words.append(make("span", "t-answer-sub block", item.sub));
    b.append(words);
    b.addEventListener("click", () => {
      answered(i);
      options.onSend({ value: i, words: item.words ?? item.text });
    });
    list.append(b);
    return b;
  });
  el.append(box, list, empty);
  const filter = () => {
    let shown = 0;
    rows.forEach((r, i) => {
      const on = matches(options.items[i]!, input.value);
      r.hidden = !on;
      if (on) shown++;
    });
    empty.hidden = shown > 0;
  };
  input.addEventListener("input", filter);
  const answered = (i: number) => {
    input.value = "";
    rows.forEach((r, n) => {
      r.hidden = n !== i;
      r.classList.toggle("on", n === i);
    });
    empty.hidden = true;
    box.remove();
    lock(el);
  };
  filter();
  return { el, answered };
}

// ---------- compare: options as columns ----------

export type CompareOptions = {
  /** The options, as the table's columns. */
  options: string[];
  /** The rows: a label, and a value for each option. */
  facts: { label: string; values: string[] }[];
  /** The words on the button under each column. */
  pick: string;
  label?: string;
  onSend: (sent: Sent<number>) => void;
};

/** Two to four options side by side in a small table, with a button under each that picks it. */
export function compare(options: CompareOptions): AnswerPart<number> {
  const el = frame("t-answer-compare", options.label);
  const wrap = make("div", "t-answer-table-wrap");
  const table = make("table", "t-answer-table");
  const head = make("tr");
  head.append(make("th"));
  for (const o of options.options) {
    const th = make("th", "", o);
    th.scope = "col";
    head.append(th);
  }
  const thead = make("thead");
  thead.append(head);
  const body = make("tbody");
  for (const f of options.facts) {
    const tr = make("tr");
    const th = make("th", "", f.label);
    th.scope = "row";
    tr.append(th);
    options.options.forEach((_, i) => tr.append(make("td", "", f.values[i] ?? "")));
    body.append(tr);
  }
  const picks = make("tr", "t-answer-picks");
  picks.append(make("td"));
  const buttons = options.options.map((o, i) => {
    const td = make("td");
    const b = button("t-btn small", options.pick);
    b.setAttribute("aria-label", `${options.pick}: ${o}`);
    b.addEventListener("click", () => {
      answered(i);
      options.onSend({ value: i, words: o });
    });
    td.append(b);
    picks.append(td);
    return b;
  });
  body.append(picks);
  table.append(thead, body);
  wrap.append(table);
  el.append(wrap);
  const answered = (i: number) => {
    buttons.forEach((b, n) => {
      b.classList.toggle("primary", n === i);
      if (n === i) b.setAttribute("aria-pressed", "true");
    });
    lock(el);
  };
  return { el, answered };
}

// ---------- order: rows put in order ----------

/** The line of words for an order: "a, then b, then c". */
export function orderWords(items: AnswerItem[], order: number[], then = "then"): string {
  return order.map((i) => items[i]!.words ?? items[i]!.text).join(`, ${then} `);
}

export type OrderOptions = {
  items: AnswerItem[];
  send: string;
  /** What the buttons that move a row are called, for a screen reader. */
  up?: string;
  down?: string;
  then?: string;
  label?: string;
  onSend: (sent: Sent<number[]>) => void;
};

/** Rows put in order: dragged with a mouse, or moved with the buttons on each row (on a touch screen, and with keys). */
export function order(options: OrderOptions): AnswerPart<number[]> {
  const el = frame("t-answer-order", options.label);
  const list = make("ol", "t-answer-rows");
  const rows = options.items.map((item, i) => {
    const row = make("li", "t-answer-row");
    row.dataset.place = String(i);
    row.draggable = true;
    const grip = make("span", "t-answer-grip");
    grip.append(icon("grip", 16));
    const num = make("span", "t-answer-num");
    const up = button("t-btn icon small quiet", "");
    up.append(icon("chevron-up", 16));
    up.setAttribute("aria-label", `${options.up ?? "Move up"}: ${item.text}`);
    const down = button("t-btn icon small quiet", "");
    down.append(icon("chevron-down", 16));
    down.setAttribute("aria-label", `${options.down ?? "Move down"}: ${item.text}`);
    up.addEventListener("click", () => move(row, -1));
    down.addEventListener("click", () => move(row, 1));
    row.append(grip, num, make("span", "t-answer-text", item.text), up, down);
    list.append(row);
    return row;
  });
  const now = () => [...list.children].map((r) => Number((r as HTMLElement).dataset.place));
  const number = () => [...list.children].forEach((r, n) => (r.querySelector(".t-answer-num")!.textContent = String(n + 1)));
  const move = (row: HTMLElement, by: number) => {
    const at = [...list.children].indexOf(row);
    const to = at + by;
    if (to < 0 || to >= rows.length) return;
    if (by < 0) list.insertBefore(row, list.children[to]!);
    else list.insertBefore(row, list.children[to]!.nextSibling);
    number();
    row.querySelector<HTMLButtonElement>(by < 0 ? "button" : "button:last-of-type")?.focus();
  };
  let dragged: HTMLElement | null = null;
  list.addEventListener("dragstart", (e) => {
    dragged = (e.target as HTMLElement).closest("li");
    dragged?.classList.add("dragging");
  });
  list.addEventListener("dragover", (e) => {
    if (!dragged) return;
    e.preventDefault();
    const over = (e.target as HTMLElement).closest("li");
    if (!over || over === dragged) return;
    const box = over.getBoundingClientRect();
    list.insertBefore(dragged, e.clientY > box.top + box.height / 2 ? over.nextSibling : over);
    number();
  });
  list.addEventListener("dragend", () => {
    dragged?.classList.remove("dragging");
    dragged = null;
  });
  const acts = make("div", "t-answer-acts");
  const send = button("t-btn primary small", options.send);
  acts.append(send);
  el.append(list, acts);
  const answered = (value: number[]) => {
    for (const i of value) if (rows[i]) list.append(rows[i]!);
    number();
    for (const r of rows) r.draggable = false;
    lock(el);
  };
  send.addEventListener("click", () => {
    const value = now();
    answered(value);
    options.onSend({ value, words: orderWords(options.items, value, options.then) });
  });
  number();
  return { el, answered };
}

// ---------- track: a checklist that keeps its ticks ----------

export type TrackOptions = {
  items: AnswerItem[];
  ticked?: number[];
  /** The words over the bar, for how many are ticked of how many ("3 of 5"). */
  of?: (done: number, total: number) => string;
  label?: string;
  /** Called on every tick and untick. Nothing is sent at once: the app keeps the ticks. */
  onTick: (place: number, done: boolean) => void;
};

export type Track = { el: HTMLElement; set(ticked: number[]): void; lock(): void };

/** A checklist whose ticks stay: each tick is kept as it is made, and a bar says how far along it is. */
export function track(options: TrackOptions): Track {
  const el = frame("t-answer-track", options.label);
  const meter = make("div", "t-meter");
  const said = make("div", "t-meter-label");
  const count = make("span");
  said.append(count);
  const bar = make("progress", "t-progress");
  bar.max = Math.max(1, options.items.length);
  meter.append(said, bar);
  const list = make("div", "t-answer-rows");
  const boxes = options.items.map((item, i) => {
    const row = make("label", "t-answer-row");
    const box = make("input");
    box.type = "checkbox";
    box.checked = options.ticked?.includes(i) ?? false;
    box.addEventListener("change", () => {
      show();
      options.onTick(i, box.checked);
    });
    row.append(box, make("span", "t-answer-text", item.text));
    if (item.sub) row.append(make("span", "t-answer-sub", item.sub));
    list.append(row);
    return box;
  });
  el.append(meter, list);
  const show = () => {
    const done = boxes.filter((b) => b.checked).length;
    bar.value = done;
    count.textContent = options.of ? options.of(done, boxes.length) : `${done} of ${boxes.length}`;
  };
  show();
  return {
    el,
    set(ticked) {
      boxes.forEach((b, i) => (b.checked = ticked.includes(i)));
      show();
    },
    lock() {
      lock(el);
    },
  };
}
