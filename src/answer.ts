/** Answer parts: a question's answer as a small control, small enough for a message in a conversation. Each is a
 *  convenience over typing the answer, so each gives back what was picked twice: as data, and as one line of
 *  words a person could have typed. The app sends those words as an ordinary message if it likes.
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
