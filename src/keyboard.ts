/** Keeps --t-keyboard at the height of a phone's on-screen keyboard (0px when there is none), so that what
 *  is fixed to the bottom of the screen, such as a dialog that is a sheet, can stand on it instead of
 *  under it. Where the browser makes the page itself shorter for the keyboard, it stays 0px. */

export function watchKeyboard() {
  const view = window.visualViewport;
  if (!view) return;
  const root = document.documentElement;
  let last = "";
  const measure = () => {
    // What the keyboard covers is what is left of the page under the part that can be seen. A page zoomed
    // in with two fingers has less in view too, and no keyboard.
    const covered = Math.abs(view.scale - 1) < 0.01 ? Math.round(window.innerHeight - view.height - view.offsetTop) : 0;
    const height = `${Math.max(0, covered)}px`;
    if (height === last) return;
    last = height;
    root.style.setProperty("--t-keyboard", height);
  };
  view.addEventListener("resize", measure);
  view.addEventListener("scroll", measure);
  measure();
}
