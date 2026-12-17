// The clock of a wait: nothing shows for a quick answer, what shows stays its least time, a long wait is said.
import { expect, test } from "bun:test";
import { WAIT, waitClock, type WaitPhase, type WaitTimers } from "../src/wait-clock.ts";

/** Time that moves only when told to. */
function fakeTime() {
  let now = 0;
  let next = 0;
  const waiting = new Map<number, { at: number; run: () => void }>();
  const timers: WaitTimers = {
    set: (run, ms) => {
      waiting.set(++next, { at: now + ms, run });
      return next;
    },
    clear: (timer) => void waiting.delete(timer as number),
    now: () => now,
  };
  /** Moves the time on, running what falls due in order, and lets promises settle between. */
  const pass = async (ms: number) => {
    const end = now + ms;
    for (;;) {
      await Promise.resolve();
      await Promise.resolve();
      const due = [...waiting.entries()].filter(([, w]) => w.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!due) break;
      waiting.delete(due[0]);
      now = due[1].at;
      due[1].run();
    }
    now = end;
    await Promise.resolve();
  };
  return { timers, pass };
}

/** Work that ends when told to. */
function work<T>() {
  let ok!: (value: T) => void;
  let fail!: (error: unknown) => void;
  const promise = new Promise<T>((resolve, reject) => {
    ok = resolve;
    fail = reject;
  });
  return { promise, ok, fail };
}

test("a quick answer shows no indicator at all", async () => {
  const { timers, pass } = fakeTime();
  const phases: WaitPhase[] = [];
  const w = work<string>();
  const settled = waitClock(w.promise, (p) => phases.push(p), timers);
  await pass(80);
  w.ok("yes");
  await pass(WAIT.long * 2);
  expect(phases).toEqual(["asked", "over"]);
  expect(await settled).toBe("yes");
});

test("an indicator that came stays its least time, then a tick", async () => {
  const { timers, pass } = fakeTime();
  const phases: WaitPhase[] = [];
  const w = work<number>();
  let got: number | undefined;
  void waitClock(w.promise, (p) => phases.push(p), timers).then((v) => (got = v));
  await pass(WAIT.show + 50);
  expect(phases).toEqual(["asked", "shown"]);
  w.ok(7);
  await pass(WAIT.least - 100);
  // The answer is here, and is held back until the indicator has been seen for long enough.
  expect(phases).toEqual(["asked", "shown"]);
  expect(got).toBeUndefined();
  await pass(100);
  expect(phases).toEqual(["asked", "shown", "done"]);
  expect(got).toBe(7);
  await pass(WAIT.tick);
  expect(phases).toEqual(["asked", "shown", "done", "over"]);
});

test("a long wait is said once, and is not held back at its end", async () => {
  const { timers, pass } = fakeTime();
  const phases: WaitPhase[] = [];
  const w = work<void>();
  void waitClock(w.promise, (p) => phases.push(p), timers);
  await pass(WAIT.long + 1000);
  expect(phases).toEqual(["asked", "shown", "slow"]);
  w.ok();
  await pass(0);
  expect(phases).toEqual(["asked", "shown", "slow", "done"]);
});

test("a failure is said with its reason, and reaches the caller", async () => {
  const { timers, pass } = fakeTime();
  const said: [WaitPhase, unknown][] = [];
  const w = work<void>();
  let caught: unknown;
  void waitClock(w.promise, (p, e) => said.push([p, e]), timers).catch((e) => (caught = e));
  await pass(50);
  const why = new Error("refused");
  w.fail(why);
  await pass(WAIT.long * 2);
  expect(said).toEqual([
    ["asked", undefined],
    ["failed", why],
  ]);
  expect(caught).toBe(why);
});
