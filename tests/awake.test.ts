// Keeping the screen on: a lock is taken while held, given back after, and asked for again when the page shows.
import { expect, test } from "bun:test";
import { awake, type AwakeBrowser } from "../src/awake.ts";

/** Lets what was promised settle. */
const settle = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

/** A browser that hands out locks, and says how many are on. */
function fakeBrowser(options: { refuse?: boolean; byHand?: boolean } = {}) {
  let visible = true;
  let asked = 0;
  const on = new Set<{ release(): Promise<void> }>();
  const watchers = new Set<() => void>();
  // With `byHand`, a request waits here until the test answers it, with a lock or a refusal.
  const waiting: Array<(refuse: boolean) => void> = [];
  const give = () => {
    const listeners: Array<() => void> = [];
    const lock = {
      release: async () => {
        if (!on.delete(lock)) return;
        for (const listener of listeners) listener();
      },
      addEventListener: (_type: "release", listener: () => void) => void listeners.push(listener),
    };
    on.add(lock);
    return lock;
  };
  const browser: AwakeBrowser = {
    wakeLock: {
      request: () => {
        asked++;
        if (options.refuse || !visible) return Promise.reject(new Error("NotAllowedError"));
        if (!options.byHand) return Promise.resolve(give());
        return new Promise((resolve, reject) =>
          waiting.push((refuse) => (refuse ? reject(new Error("NotAllowedError")) : resolve(give()))),
        );
      },
    },
    visible: () => visible,
    watch: (seen) => {
      watchers.add(seen);
      return () => void watchers.delete(seen);
    },
  };
  return {
    browser,
    locks: () => on.size,
    asked: () => asked,
    watched: () => watchers.size,
    answer: () => waiting.shift()?.(false),
    refuse: () => waiting.shift()?.(true),
    /** Hides or shows the page. Hiding takes every lock back, as a browser does. */
    show(now: boolean) {
      visible = now;
      if (!now) for (const lock of [...on]) void lock.release();
      for (const seen of [...watchers]) seen();
    },
  };
}

test("held, the screen is kept on; released, it is let go", async () => {
  const fake = fakeBrowser();
  const screen = awake(fake.browser);
  expect(fake.locks()).toBe(0);
  screen.hold();
  await settle();
  expect(fake.locks()).toBe(1);
  screen.release();
  await settle();
  expect(fake.locks()).toBe(0);
  expect(fake.watched()).toBe(0);
});

test("holding twice takes one lock, and releasing twice is fine", async () => {
  const fake = fakeBrowser();
  const screen = awake(fake.browser);
  screen.hold();
  screen.hold();
  await settle();
  expect(fake.asked()).toBe(1);
  expect(fake.locks()).toBe(1);
  screen.release();
  screen.release();
  await settle();
  expect(fake.locks()).toBe(0);
});

test("it can be held again after a release", async () => {
  const fake = fakeBrowser();
  const screen = awake(fake.browser);
  screen.hold();
  await settle();
  screen.release();
  screen.hold();
  await settle();
  expect(fake.locks()).toBe(1);
  screen.release();
  await settle();
  expect(fake.locks()).toBe(0);
});

test("the lock the browser took back when the page was hidden is asked for again when it shows", async () => {
  const fake = fakeBrowser();
  const screen = awake(fake.browser);
  screen.hold();
  await settle();
  fake.show(false);
  await settle();
  expect(fake.locks()).toBe(0);
  fake.show(true);
  await settle();
  expect(fake.locks()).toBe(1);
  screen.release();
  await settle();
  expect(fake.locks()).toBe(0);
});

test("once released, the page showing again asks for nothing", async () => {
  const fake = fakeBrowser();
  const screen = awake(fake.browser);
  screen.hold();
  await settle();
  fake.show(false);
  screen.release();
  fake.show(true);
  await settle();
  expect(fake.locks()).toBe(0);
  expect(fake.asked()).toBe(1);
});

test("held while the page is hidden, the lock comes when it shows", async () => {
  const fake = fakeBrowser();
  fake.show(false);
  const screen = awake(fake.browser);
  screen.hold();
  await settle();
  expect(fake.locks()).toBe(0);
  fake.show(true);
  await settle();
  expect(fake.locks()).toBe(1);
  screen.release();
});

test("a lock that comes after the release is let go at once", async () => {
  const fake = fakeBrowser({ byHand: true });
  const screen = awake(fake.browser);
  screen.hold();
  screen.release();
  fake.answer();
  await settle();
  expect(fake.locks()).toBe(0);
});

test("released and held again while the browser is still answering: one lock, and it is kept", async () => {
  const fake = fakeBrowser({ byHand: true });
  const screen = awake(fake.browser);
  screen.hold();
  screen.release();
  screen.hold();
  fake.answer();
  await settle();
  expect(fake.asked()).toBe(1);
  expect(fake.locks()).toBe(1);
  screen.release();
  await settle();
  expect(fake.locks()).toBe(0);
});

test("a refusal is not an error, and is not asked about again while the page stays as it is", async () => {
  const fake = fakeBrowser({ refuse: true });
  const screen = awake(fake.browser);
  screen.hold();
  await settle();
  expect(fake.locks()).toBe(0);
  expect(fake.asked()).toBe(1);
  screen.release();
});

test("refused because the page was hidden while the browser was answering: asked once more, now that it shows", async () => {
  const fake = fakeBrowser({ byHand: true });
  const screen = awake(fake.browser);
  screen.hold();
  fake.show(false);
  fake.show(true);
  expect(fake.asked()).toBe(1);
  fake.refuse();
  await settle();
  expect(fake.asked()).toBe(2);
  fake.answer();
  await settle();
  expect(fake.locks()).toBe(1);
  screen.release();
  await settle();
  expect(fake.locks()).toBe(0);
});

test("a browser with no wake lock: nothing happens", async () => {
  const fake = fakeBrowser();
  const screen = awake({ ...fake.browser, wakeLock: undefined });
  screen.hold();
  await settle();
  screen.release();
  expect(fake.asked()).toBe(0);
});

test("a wake lock that throws when asked: nothing happens", async () => {
  const fake = fakeBrowser();
  const screen = awake({
    ...fake.browser,
    wakeLock: {
      request: () => {
        throw new Error("no");
      },
    },
  });
  screen.hold();
  await settle();
  screen.release();
  screen.hold();
  screen.release();
});
