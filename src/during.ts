/** Showing that something is going on, the same way everywhere. An app says what waits on what:
 *
 *      during(save(), { on: button });
 *      during(read(), { on: page, words: "Reading from the server…" }).settled.then(draw);
 *
 *  and never starts an indicator, stops one or keeps a timer itself. The thing is held at once, so it cannot
 *  be pressed twice; the indicator comes only when the wait is real (wait-clock.ts has the times), says after
 *  a while that it takes long, and at the end either ticks or says why it failed, with Try again. The reason
 *  stays beside the thing until the next wait there, or until the app takes it back with forget(). Which
 *  indicator it is follows from what `on` is, so every app's waits look the same:
 *
 *  - a button, a card or a tile: a light that runs round its edge;
 *  - a row, a switch, a select, a chip or a segmented control: a line under it, or under the row it is in;
 *  - anything else that is empty (a view not read yet): the words, and the shape of what comes;
 *  - anything else with something in it (a view read again): a line along its top, the content staying;
 *  - nothing: a hairline along the top of the window. */

import { toast } from "./toast.ts";
import { WAIT, waitClock, type WaitPhase } from "./wait-clock.ts";

export type WaitDrawing = "trace" | "line" | "shape" | "above" | "top";

export type DuringOptions = {
  /** What waits. Left out, the whole window does. */
  on?: HTMLElement | null;
  /** The indicator, when what `on` is does not say it. */
  as?: WaitDrawing;
  /** What is being done, for a view ("Reading the issue…"). A button keeps its own words. */
  words?: string;
  /** What to say when it takes long. A count of seconds follows it. */
  slow?: string;
  /** The steps of the work, by name, when one press does several things. step() ticks them. */
  steps?: string[];
  /** What Try again does after a failure. Without it there is no such button. */
  again?: () => void;
  /** The words for a failure. Left out, the error's own message. */
  why?: (error: unknown) => string;
};

export type Wait<T> = {
  /** How far along, from 0 to 1, when that is known. */
  to: (fraction: number) => void;
  /** How many of the steps are done. */
  step: (done: number) => void;
  /** Runs `draw` with what the work gave, once it ended well and an indicator that was shown has had its
   *  time. A failure is already said where it was asked, so there is nothing to catch. */
  done: (draw: (value: T) => void) => void;
  /** Ends as the work does, once an indicator that was shown has had its time: for an app that also wants
   *  the failure. One that only draws the result uses done(). */
  settled: Promise<T>;
  /** Takes back what the wait left beside its thing: the reason it failed, with Try again, or the toast that
   *  said it when the whole window waited. For a view that moved on (the person chose something else), so
   *  that it shows no failure that is not its own. Called while the work still goes on, the failure is not
   *  said when it comes. */
  forget: () => void;
};

/** What a wait left on its thing (a failure's note), taken away when the next one starts there, or by forget(). */
const left = new WeakMap<HTMLElement, () => void>();

/** The wait that began last on each thing. An earlier one that still goes on leaves the hold and the marks on
 *  the thing to it, and takes away only what it drew itself. */
