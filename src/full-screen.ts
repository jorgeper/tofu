/** One thing of a page alone on the screen (a document, a game or a video in a frame, say), with a way back
 *  that works on a phone and with a mouse.
 *
 *    const alone = fullScreen(frame);
 *    page.append(alone.stage);                      // the stage goes where the frame would have gone
 *    button.onclick = () => alone.enter(button);
 *
 *  The stage never moves in the page: a frame that moves loads again, and a game in it would start over. Where
 *  the browser gives the whole display, the stage gets it. Where it does not (an iPhone), the stage covers the
 *  window instead, as a popover, which nothing around it can cut off.
 *
 *  Escape, the browser's Back, and a button at the top edge leave. Drawing the page again without the stage
 *  leaves too. One gap: where the window is covered and the focus is in a frame, a page is told no keys, so
 *  Escape does nothing there and the other ways stand. */

import { icon } from "./icon.ts";

/** How long the way back is shown at first where there is a mouse, before it slides away, in milliseconds. */
const HINT = 2500;
const LEAVE = "Leave full screen";
/** Where a history entry says that it was made here. */
const MARK = "tofuFullScreen";

/** What is asked of each popstate before the app hears of it: true when it was only about full screen. */
const asked = new Set<() => boolean>();

/** Listens for the browser's Back. Called as tofu loads, since a window tells its listeners in the order they
 *  came: an app's router that heard of these steps would draw its page again, for no change of its own. */
export function watchBack() {
  window.addEventListener("popstate", (event) => {
    for (const mine of asked) if (mine()) return event.stopImmediatePropagation();
  });
}

export type FullScreen = {
  /** What belongs on the page, with the content in it. */
  stage: HTMLElement;
  /** Shows it alone, from a press: a browser gives the whole display to nothing else. `opener` gets the focus
   *  back at the end; without one, what has the focus now does. */
  enter(opener?: HTMLElement): Promise<void>;
  /** Puts it back in its place, if it is shown alone. */
  leave(): void;
};

/** Puts `content` on a stage that can be shown alone on the screen. */
export function fullScreen(content: HTMLElement): FullScreen {
  const stage = document.createElement("div");
  stage.className = "t-stage";
  // The strip along the top is this page's and not the content's: a page is told nothing of a press or a
  // pointer inside a frame.
  const edge = document.createElement("div");
  edge.className = "t-stage-edge";
  const back = document.createElement("button");
  back.type = "button";
  back.className = "t-btn t-stage-back";
  back.title = LEAVE;
  back.setAttribute("aria-label", LEAVE);
  const words = document.createElement("span");
  words.textContent = LEAVE;
  back.append(icon("chevron-down", 16), words);
  back.addEventListener("click", () => leave());
  edge.append(back);
  stage.append(content, edge);

  /** Set from the press that enters until it is left. */
  let on: AbortController | null = null;
  let opener: Element | null = null;
  let hint: ReturnType<typeof setTimeout> | undefined;
  /** The history entry that Back takes away: its mark, and how long the history was with it. */
  let entry: { mark: string; length: number } | null = null;

  const alone = () => stage.matches(":fullscreen, :popover-open");

  /** Gives the display back. Something in the stage may have taken it as well (a video's own button), and each
   *  call ends one of them. */
  async function giveBack() {
    try {
      while (!on && stage.matches(":fullscreen")) await document.exitFullscreen();
    } catch {
      // Given back already.
    }
  }

  function leave() {
    if (!on) return;
    on.abort();
    on = null;
    clearTimeout(hint);
    stage.classList.remove("full", "hint");
    const from = opener;
    opener = null;
    const refocus = () => from instanceof HTMLElement && from.isConnected && from.focus({ preventScroll: true });
    // A browser may refuse the focus to the page while the stage still has the display.
    void giveBack().then(() => {
      if (!on && (document.activeElement === document.body || stage.contains(document.activeElement))) refocus();
    });
    if (stage.popover) {
      if (stage.matches(":popover-open")) stage.hidePopover();
      stage.popover = null;
    }
    dropEntry();
    refocus();
  }

  /** Takes the history entry away, when it is still the one the page is on. */
  function dropEntry() {
    const mine = entry;
    entry = null;
    if (!mine || history.state?.[MARK] !== mine.mark) return;
    // A frame on the stage that went to another page made entries after this one. Going back would take the
    // frame back and not this page, so the entry stays, and one Back does nothing.
    if (history.length !== mine.length) return;
    const step = () => asked.delete(step);
    asked.add(step);
    history.back();
  }

  async function enter(from?: HTMLElement) {
    if (on) return;
    opener = from ?? document.activeElement;
    on = new AbortController();
    const { signal } = on;
    try {
      await stage.requestFullscreen({ navigationUI: "hide" });
    } catch {
      // Refused, or not there at all: the window is covered instead.
      if (signal.aborted) return;
      if (!stage.isConnected) return leave();
      stage.popover = "manual";
      stage.showPopover();
    }
    // Left while the browser was still making room.
    if (signal.aborted) return giveBack();
    stage.classList.add("full", "hint");
    hint = setTimeout(() => stage.classList.remove("hint"), HINT);

    // The browser's own Back leaves too: on a phone it is the way back that a hand knows.
    const state: unknown = history.state;
    const mark = `${Date.now()}`;
    history.pushState({ ...(typeof state === "object" ? state : null), [MARK]: mark }, "");
    entry = { mark, length: history.length };
    const address = location.href;
    const wentBack = () => {
      // Still here, or a link to a place inside what is shown.
      if (history.state?.[MARK] === mark || location.href !== address) return false;
      leave();
      return true;
    };
    asked.add(wentBack);
    signal.addEventListener("abort", () => asked.delete(wentBack));

    // Ended by the browser, or the page was drawn again and the stage is gone from it.
    const ended = () => {
      if (!alone()) leave();
    };
    document.addEventListener("fullscreenchange", ended, { signal });
    const gone = new MutationObserver(ended);
    gone.observe(document, { childList: true, subtree: true });
    signal.addEventListener("abort", () => gone.disconnect());

    // With the whole display Escape is the browser's; this is for the covered window. It is taken before what
    // the stage is in (a drawer would close on it), and left to what is open over the stage.
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || over()) return;
      event.preventDefault();
      event.stopPropagation();
      leave();
    }, { capture: true, signal });
    // Tab goes round in the stage, not to the page behind it.
    document.addEventListener("focusin", (event) => {
      if (!stage.contains(event.target as Node) && !over()) focusContent();
    }, { signal });
    focusContent();
  }

  /** Whether a dialog or a menu is open over the stage, and not around it. */
  const over = () => [...document.querySelectorAll("dialog:modal, .t-menu:popover-open")].some((node) => !node.contains(stage));

  /** Keys go to what is shown at once: a game's, or the arrows that scroll a document. */
  function focusContent() {
    content.focus({ preventScroll: true });
    if (content.contains(document.activeElement)) return;
    // Not something that takes the focus by itself.
    content.tabIndex = -1;
    content.focus({ preventScroll: true });
  }

  return { stage, enter, leave };
}
