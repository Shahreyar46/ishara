const test = require("node:test");
const assert = require("node:assert/strict");
const {
  moodFor,
  turned,
  appear,
  pulse,
  settlesIn,
  place,
  said,
  dragged,
  keepInside,
  fits,
} = require("../app/mark-motion");

test("the mark shows what Ishara is doing, from the bar's own events", () => {
  let mood = "idle";
  const go = (name, data) => (mood = moodFor(name, data, mood));
  assert.equal(go("listening"), "listening");
  assert.equal(go("busy", true), "working");
  assert.equal(go("status", "Clicking"), "working");
  assert.equal(go("review", { kind: "send" }), "asking");
  // A status while the person is asked doesn't hide the question.
  assert.equal(go("status", "Checking the result"), "asking");
  assert.equal(go("review", null), "working");
  assert.equal(go("end", { kind: "done" }), "done");
  // "busy" goes off after the end: the tick stays until it settles.
  assert.equal(go("busy", false), "done");
  assert.equal(moodFor("end", { kind: "paused" }, "working"), "stopped");
  assert.equal(moodFor("end", { kind: "reply" }, "working"), "done");
  assert.equal(moodFor("end", { kind: "missed" }, "listening"), "idle");
  assert.equal(moodFor("busy", false, "working"), "idle");
  // Events the mark doesn't show change nothing.
  assert.equal(moodFor("partial", "hel", "listening"), "listening");
  assert.equal(moodFor("prefs", {}, "idle"), "idle");
  // Stop and Esc reset the bar. Work that was cut short shows red.
  assert.equal(moodFor("reset", undefined, "working"), "stopped");
  assert.equal(moodFor("reset", undefined, "asking"), "stopped");
  assert.equal(moodFor("reset", undefined, "listening"), "idle");
  assert.equal(moodFor("reset", undefined, "done"), "done");
});

test("done and stopped settle back to ready on their own", () => {
  assert.equal(settlesIn("done") > 0, true);
  assert.equal(settlesIn("stopped") > settlesIn("done"), true);
  for (const mood of ["idle", "listening", "working", "asking"])
    assert.equal(settlesIn(mood), null);
});

test("the mark turns like a coin while it works, and settles the short way", () => {
  // A whole turn in four seconds: visible, not frantic.
  assert.equal(turned(0, "working", 1), 90);
  assert.equal(turned(350, "working", 0.5), 35);
  for (const start of [40, 320]) {
    let angle = start;
    for (let i = 0; i < 90; i++) angle = turned(angle, "idle", 1 / 30);
    assert.equal(angle, 0, `from ${start}`);
  }
  // From 320 it goes forward to 360, not back through 180.
  const next = turned(320, "done", 1 / 30);
  assert.ok(next > 320 && next < 360, String(next));
  // With Reduce Motion it never turns.
  assert.equal(turned(0, "working", 1, true), 0);
});

test("it pops up once and pulses when its state changes", () => {
  assert.equal(appear(0), 0);
  assert.equal(appear(450), 1);
  assert.equal(appear(5000), 1);
  // Starts fast and settles, never past its size.
  assert.ok(appear(100) > 0.4 && appear(300) < 1);
  assert.equal(appear(10, true), 1);
  assert.equal(pulse(0), 1);
  assert.ok(pulse(160) > 1.1);
  assert.equal(pulse(320), 1);
  assert.equal(pulse(1000), 1);
  assert.equal(pulse(160, true), 1);
});

test("it sits at the right edge of the work area, above the taskbar", () => {
  const area = { x: 0, y: 0, width: 1920, height: 1040 };
  const at = place(area, 144);
  assert.equal(at.x, 1920 - 144 - 8);
  // In the corner, under where the Home window opens (it ends near 844),
  // so it never sits over Ishara's own controls.
  assert.equal(at.y, 1040 - 144 - 8);
  // A second screen to the left keeps it on the primary one.
  const left = place({ x: -1280, y: 0, width: 1280, height: 1024 }, 144);
  assert.equal(left.x, -144 - 8);
});

test("its name says the state for screen readers", () => {
  const tr = (text, values) =>
    text.replace(/\{(\w+)\}/g, (_, key) => values[key]);
  assert.equal(said("working", tr), "Ishara · Working");
  assert.equal(said("asking", tr), "Ishara · Waiting for you");
  assert.equal(said("idle", tr), "Ishara · Ready");
});

