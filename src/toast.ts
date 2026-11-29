/** A short message at the bottom of the screen that goes away by itself. One at a time: a new one replaces the
 *  last. It can carry one action, such as Undo. Returns a function that takes it away early. */

export type ToastOptions = {
  tone?: "ok" | "bad";
  action?: { label: string; run: () => void };
  /** How long it stays, in milliseconds. 3 seconds, or 6 with an action to give time to reach it. */
  ms?: number;
};

let current: { el: HTMLElement; timer: ReturnType<typeof setTimeout> } | undefined;

export function toast(message: string, options: ToastOptions = {}): () => void {
  dismiss();
  const box = document.createElement("div");
  box.className = "t-toast" + (options.tone ? ` ${options.tone}` : "");
  box.setAttribute("role", options.tone === "bad" ? "alert" : "status");
  const words = document.createElement("span");
  words.textContent = message;
  box.append(words);
  if (options.action) {
    const { label, run } = options.action;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "t-btn small quiet";
    button.textContent = label;
    button.addEventListener("click", () => {
      dismiss();
      run();
    });
    box.append(button);
  }
  document.body.append(box);
  const timer = setTimeout(dismiss, options.ms ?? (options.action ? 6000 : 3000));
  current = { el: box, timer };
  return () => {
    if (current?.el === box) dismiss();
  };
}

function dismiss() {
  if (!current) return;
  const { el, timer } = current;
  current = undefined;
  clearTimeout(timer);
  el.classList.add("out");
  setTimeout(() => el.remove(), 160);
}
