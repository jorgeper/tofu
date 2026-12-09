/** Editing a list: one edit button turns on choosing rows, and a selection bar acts on what is chosen.
 *
 *  The list's rows each hold a round choose circle, shown only while the list is editing:
 *
 *    <ul class="t-list" id="list">
 *      <li><a class="t-item" href="/notes/1">
 *        <span class="t-item-pick"><input type="checkbox" aria-label="Choose"></span>
 *        <span class="t-item-main"><span class="t-item-title">Shopping</span></span>
 *      </a></li>
 *    </ul>
 *    <button class="t-btn icon quiet" id="edit" aria-label="Edit"><tofu-icon name="edit"></tofu-icon></button>
 *    <div class="t-selbar" hidden>
 *      <span data-count></span><span class="t-spacer"></span>
 *      <button class="t-btn small" data-one>Rename</button>
 *      <button class="t-btn small danger" data-some>Delete</button>
 *    </div>
 *
 *    const editing = editList({ list, button: edit, bar, onChange: (rows) => … });
 *
 *  While editing, a tap on a row chooses it instead of opening it, the bar shows with how many are chosen, a
 *  button marked data-one shows only when exactly one is, and one marked data-some is disabled while none is.
 *  Pressing the button again, or Escape, stops editing and clears what was chosen. A row whose circle is
 *  disabled cannot be chosen. Each change also fires `change` on the row's checkbox, as a tick would.
 *
 *  An item's own page uses the same edit button for what can be done to it alone: give the button a
 *  popovertarget and put the actions in a .t-menu, the dangerous ones last. */

export type EditListOptions = {
  /** The list whose rows hold .t-item-pick checkboxes. */
  list: HTMLElement;
  /** The edit button: pressed while editing. */
  button: HTMLElement;
  /** The selection bar (.t-selbar), shown while editing. */
  bar?: HTMLElement;
  /** What the bar's [data-count] says for n chosen. */
  words?: (n: number) => string;
  /** How many are chosen, when the app keeps choices the page does not show (rows on other pages). */
  count?: () => number;
  /** Called with the chosen rows each time the choice changes, and when editing starts or stops. */
  onChange?: (rows: HTMLElement[]) => void;
  /** Called when editing starts or stops. */
  onToggle?: (editing: boolean) => void;
};

export type EditList = {
  readonly editing: boolean;
  /** The rows chosen now: each the list's child (an <li>) that holds a ticked circle. */
  chosen(): HTMLElement[];
  start(): void;
  stop(): void;
  /** Draws the bar again, after the app redrew the rows or changed what is chosen itself. */
  refresh(): void;
};

/** What the bar says by default. */
export function chosenWords(n: number): string {
  return n === 0 ? "Choose some" : `${n} chosen`;
}

/** Which of the bar's buttons show and work for n chosen. */
export function barFor(n: number): { one: boolean; some: boolean } {
  return { one: n === 1, some: n > 0 };
}

export function editList(options: EditListOptions): EditList {
  const { list, button, bar } = options;
  let on = false;
  const boxes = () => [...list.querySelectorAll<HTMLInputElement>(".t-item-pick input[type=checkbox]")];
  const rowOf = (el: Element) => ([...list.children].find((child) => child.contains(el)) ?? el) as HTMLElement;
  const chosen = () => boxes().filter((box) => box.checked && !box.disabled).map(rowOf);

  function draw() {
    button.setAttribute("aria-pressed", String(on));
    list.classList.toggle("editing", on);
    for (const box of boxes()) box.tabIndex = -1;
    if (!bar) return;
    bar.hidden = !on;
    const n = options.count ? options.count() : chosen().length;
    const count = bar.querySelector("[data-count]");
    if (count) count.textContent = (options.words ?? chosenWords)(n);
    const { one, some } = barFor(n);
    for (const el of bar.querySelectorAll<HTMLElement>("[data-one]")) el.hidden = !one;
    for (const el of bar.querySelectorAll<HTMLButtonElement>("[data-some]")) el.disabled = !some;
  }

  function changed() {
    draw();
    options.onChange?.(chosen());
  }

  function set(value: boolean) {
    if (value === on) return;
    on = value;
    if (!on) {
      for (const box of boxes()) {
        if (!box.checked) continue;
        box.checked = false;
        box.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }
    options.onToggle?.(on);
    changed();
  }

  button.addEventListener("click", () => set(!on));

  // While editing, a tap anywhere on a row chooses it: its link or button is not followed.
  list.addEventListener(
    "click",
    (event) => {
      if (!on) return;
      const target = event.target as Element;
      const row = target.closest?.(".t-item");
      if (!row || !list.contains(row)) return;
      event.preventDefault();
      event.stopPropagation();
      const box = rowOf(row).querySelector<HTMLInputElement>(".t-item-pick input[type=checkbox]");
      if (!box || box.disabled) return;
      box.checked = !box.checked;
      box.dispatchEvent(new Event("change", { bubbles: true }));
      changed();
    },
    true,
  );

  // Escape stops editing. An app that draws its list again calls editList again: the old list's listener goes.
  const onKey = (event: KeyboardEvent) => {
    if (!list.isConnected) {
      document.removeEventListener("keydown", onKey);
      return;
    }
    if (on && event.key === "Escape" && !event.defaultPrevented && !document.querySelector("dialog[open]")) set(false);
  };
  document.addEventListener("keydown", onKey);

  draw();
  return {
    get editing() {
      return on;
    },
    chosen,
    start: () => set(true),
    stop: () => set(false),
    refresh: draw,
  };
}
