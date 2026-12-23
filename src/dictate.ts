/** <tofu-dictate for="box">: a mic button beside a text box. What you say is typed into the box at its cursor.
 *
 *  <textarea class="t-textarea" id="box"></textarea>
 *  <tofu-dictate for="box" language="auto" mode="toggle"></tofu-dictate>
 *
 *  Tofu does not turn speech into words itself: the app hands the control a `source` that does (see
 *  DictationSource). With no source, or on a page that is not https (where browsers give no mic), the button is
 *  hidden.
 *
 *  - `mode="toggle"` (the default) records from one press to the next; `mode="hold"` records while it is held.
 *  - `language` is passed to the source as it is (`auto`, `en`, `es`, …).
 *  - `size="small"` makes it a small button; `disabled` makes it unpressable, and stops a recording.
 *  - `effect` is how it shows you are speaking while it records: `dot` (the default) a live dot on its shoulder;
 *    `halo` a red halo that swells; `blob` a soft shape behind it that wobbles; `liquid` the button filling up;
 *    `ring` a many-coloured ring spinning around it. All but the dot follow how loud you are, when the source
 *    says (`level()`); a source that does not makes them pulse gently while speech is heard.
 *  - `start()` and `stop()` do what the button does. Stopping lets the source give its last words first.
 *  - It fires `partial` and `final` (`detail.text`), `statechange` (`detail.state`: idle, starting, recording,
 *    stopping) and `error` (`detail: { code, message }`), all bubbling.
 *
 *  While it records, the box is read-only, so typing and speaking do not fight over the cursor. Words already in
 *  the box stay, the box fires `input` as words arrive, and nothing is ever submitted. If something goes wrong,
 *  a toast says what, and the control goes back to idle with what was said so far kept.
 *
 *  From the press until it is idle again, it keeps the screen on, where the browser can: a phone would otherwise
 *  lock while you speak, and cut the dictation off. */

import { awake } from "./awake.ts";
import { placeWords } from "./dictate-words.ts";
import { icon } from "./icon.ts";
import { toast } from "./toast.ts";

/** Something that turns the microphone into words: a speech service's own client, say. `start()` resolves once
 *  the mic is on, and rejects (with `{ code, message }` or an Error) if it cannot be had. */
export type DictationSource = {
  start(
    options: { language?: string },
    on: {
      /** The words of the utterance so far; each replaces the one before. */
      partial(text: string): void;
      /** The whole utterance, done. */
      final(text: string, info?: unknown): void;
      /** Speech is heard, or has stopped. */
      speech(speaking: boolean): void;
      /** How loud it is, from 0 (silence) to 1, as often as the source likes (ten to thirty times a second is
       *  plenty). Optional: without it, the effects that follow loudness pulse while speech is heard. */
      level(loudness: number): void;
      error(e: { code: string; message: string }): void;
      /** The stream is over, whoever ended it. */
      end(): void;
    },
  ): Promise<{ stop(): void }>;
};

export type DictationState = "idle" | "starting" | "recording" | "stopping";

type Field = HTMLInputElement | HTMLTextAreaElement;

const labels: Record<DictationState, string> = {
  idle: "Dictate",
  starting: "Starting the microphone",
  recording: "Stop dictating",
  stopping: "Finishing dictation",
};

/** How long to wait, after Stop, for the source to give its last words and end, before ending without them. */
const GIVE_UP_MS = 5000;

export class TofuDictate extends HTMLElement {
  static observedAttributes = ["size", "disabled", "mode", "effect"];

  #source: DictationSource | undefined;
  #state: DictationState = "idle";
  #button?: HTMLButtonElement;
  #dot?: HTMLElement;
  #fill?: HTMLElement;
  // Whether this recording's source says how loud it is.
  #heardLevel = false;
  #drawn = "";
  // Each recording has a number. A word from a source after its recording is over is dropped.
  #run = 0;
  #stream: { stop(): void } | undefined;
  #giveUp: ReturnType<typeof setTimeout> | undefined;
  #field: Field | undefined;
  #wasReadOnly = false;
  #before = "";
  #after = "";
  // Keeps the screen on while it is not idle.
  #screen = awake();

  get source(): DictationSource | undefined {
    return this.#source;
  }

