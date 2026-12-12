/** A picture over the whole screen, with a toolbar on top: what it is called, Download, Share, Close.
 *
 *    viewImage({ src: "/files/42", name: "route.png", about: "84 KB", download: true });
 *
 *  A press anywhere on it, Escape and Close close it, and the focus goes back to what was pressed to open it.
 *  The app gives the address: tofu loads nothing but that picture. */

import { icon } from "./icon.ts";

export type ViewOptions = {
  src: string;
  /** What the picture is called: shown in the toolbar, and read out in place of the picture. */
  name?: string;
  /** A few words after the name: its size, when it was taken. */
  about?: string;
  /** Offers Download: true for the picture's own address, or another address to download from. */
  download?: boolean | string;
  /** Offers Share, after Download: called when it is pressed, and the picture stays open. The app passes it
   *  only where it can share (a phone's share sheet, mostly); tofu shares nothing itself. */
  share?: () => void;
  /** Told after it has closed. */
  onClose?: () => void;
};

type Parts = { dialog: HTMLDialogElement; img: HTMLImageElement; words: HTMLElement; get: HTMLAnchorElement; send: HTMLButtonElement; close: HTMLButtonElement };

let parts: Parts | null = null;
let opener: Element | null = null;
let closed: (() => void) | undefined;
let shared: (() => void) | undefined;

function make(): Parts {
  const dialog = document.createElement("dialog");
  dialog.className = "t-viewer";
  const bar = document.createElement("header");
  bar.className = "t-toolbar t-viewer-bar";
  const words = document.createElement("span");
  words.className = "t-toolbar-words";
  const get = document.createElement("a");
  get.className = "t-btn icon";
  get.setAttribute("aria-label", "Download");
  get.title = "Download";
  get.append(icon("download", 20));
  const send = document.createElement("button");
  send.type = "button";
  send.className = "t-btn icon";
  send.setAttribute("aria-label", "Share");
  send.title = "Share";
  send.append(icon("share", 20));
  send.addEventListener("click", () => shared?.());
  const close = document.createElement("button");
  close.type = "button";
  close.className = "t-btn icon";
  close.setAttribute("aria-label", "Close");
  close.title = "Close";
  close.append(icon("close", 20));
  bar.append(words, get, send, close);
  const img = document.createElement("img");
  img.className = "t-viewer-img";
  dialog.append(bar, img);
  // A press anywhere closes it, the picture included; not one on Download or Share, which only do that.
  dialog.addEventListener("click", (event) => {
    const on = event.target as Element | null;
    if (on?.closest?.("a") || send.contains(on)) return;
    closeViewer();
  });
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeViewer();
  });
  document.body.append(dialog);
  return { dialog, img, words, get, send, close };
}

/** Shows the picture at `src` over the whole screen. Already showing one, it shows this one instead. */
export function viewImage(options: ViewOptions) {
  const p = (parts ??= make());
  p.img.src = options.src;
  p.img.alt = options.name ?? "";
  const name = document.createElement("b");
  name.textContent = options.name ?? "";
  p.words.replaceChildren(...(options.name ? [name] : []), ...(options.about ? [document.createTextNode(`${options.name ? " · " : ""}${options.about}`)] : []));
  p.get.hidden = !options.download;
  if (options.download) {
    p.get.href = options.download === true ? options.src : options.download;
    p.get.download = options.name ?? "";
  } else {
    p.get.removeAttribute("href");
  }
  p.send.hidden = !options.share;
  shared = options.share;
  closed = options.onClose;
  if (!p.dialog.open) {
    opener = document.activeElement;
    p.dialog.showModal();
    p.close.focus({ preventScroll: true });
  }
}

/** Whether a picture is showing. */
export function viewerOpen(): boolean {
  return parts?.dialog.open === true;
}

/** Closes the picture, if one is showing. */
export function closeViewer() {
  if (!parts?.dialog.open) return;
  parts.dialog.close();
  parts.img.removeAttribute("src");
  if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
  opener = null;
  const told = closed;
  closed = undefined;
  shared = undefined;
  told?.();
}
