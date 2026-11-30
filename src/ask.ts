/** Asks the person something in a tofu dialog (a sheet from the bottom on a phone).
 *
 *  ask() is a yes or a no: true for the OK button, false for Cancel, Escape or a press outside it.
 *
 *    if (await ask({ title: "Delete everything?", body: "This cannot be undone.", ok: "Delete", danger: true })) …
 *
 *  askText() asks for a line of words: what was typed for the OK button or Return, null for the rest.
 *
 *    const name = await askText({ title: "Name this album", value: "Summer", ok: "Save" });
 *    if (name !== null) … */

export type AskOptions = {
  title: string;
  body?: string;
  ok?: string;
  cancel?: string;
  /** The OK button is red, and Cancel is the one that starts focused. */
  danger?: boolean;
};

export type AskTextOptions = Omit<AskOptions, "danger"> & {
  /** What the field starts with; it starts chosen, so typing replaces it. */
  value?: string;
  placeholder?: string;
  /** The kind of field: "text" unless said otherwise. */
  type?: "text" | "url" | "email" | "number" | "password" | "search";
  /** The field's name for a screen reader, when the title does not say it. */
  label?: string;
  /** When true, OK does nothing while the field is empty. */
  required?: boolean;
};

export function ask(options: AskOptions): Promise<boolean> {
  const { dialog, cancel, ok } = frame(options, options.danger ? "t-btn danger" : "t-btn primary");
  ok.addEventListener("click", () => dialog.close("ok"));
  return show(dialog, options.danger ? cancel : ok).then((value) => value === "ok");
}

export function askText(options: AskTextOptions): Promise<string | null> {
  const { dialog, acts, ok } = frame(options, "t-btn primary");
  const form = document.createElement("form");
  form.method = "dialog";
  const field = document.createElement("label");
  field.className = "t-field";
  const input = document.createElement("input");
  input.className = "t-input";
  input.type = options.type ?? "text";
  input.value = options.value ?? "";
  input.placeholder = options.placeholder ?? "";
  input.required = options.required ?? false;
  input.autocomplete = "off";
  input.autocapitalize = "off";
  input.spellcheck = false;
  input.enterKeyHint = "done";
  input.setAttribute("aria-label", options.label ?? options.title);
  field.append(input);
  ok.type = "submit";
  // The dialog's own parts go in the form, so that Return in the field is the OK button.
  form.append(...dialog.childNodes);
  acts.before(field);
  dialog.append(form);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    dialog.close("ok");
  });
  return show(dialog, input).then((value) => (value === "ok" ? input.value : null));
}

/** The dialog every question shares: its title, its words, and Cancel and OK. */
function frame(options: AskOptions, okClass: string) {
  const dialog = document.createElement("dialog");
  dialog.className = "t-dialog";
  const title = document.createElement("h2");
  title.className = "t-dialog-title";
  title.textContent = options.title;
  dialog.append(title);
  if (options.body) {
    const body = document.createElement("p");
    body.className = "t-dialog-body";
    body.textContent = options.body;
    dialog.append(body);
  }
  const acts = document.createElement("div");
  acts.className = "t-dialog-acts";
  const cancel = button(options.cancel ?? "Cancel", "t-btn");
  const ok = button(options.ok ?? "OK", okClass);
  acts.append(cancel, ok);
  dialog.append(acts);
  cancel.addEventListener("click", () => dialog.close("cancel"));
  return { dialog, acts, cancel, ok };
}

/** Opens the dialog and resolves with how it was closed: "ok", or anything else for a no. */
function show(dialog: HTMLDialogElement, focus: HTMLElement): Promise<string> {
  return new Promise((resolve) => {
    // A press on the dimmed page around it is a no. (A press that began inside, such as choosing words in the
    // field and letting go outside, is not.)
    let began: EventTarget | null = null;
    dialog.addEventListener("pointerdown", (event) => (began = event.target));
    dialog.addEventListener("click", (event) => {
      if (event.target !== dialog || began !== dialog) return;
      const box = dialog.getBoundingClientRect();
      const inside =
        event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
      if (!inside) dialog.close("cancel");
    });
    dialog.addEventListener(
      "close",
      () => {
        resolve(dialog.returnValue);
        dialog.remove();
      },
      { once: true },
    );
    document.body.append(dialog);
    dialog.showModal();
    focus.focus();
    if (focus instanceof HTMLInputElement) focus.select();
  });
}

function button(label: string, cls: string): HTMLButtonElement {
  const b = document.createElement("button");
  b.type = "button";
  b.className = cls;
  b.textContent = label;
  return b;
}