const latest = new WeakMap<HTMLElement, object>();

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string) => {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

/** The mark that moves in place: a tile that inches round a square. `small` beside small words, `big` alone in an empty view. */
export function mark(size?: "small" | "big"): HTMLElement {
  const node = el("span", "t-spinner" + (size ? ` ${size}` : ""));
  node.setAttribute("aria-hidden", "true");
  return node;
}

/** The shape of a page that is still being read: grey lines of different lengths, and a block. */
export function shape(lines = 4): HTMLElement {
  const box = el("div", "t-shape");
  box.setAttribute("aria-hidden", "true");
  const widths = [88, 72, 80, 46, 84, 60];
  for (let i = 0; i < lines; i++) {
    const line = el("span", "t-skeleton line");
    line.style.width = `${widths[i % widths.length]}%`;
    box.append(line);
    if (i === 2) box.append(el("span", "t-skeleton block"));
  }
  return box;
}

function drawingFor(on: HTMLElement | null | undefined): WaitDrawing {
  if (!on) return "top";
  if (on.matches(".t-chip, input, select, label, li, .t-row, .t-item, .t-switch, .t-seg")) return "line";
  if (on.matches("button, .t-btn, .t-card, .t-ask, .t-attach")) return "trace";
  return on.childElementCount === 0 && (on.textContent ?? "").trim() === "" ? "shape" : "above";
}

/** A line is drawn on the row a control is in, since a control itself (an <input>, a <select>) can hold nothing. */
function rowOf(on: HTMLElement): HTMLElement {
  return on.closest<HTMLElement>(".t-row, .t-item, label, li") ?? (on.matches("input, select, .t-seg") && on.parentElement ? on.parentElement : on);
}

export function during<T>(work: Promise<T>, options: DuringOptions = {}): Wait<T> {
  const on = options.on ?? null;
  const drawing = options.as ?? drawingFor(on);
  const host = on && drawing === "line" ? rowOf(on) : on;
  const drawn: HTMLElement[] = [];
  let bar: HTMLProgressElement | undefined;
  let note: HTMLElement | undefined;
  let noteWords: HTMLElement | undefined;
  let list: HTMLOListElement | undefined;
  let fraction: number | undefined;
  let stepsDone = 0;
  let shown = false;
  let forgotten = false;
  /** Takes this wait's failure away again, once it has left one. */
  let takeBack: (() => void) | undefined;
  let counting: ReturnType<typeof setInterval> | undefined;
  const started = Date.now();

  const me = {};
  if (host) {
    left.get(host)?.();
    left.delete(host);
    latest.set(host, me);
  }
  /** Whether the thing is still this wait's to hold and to mark: no later wait began on it. */
  const mine = () => !!host && latest.get(host) === me;
  /** Says on the thing where its wait is, for the stylesheet, or with no phase that there is none. */
  const setPhase = (phase?: WaitPhase) => {
    if (!host || !mine()) return;
    if (phase) host.dataset.wait = phase;
    else delete host.dataset.wait;
  };

  /** A line of words that belongs to the wait: in a card or a view it goes inside, otherwise after the thing. */
  const say = (words: string, bad = false) => {
    if (!note) {
      note = el("p", "t-wait-note");
      noteWords = el("span", "");
      note.append(noteWords);
      if (!host) return toastLater(words, bad);
      if (drawing === "trace" && !host.matches(".t-card, .t-ask")) host.after(note);
      else if (drawing === "line") host.after(note);
      else host.append(note);
    }
    note.classList.toggle("bad", bad);
    note.setAttribute("role", bad ? "alert" : "status");
    noteWords!.textContent = words;
  };
  /** The window itself has nowhere for a line of words: a failure there is a toast. */
  const toastLater = (words: string, bad: boolean) => {
    note = undefined;
    if (bad) takeBack = toast(words, { tone: "bad", action: options.again ? { label: "Try again", run: options.again } : undefined });
  };

  const drawFraction = () => {
    if (fraction === undefined || !shown) return;
    const value = Math.round(fraction * 100);
    if (bar) bar.value = value;
    if (host && drawing === "trace") {
      host.dataset.known = "";
      host.style.setProperty("--value", String(value));
    }
  };

  const drawSteps = () => {
    if (!list) return;
    [...list.children].forEach((item, i) => {
      item.classList.toggle("done", i < stepsDone);
      if (i === stepsDone) item.setAttribute("aria-current", "step");
      else item.removeAttribute("aria-current");
    });
  };

  const show = () => {
    shown = true;
    host?.setAttribute("aria-busy", "true");
    if (drawing === "trace" && host) {
      if (!host.matches("button, .t-btn")) host.classList.add("t-trace");
      if (options.steps && host.matches(".t-card, .t-ask")) {
        list = el("ol", "t-step-list");
        for (const name of options.steps) list.append(el("li", "", name));
        host.append(list);
        drawn.push(list);
        drawSteps();
      }
    } else if (drawing === "shape" && host) {
      const box = el("div", "t-shape-wait");
      if (options.words) {
        note = el("p", "t-wait-note");
        note.setAttribute("role", "status");
        noteWords = el("span", "", options.words);
        note.append(mark("small"), noteWords);
        box.append(note);
      }
      box.append(shape());
      host.append(box);
      drawn.push(box);
    } else {
      bar = el("progress", "t-progress " + (drawing === "top" ? "top" : drawing === "above" ? "edge above" : "edge"));
      bar.max = 100;
      bar.setAttribute("aria-label", options.words ?? "Working");
      if (host) {
        host.classList.add("t-waits");
        host.append(bar);
      } else document.body.append(bar);
      drawn.push(bar);
    }
    drawFraction();
  };

  const slow = () => {
    const words = options.slow ?? "This is taking longer than usual";
    const tell = () => say(`${words} · ${Math.round((Date.now() - started) / 1000)} s`);
    tell();
    counting = setInterval(tell, 1000);
  };

  /** Takes away everything the wait drew, and the hold on the thing unless a later wait has it. */
  const clear = () => {
    if (counting) clearInterval(counting);
    for (const node of drawn) node.remove();
    drawn.length = 0;
    note?.remove();
    note = undefined;
    if (!host || !mine()) return;
    host.removeAttribute("aria-busy");
    host.classList.remove("t-trace", "t-waits");
    delete host.dataset.known;
    host.style.removeProperty("--value");
  };

  const fail = (error: unknown) => {
    clear();
    if (forgotten) return setPhase();
    const words = options.why ? options.why(error) : error instanceof Error && error.message ? error.message : "That did not work";
    say(words, true);
    const failure = note as HTMLElement | undefined;
    if (!failure || !host) return;
    const away = () => failure.remove();
    if (options.again) {
      const again = el("button", "t-btn small quiet", "Try again");
      again.type = "button";
      again.addEventListener("click", () => {
        away();
        options.again!();
      });
      failure.append(again);
    }
    takeBack = away;
    left.set(host, away);
  };

  const forget = () => {
    forgotten = true;
    if (!takeBack) return;
    takeBack();
    // Only when nothing started there since: what a later wait left is not this one's to take.
    if (host && left.get(host) === takeBack) {
      left.delete(host);
      setPhase();
    }
    takeBack = undefined;
  };

  const settled = waitClock(work, (phase, error) => {
    setPhase(phase);
    if (phase === "shown") show();
    else if (phase === "slow") slow();
    else if (phase === "done") {
      // The edge stays one moment more, as the tick: the stylesheet draws it from data-wait="done".
      const tick = drawing === "trace" && host && !host.matches("button, .t-btn") && mine();
      clear();
      if (tick) host.classList.add("t-trace");
    } else if (phase === "failed") fail(error);
    else if (phase === "over") {
      clear();
      setPhase();
    }
  });
  // A failure is shown where it was asked, so an app that does not look at `settled` is not told twice.
  settled.catch(() => {});

  return {
    to: (value) => {
      fraction = Math.max(0, Math.min(1, value));
      drawFraction();
    },
    step: (done) => {
      stepsDone = done;
      drawSteps();
    },
    done: (draw) => {
      settled.then(draw, () => {});
    },
    settled,
    forget,
  };
}

/** For an app that draws its page again and again from what it knows, and its indicators with it: holds
 *  `node` (a mark, a line of words, a busy button, a line) back until the wait that began at `since`
 *  (Date.now() then) has lasted long enough to be shown, as during() does for its own. Drawn again later in
 *  the same wait, it is there at once. */
export function late<T extends HTMLElement>(node: T, since: number): T {
  node.classList.add("t-late");
  node.style.setProperty("--held", `${Math.max(0, WAIT.show - (Date.now() - since))}ms`);
  return node;
}

/** The same work, ending no sooner than an indicator held back with late() has had its time: at once when
 *  none was shown yet, and otherwise once it was seen for long enough. */
export function held<T>(work: Promise<T>): Promise<T> {
  return waitClock(work, () => {});
}

/** The connection to the server, said only when it matters: a pill at the top after two seconds without one,
 *  and a word when it is back. Call the function it returns with true or false as the connection comes and
 *  goes; a blip shorter than that says nothing. */
export function connection(words: { lost?: string; back?: string } = {}): (online: boolean) => void {
  let pill: HTMLElement | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const drop = () => {
    const gone = pill;
    pill = undefined;
    if (!gone) return;
    gone.classList.add("out");
    setTimeout(() => gone.remove(), 200);
  };
  return (online) => {
    clearTimeout(timer);
    if (!online) {
      if (pill) return;
      timer = setTimeout(() => {
        pill = el("div", "t-wait-pill");
        pill.setAttribute("role", "status");
        pill.append(mark("small"), el("span", "", words.lost ?? "Reconnecting…"));
        document.body.append(pill);
      }, WAIT.offline);
      return;
    }
    if (!pill) return;
    pill.classList.add("ok");
    pill.replaceChildren(el("span", "", words.back ?? "Back"));
    timer = setTimeout(drop, 1500);
  };
}