// The window in the main process, with a fake window and a fake clock.
function desktop(options = {}) {
  const { DesktopMark } = require("../app/desktop-mark");
  const sent = [];
  const calls = [];
  const timers = [];
  const listeners = {};
  let made;
  const webContents = {
    send: (channel, message) => sent.push([channel, message]),
    on: (name, fn) => (listeners[name] = fn),
  };
  const mark = new DesktopMark({
    create: (bounds) => {
      made = bounds;
      return {
        webContents,
        isDestroyed: () => calls.some(([name]) => name === "destroy"),
        destroy: () => calls.push(["destroy"]),
        showInactive: () => calls.push(["showInactive"]),
        setBounds: (b) => {
          made = b;
          calls.push(["setBounds", b]);
        },
        getBounds: () => made,
        setIgnoreMouseEvents: (...args) => calls.push(["ignore", ...args]),
        setContentProtection: (on) => calls.push(["protect", on]),
      };
    },
    area: () => ({ x: 0, y: 0, width: 1920, height: 1040 }),
    look: () => ({ theme: "dawn", locale: "bn" }),
    timers: {
      setTimeout: (fn, ms) => timers.push({ fn, ms }) && timers.length,
      clearTimeout: (id) => id && (timers[id - 1].fn = null),
    },
    ...options,
  });
  const run = () =>
    timers
      .filter((t) => !t.done)
      .forEach((t) => {
        t.done = true;
        t.fn?.();
      });
  return {
    mark,
    sent,
    calls,
    timers,
    listeners,
    webContents,
    made: () => made,
    run,
  };
}

test("the desktop mark is hidden from screenshots and never takes focus or clicks", () => {
  const { mark, calls, sent, listeners, made } = desktop();
  mark.apply(true);
  assert.deepEqual(made(), {
    x: 1920 - 144 - 8,
    y: 1040 - 144 - 8,
    width: 144,
    height: 144,
  });
  assert.deepEqual(calls.slice(0, 2), [
    ["ignore", true, { forward: true }],
    ["protect", true],
  ]);
  assert.equal(
    calls.some(([name]) => name === "showInactive"),
    false,
  );
  listeners["did-finish-load"]();
  assert.deepEqual(calls.at(-1), ["showInactive"]);
  assert.deepEqual(sent, [
    ["mark:state", { theme: "dawn", locale: "bn", mood: "idle", appear: true }],
  ]);
  mark.apply(true);
  assert.equal(calls.filter(([name]) => name === "protect").length, 1);
  mark.apply(false);
  assert.deepEqual(calls.at(-1), ["destroy"]);
});

test("the desktop mark gets a mood, never the text of what Ishara does", () => {
  const { mark, sent, timers, run } = desktop();
  mark.apply(true);
  mark.event("status", "Typing the secret sample");
  mark.event("partial", "a sample transcript");
  mark.event("review", { picture: "sample", details: "sample" });
  mark.event("review", null);
  mark.event("end", { kind: "done", text: "sample reply" });
  mark.event("busy", false);
  assert.deepEqual(
    sent.map(([, message]) => message),
    [
      { mood: "working" },
      { mood: "asking" },
      { mood: "working" },
      { mood: "done" },
    ],
  );
  assert.equal(JSON.stringify(sent).includes("sample"), false);
  // Done goes back to ready by itself, once.
  assert.equal(timers.length, 1);
  run();
  assert.deepEqual(sent.at(-1), ["mark:state", { mood: "idle" }]);
  // A newer mood cancels the wait.
  mark.event("end", { kind: "paused" });
  mark.event("listening", true);
  run();
  assert.deepEqual(sent.at(-1), ["mark:state", { mood: "listening" }]);
});

test("the mark takes a click only while the pointer is on it and Ishara is idle", () => {
  const { mark, calls, webContents } = desktop();
  mark.apply(true);
  const ignored = () => calls.filter(([name]) => name === "ignore").at(-1)[1];
  assert.equal(mark.hover({}, true), false);
  assert.equal(ignored(), true);
  mark.hover(webContents, true);
  assert.equal(ignored(), false);
  mark.event("busy", true);
  assert.equal(ignored(), true);
  mark.hover(webContents, true);
  assert.equal(ignored(), true);
  mark.event("reset");
  assert.equal(ignored(), false);
  mark.hover(webContents, false);
  assert.equal(ignored(), true);
  assert.equal(mark.from({}), false);
  assert.equal(mark.from(webContents), true);
});

test("a press that moves 5 px or more is a drag, less is a click", () => {
  assert.equal(dragged(3, 4), true);
  assert.equal(dragged(-5, 0), true);
  assert.equal(dragged(3, 3), false);
  assert.equal(dragged(0, 0), false);
  assert.equal(dragged(NaN, 9), false);
  assert.equal(dragged("9", 9), false);
});

const screens = [
  { x: 0, y: 0, width: 1920, height: 1040 },
  { x: 1920, y: 0, width: 1280, height: 984 },
];

test("the mark stays whole inside the screen under it", () => {
  assert.deepEqual(keepInside({ x: -50, y: -50 }, 144, screens), {
    x: 0,
    y: 0,
  });
  // Its middle is over the second screen, so it moves there whole.
  assert.deepEqual(keepInside({ x: 1900, y: 500 }, 144, screens), {
    x: 1920,
    y: 500,
  });
  assert.deepEqual(keepInside({ x: 2000, y: 900 }, 144, screens), {
    x: 2000,
    y: 840,
  });
  // Off every screen: the nearest one takes it.
  assert.deepEqual(keepInside({ x: 5000, y: 5000 }, 144, screens), {
    x: 1920 + 1280 - 144,
    y: 984 - 144,
  });
  assert.deepEqual(keepInside({ x: 10.6, y: 20.2 }, 144, screens), {
    x: 11,
    y: 20,
  });
});