  set source(source: DictationSource | undefined) {
    if (source === this.#source) return;
    if (this.#state !== "idle") this.#finish(true);
    this.#source = source;
    this.#draw();
  }

  get state(): DictationState {
    return this.#state;
  }

  connectedCallback() {
    if (!this.#button) this.#build();
    this.#draw();
  }

  disconnectedCallback() {
    if (this.#state !== "idle") this.#finish(true);
  }

  attributeChangedCallback(name: string) {
    if (name === "disabled" && this.hasAttribute("disabled")) this.stop();
    this.#draw();
  }

  /** Turns the mic on and starts typing what is said into the box. */
  async start(): Promise<void> {
    if (this.#state !== "idle" || this.hidden || this.hasAttribute("disabled") || !this.#source) return;
    const field = this.#target();
    if (!field) return;
    const run = ++this.#run;
    // The words go in at the cursor; anything chosen stays and the words go after it.
    const at = field.selectionEnd ?? field.value.length;
    this.#before = field.value.slice(0, at);
    this.#after = field.value.slice(at);
    this.#field = field;
    this.#wasReadOnly = field.readOnly;
    field.readOnly = true;
    this.#set("starting");

    // Words from this recording, and not from one that is already over.
    const live = () => run === this.#run;
    const on = {
      partial: (text: string) => live() && this.#write(text, false),
      final: (text: string) => live() && this.#write(text, true),
      speech: (speaking: boolean) => live() && this.#speaking(speaking),
      level: (loudness: number) => live() && this.#loudness(loudness),
      error: (e: { code: string; message: string }) => live() && this.#fail(e),
      end: () => live() && this.#finish(false),
    };
    const language = this.getAttribute("language");
    try {
      const stream = await this.#source.start(language ? { language } : {}, on);
      if (run !== this.#run) {
        // Stopped, or over, before the mic came on.
        stopQuietly(stream);
        return;
      }
      this.#stream = stream;
      this.#set("recording");
    } catch (e) {
      if (run === this.#run) this.#fail(asProblem(e));
    }
  }

  /** Stops listening. The source gives its last words, then the control is idle. Before the mic is on, it is
   *  simply called off. */
  stop() {
    if (this.#state === "starting") this.#finish(false);
    if (this.#state !== "recording") return;
    this.#set("stopping");
    this.#giveUp = setTimeout(() => this.#finish(true), GIVE_UP_MS);
    try {
      this.#stream?.stop();
    } catch (e) {
      this.#fail(asProblem(e));
    }
  }

  #build() {
    this.classList.add("t-dictate");
    const button = document.createElement("button");
    button.type = "button";
    const dot = document.createElement("span");
    dot.className = "t-dot ok live";
    dot.hidden = true;
    dot.setAttribute("aria-hidden", "true");
    // Drawn behind the button (blob, ring) and inside it (liquid); the CSS shows the one the effect needs.
    const behind = document.createElement("span");
    behind.className = "t-dictate-fx";
    behind.setAttribute("aria-hidden", "true");
    const fill = document.createElement("span");
    fill.className = "t-dictate-fill";
    fill.setAttribute("aria-hidden", "true");
    this.#button = button;
    this.#dot = dot;
    this.#fill = fill;
    this.replaceChildren(behind, button, dot);

    button.addEventListener("click", () => {
      if (this.#hold()) return;
      if (this.#state === "idle") void this.start();
      else this.stop();
    });
    // Held: it records from the press to the letting go, wherever the finger or pointer is by then.
    button.addEventListener("pointerdown", (event) => {
      if (!this.#hold() || event.button !== 0) return;
      event.preventDefault();
      const release = () => {
        removeEventListener("pointerup", release);
        removeEventListener("pointercancel", release);
        this.stop();
      };
      addEventListener("pointerup", release);
      addEventListener("pointercancel", release);
      void this.start();
    });
    button.addEventListener("keydown", (event) => {
      if (!this.#hold() || (event.key !== " " && event.key !== "Enter")) return;
      event.preventDefault();
      if (!event.repeat) void this.start();
    });
    button.addEventListener("keyup", (event) => {
      if (this.#hold() && (event.key === " " || event.key === "Enter")) this.stop();
    });
    button.addEventListener("contextmenu", (event) => {
      if (this.#hold()) event.preventDefault();
    });
  }

  #hold(): boolean {
    return this.getAttribute("mode") === "hold";
  }

  #target(): Field | undefined {
    const id = this.getAttribute("for");
    const field = id ? this.ownerDocument.getElementById(id) : null;
    if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) return field;
    console.warn(`tofu-dictate: for="${id ?? ""}" names no <input> or <textarea>`);
    return undefined;
  }

  #write(text: string, final: boolean) {
    const field = this.#field;
    if (!field) return;
    const { value, caret } = placeWords(this.#before, text, this.#after);
    field.value = value;
    try {
      field.setSelectionRange(caret, caret);
    } catch {
      // Some inputs (email, number) have no cursor to place.
    }
    if (field instanceof HTMLTextAreaElement && field.scrollHeight > field.clientHeight) {
      // Keep the newest words in view.
      if (!this.#after) field.scrollTop = field.scrollHeight;
    }
    field.dispatchEvent(new Event("input", { bubbles: true }));
    if (final) this.#before = value.slice(0, caret);
    this.#emit(final ? "final" : "partial", { text });
  }

  #speaking(speaking: boolean) {
    if (this.#dot) this.#dot.hidden = !speaking;
    this.toggleAttribute("data-speaking", speaking);
    if (!speaking && !this.#heardLevel) this.#setLevel(0);
  }

  #loudness(loudness: number) {
    if (!this.#heardLevel) {
      this.#heardLevel = true;
      this.setAttribute("data-level", "");
    }
    this.#setLevel(loudness);
  }

  #setLevel(loudness: number) {
    const level = Number.isFinite(loudness) ? Math.min(1, Math.max(0, loudness)) : 0;
    this.style.setProperty("--dictate-level", level.toFixed(3));
  }

  #fail(problem: { code: string; message: string }) {
    toast(problem.message, { tone: "bad" });
    this.#emit("error", problem);
    this.#finish(true);
  }

  /** Back to idle, whatever happened. `stopStream` makes sure the source lets go of the mic. */
  #finish(stopStream: boolean) {
    this.#run++;
    clearTimeout(this.#giveUp);
    this.#giveUp = undefined;
    const stream = this.#stream;
    this.#stream = undefined;
    if (stream && stopStream) stopQuietly(stream);
    if (this.#field) this.#field.readOnly = this.#wasReadOnly;
    this.#field = undefined;
    this.#speaking(false);
    this.#heardLevel = false;
    this.removeAttribute("data-level");
    this.#setLevel(0);
    if (this.#state !== "idle") this.#set("idle");
  }

  #set(state: DictationState) {
    this.#state = state;
    if (state === "idle") this.#screen.release();
    else this.#screen.hold();
    this.#draw();
    this.#emit("statechange", { state });
  }

  #emit(type: string, detail: unknown) {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true }));
  }

  #draw() {
    const button = this.#button;
    if (!button) return;
    this.hidden = !this.#source || !window.isSecureContext;
    const small = this.getAttribute("size") === "small";
    const on = this.#state !== "idle";
    const disabled = this.hasAttribute("disabled");
    button.className = `t-btn icon${small ? " small" : ""}${on ? " danger" : ""}`;
    this.toggleAttribute("data-on", on);
    button.disabled = disabled;
    button.setAttribute("aria-pressed", String(on));
    button.setAttribute("aria-label", labels[this.#state]);
    button.title = this.#hold() && !on ? "Hold to dictate" : labels[this.#state];
    const name = on ? "stop" : disabled ? "mic-off" : "mic";
    if (this.#drawn !== `${name} ${small}`) {
      this.#drawn = `${name} ${small}`;
      button.replaceChildren(this.#fill!, icon(name, small ? 16 : 18));
    }
  }
}

function stopQuietly(stream: { stop(): void }) {
  try {
    stream.stop();
  } catch {
    // It is over either way.
  }
}

function asProblem(e: unknown): { code: string; message: string } {
  const thing = (e ?? {}) as { code?: unknown; message?: unknown; name?: unknown };
  const message = typeof thing.message === "string" && thing.message ? thing.message : "Could not start the microphone";
  const code = typeof thing.code === "string" ? thing.code : typeof thing.name === "string" ? thing.name : "start";
  return { code, message };
}
