/** Keeps the screen on while something goes on that is not touching it: speaking to a phone does not count as
 *  using it, so the phone would lock in the middle.
 *
 *  const screen = awake();
 *  screen.hold();      // when it starts
 *  screen.release();   // when it is over, however it ended
 *
 *  It is a nicety. Where the browser has no screen wake lock, or refuses one, nothing happens and nothing is
 *  said. The browser takes a lock back when the page is hidden; while held, it is asked for again when the page
 *  shows again. */

/** What the browser hands out for a lock that is on. */
type Lock = {
  release(): Promise<void>;
  addEventListener(type: "release", listener: () => void): void;
};

/** The parts of the browser this needs, so a test can stand in for them. */
export type AwakeBrowser = {
  /** `navigator.wakeLock`, where there is one. */
  wakeLock: { request(type: "screen"): Promise<Lock> } | undefined;
  /** Whether the page can be seen. */
  visible(): boolean;
  /** Runs `seen` each time the page is hidden or shown. Returns what stops that. */
  watch(seen: () => void): () => void;
};

export type Awake = {
  /** Keeps the screen on from now. Calling it again changes nothing. */
  hold(): void;
  /** Lets the screen go off as usual. Calling it again changes nothing. */
  release(): void;
};

function theBrowser(): AwakeBrowser {
  return {
    wakeLock: (navigator as { wakeLock?: AwakeBrowser["wakeLock"] }).wakeLock,
    visible: () => document.visibilityState === "visible",
    watch: (seen) => {
      document.addEventListener("visibilitychange", seen);
      return () => document.removeEventListener("visibilitychange", seen);
    },
  };
}

export function awake(browser: AwakeBrowser = theBrowser()): Awake {
  let wanted = false;
  let lock: Lock | undefined;
  // A lock is being asked for. One at a time: a second answer would be a lock nobody lets go of.
  let asking = false;
  // The page was shown again while a lock was being asked for, so a refusal may be out of date.
  let askAgain = false;
  let unwatch: (() => void) | undefined;

  const askForLock = () => {
    if (!wanted || lock || !browser.wakeLock || !browser.visible()) return;
    if (asking) {
      askAgain = true;
      return;
    }
    asking = true;
    askAgain = false;
    let request: Promise<Lock>;
    try {
      request = browser.wakeLock.request("screen");
    } catch {
      asking = false;
      return;
    }
    request.then(
      (got) => {
        asking = false;
        if (!wanted) {
          // Over before the lock came.
          letGo(got);
          return;
        }
        lock = got;
        // The browser took it back (the page was hidden, say). It is asked for again when the page shows.
        got.addEventListener("release", () => {
          if (lock === got) lock = undefined;
        });
      },
      () => {
        // Refused: the battery is low, the page is hidden, or the browser will not. The screen locks as usual.
        asking = false;
        if (askAgain) askForLock();
      },
    );
  };

  return {
    hold() {
      if (wanted) return;
      wanted = true;
      unwatch = browser.watch(askForLock);
      askForLock();
    },
    release() {
      if (!wanted) return;
      wanted = false;
      unwatch?.();
      unwatch = undefined;
      const held = lock;
      lock = undefined;
      if (held) letGo(held);
    },
  };
}

function letGo(lock: Lock) {
  try {
    lock.release().catch(() => {});
  } catch {
    // It is gone either way.
  }
}