test("a saved place counts only while it lies inside a screen", () => {
  assert.equal(fits({ x: 100, y: 100 }, 144, screens), true);
  assert.equal(fits({ x: 1920, y: 840 }, 144, screens), true);
  // Across two screens, or partly off one, it doesn't.
  assert.equal(fits({ x: 1850, y: 100 }, 144, screens), false);
  assert.equal(fits({ x: 1000, y: 950 }, 144, screens), false);
  assert.equal(fits({ x: NaN, y: 1 }, 144, screens), false);
  assert.equal(fits({ x: "1", y: 1 }, 144, screens), false);
  assert.equal(fits(null, 144, screens), false);
  assert.equal(fits(undefined, 144, screens), false);
});

test("the mark starts where the person left it, else at the corner", () => {
  const kept = desktop({
    areas: () => screens,
    saved: () => ({ x: 2000, y: 300 }),
  });
  kept.mark.apply(true);
  assert.deepEqual(kept.made(), { x: 2000, y: 300, width: 144, height: 144 });
  const gone = desktop({
    areas: () => screens.slice(0, 1),
    saved: () => ({ x: 2000, y: 300 }),
  });
  gone.mark.apply(true);
  assert.deepEqual(gone.made(), {
    x: 1920 - 144 - 8,
    y: 1040 - 144 - 8,
    width: 144,
    height: 144,
  });
  const none = desktop({ saved: () => undefined });
  none.mark.apply(true);
  assert.equal(none.made().x, 1920 - 144 - 8);
});

test("only the mark's own window drags it, by numbers, and only while idle", () => {
  const saves = [];
  const t = desktop({
    areas: () => screens,
    saved: () => undefined,
    save: (at) => saves.push(at),
  });
  const { mark, webContents } = t;
  mark.apply(true);
  const start = { x: t.made().x, y: t.made().y };
  const moves = () => t.calls.filter(([name]) => name === "setBounds").length;
  assert.equal(mark.grab({}), false);
  assert.equal(mark.move(webContents, -10, -10), false);
  assert.equal(mark.grab(webContents), true);
  assert.equal(mark.move({}, -10, -10), false);
  for (const bad of [
    [NaN, 0],
    [0, Infinity],
    ["5", 5],
    [null, 1],
    [1e7, 0],
  ])
    assert.equal(mark.move(webContents, ...bad), false);
  assert.equal(moves(), 0);
  assert.equal(mark.move(webContents, -300, -200), true);
  assert.deepEqual(t.made(), {
    x: start.x - 300,
    y: start.y - 200,
    width: 144,
    height: 144,
  });
  // Moves count from where the drag began, and never leave the screen.
  assert.equal(mark.move(webContents, 500, 500), true);
  assert.deepEqual(t.made(), {
    x: start.x + 500,
    y: 984 - 144,
    width: 144,
    height: 144,
  });
  assert.equal(mark.drop({}), false);
  assert.equal(mark.drop(webContents), true);
  assert.deepEqual(saves, [{ x: t.made().x, y: t.made().y }]);
  // After the drop, a move needs a new press.
  assert.equal(mark.move(webContents, 1, 1), false);
  // A press without a move saves nothing.
  mark.grab(webContents);
  mark.drop(webContents);
  assert.equal(saves.length, 1);
  // While Ishara works the mark can't be grabbed, and a drag stops.
  mark.grab(webContents);
  mark.event("busy", true);
  assert.equal(mark.move(webContents, -40, 0), false);
  assert.equal(mark.drop(webContents), false);
  assert.equal(mark.grab(webContents), false);
  assert.equal(saves.length, 1);
});

test("the × hides only from the mark's own window", () => {
  const gone = [];
  const { mark, webContents } = desktop({ hidden: () => gone.push(true) });
  assert.equal(mark.hide(webContents), false);
  mark.apply(true);
  assert.equal(mark.hide({}), false);
  mark.event("busy", true);
  assert.equal(mark.hide(webContents), false);
  mark.event("reset");
  assert.equal(mark.hide(webContents), true);
  assert.equal(gone.length, 1);
});

test("a real click makes the arrow press, with no words or pictures", () => {
  const { mark, sent } = desktop();
  mark.tap();
  assert.equal(sent.length, 0);
  mark.apply(true);
  mark.tap();
  assert.deepEqual(sent.at(-1), ["mark:state", { tap: true }]);
});

test("the desktop mark is off until the person turns it on", () => {
  const { markShown } = require("../app/desktop-mark");
  // The Ask bar, the tray and the shortcut already open Ishara and show its
  // work, so the mark is only for those who ask for it.
  assert.equal(markShown({}), false);
  assert.equal(markShown({ mark: undefined }), false);
  assert.equal(markShown({ mark: false }), false);
  assert.equal(markShown({ mark: true }), true);
});
