/** The clock every wait is shown by, so that nothing flashes. What was asked for is answered at once by the
 *  thing pressed; an indicator comes only when the wait is real, stays long enough to be seen, and after a
 *  long while says that it takes long. This file only keeps the time: during() draws. */

/** The times, in milliseconds. An app may change them before its first wait. */
export const WAIT = {
  /** Nothing is shown for a wait shorter than this. */
  show: 300,
  /** An indicator that was shown stays at least this long. */
  least: 500,
  /** After this the wait is said to take long. */
  long: 8000,
  /** How long the tick at the end is seen. */
  tick: 600,
  /** A lost connection is said only after this, so a blip says nothing. */
  offline: 2000,
};

/** asked: at once. shown: the indicator comes. slow: it takes long. done: it ended well and an indicator had
 *  been seen. failed: it did not work. over: nothing is left to show. */
export type WaitPhase = "asked" | "shown" | "slow" | "done" | "failed" | "over";

export type WaitTimers = {
  set: (run: () => void, ms: number) => unknown;
  clear: (timer: unknown) => void;
  now: () => number;
};

const real: WaitTimers = {
  set: (run, ms) => setTimeout(run, ms),
  clear: (timer) => clearTimeout(timer as ReturnType<typeof setTimeout>),
  now: () => Date.now(),
};

/** Follows one piece of work and says each phase as it comes. The promise it returns ends as the work does,
 *  but not before an indicator that was shown has had its least time. */
export function waitClock<T>(work: Promise<T>, say: (phase: WaitPhase, error?: unknown) => void, timers: WaitTimers = real): Promise<T> {
  let shownAt: number | undefined;
  let ended = false;
  say("asked");
  const show = timers.set(() => {
    if (ended) return;
    shownAt = timers.now();
    say("shown");
  }, WAIT.show);
  const long = timers.set(() => {
    if (!ended) say("slow");
  }, WAIT.long);

  /** Runs once the work has ended and the indicator has had its time. */
  const afterLeast = (run: () => void) => {
    ended = true;
    timers.clear(show);
    timers.clear(long);
    const left = shownAt === undefined ? 0 : Math.max(0, WAIT.least - (timers.now() - shownAt));
    if (left === 0) run();
    else timers.set(run, left);
  };

  return new Promise<T>((resolve, reject) => {
    work.then(
      (value) =>
        afterLeast(() => {
          if (shownAt === undefined) say("over");
          else {
            say("done");
            timers.set(() => say("over"), WAIT.tick);
          }
          resolve(value);
        }),
      (error) =>
        afterLeast(() => {
          say("failed", error);
          reject(error);
        }),
    );
  });
}
