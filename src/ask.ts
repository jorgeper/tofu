/** Asks the person to confirm something, in a tofu dialog (a sheet from the bottom on a phone). Resolves true
 *  for the OK button, false for Cancel, Escape or a press outside it.
 *
 *    if (await ask({ title: "Delete everything?", body: "This cannot be undone.", ok: "Delete", danger: true })) … */

export type AskOptions = {
  title: string;
  body?: string;
  ok?: string;
  cancel?: string;
  /** The OK button is red, and Cancel is the one that starts focused. */
  danger?: boolean;
};

export function ask(options: AskOptions): Promise<boolean> {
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
  const ok = button(options.ok ?? "OK", options.danger ? "t-btn danger" : "t-btn primary");
  acts.append(cancel, ok);
  dialog.append(acts);

  return new Promise((resolve) => {
    cancel.addEventListener("click", () => dialog.close("cancel"));
    ok.addEventListener("click", () => dialog.close("ok"));
    // A press on the dimmed page around it is a no.
    dialog.addEventListener("click", (event) => {
      const box = dialog.getBoundingClientRect();
      const inside =
        event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
      if (!inside) dialog.close("cancel");
    });
    dialog.addEventListener(
      "close",
      () => {
        resolve(dialog.returnValue === "ok");
        dialog.remove();
      },
      { once: true },
    );
    document.body.append(dialog);
    dialog.showModal();
    (options.danger ? cancel : ok).focus();
  });
}

function button(label: string, cls: string): HTMLButtonElement {
  const b = document.createElement("button");
  b.type = "button";
  b.className = cls;
  b.textContent = label;
  return b;
}
