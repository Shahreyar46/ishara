const test = require("node:test");
const assert = require("node:assert/strict");
const { Privacy, plan, shown, isPrivate } = require("../app/privacy");

const win = (id, title, rect, more) => ({
  id,
  pid: +id,
  program: "app",
  title,
  rect: { x: rect[0], y: rect[1], w: rect[2], h: rect[3] },
  ...more,
});
const notes = win("1", "Notes", [0.1, 0.1, 0.5, 0.5]);
const chat = win("2", "Chat", [0.4, 0.4, 0.6, 0.6]);

test("recognizes private windows by title, program and the person's words", () => {
  for (const title of ["Credentials - Notepad", "My Bank", ".env - Code"])
    assert.ok(isPrivate(win("1", title, [0, 0, 1, 1])));
  assert.ok(isPrivate({ ...notes, program: "keepassxc" }));
  assert.ok(!isPrivate(notes));
  assert.ok(isPrivate(notes, ["notes"]));
});
test("shows only the window in front, minus anything on top of it", () => {
  const front = plan([notes, chat], "1");
  assert.ok(shown(front, 200, 200));
  assert.ok(!shown(front, 800, 800));
  const covered = plan([chat, notes], "1");
  assert.ok(!shown(covered, 500, 500));
});
test("shows nothing for a private window or when windows can't be read", () => {
  const vault = win("3", "Bitwarden", [0, 0, 1, 1]);
  assert.equal(plan([vault, notes], "3").area, null);
  assert.equal(plan(null, "1").area, null);
  assert.equal(plan(null, "1", { view: "screen" }).area, null);
});
test("the whole screen still hides private windows", () => {
  const bank = win("3", "Online banking", [0, 0, 0.3, 0.3]);
  const all = plan([notes, bank], "1", { view: "screen" });
  assert.ok(!shown(all, 100, 100));
  assert.ok(shown(all, 900, 900));
});
test("a private window behind another one hides only what shows of it", () => {
  const front = win("1", "Notes", [0.2, 0.2, 0.4, 0.4]);
  const bank = win("3", "Online banking", [0, 0, 0.5, 0.5]);
  for (const view of ["front", "screen"]) {
    const result = plan([front, bank], "1", { view });
    assert.ok(shown(result, 400, 400), view);
    assert.ok(!shown(result, 100, 100), view);
  }
  // Nothing without a title counts as cover, and edges stay hidden.
  const glass = win("4", "", [0, 0, 1, 1]);
  const all = plan([glass, bank], "4", { view: "screen" });
  assert.ok(!shown(all, 300, 300));
  assert.ok(!shown(plan([front, bank], "1", { view: "screen" }), 201, 300));
});
test("menus of the app in front are visible, even past its edge", () => {
  const menu = win("7", "", [0.55, 0.55, 0.2, 0.2], { pid: 1 });
  const taskbar = win("8", "", [0, 0.9, 1, 0.1], { pid: 1, desktop: true });
  const result = plan([taskbar, menu, notes, chat], "1");
  assert.ok(shown(result, 700, 700));
  assert.ok(!shown(result, 900, 700));
  assert.ok(!shown(result, 500, 950));
});
test("skips its own window and see-through system panels", () => {
  const bar = win("9", "Ishara", [0, 0, 0.2, 0.1]);
  assert.deepEqual(plan([bar, notes], "9", { self: 9 }).area, notes.rect);
  const search = win("4", "Search", [0, 0, 1, 1], { program: "searchhost" });
  assert.equal(plan([search, notes], "4").area, null);
});
function privacy(state, options = {}) {
  return new Privacy({
    read: () => state,
    bounds: () => ({ x: 0, y: 0, width: 1, height: 1 }),
    options: () => options,
    self: 99,
    delay: async () => {},
  });
}
test("uses a picture only while the windows stay the same", async () => {
  const state = { windows: [notes, chat], front: "1" };
  const taken = [];
  await privacy(state).frame(async (mask) => taken.push(mask));
  assert.deepEqual(taken.at(-1).area, notes.rect);
  // The front window changes during every capture.
  taken.length = 0;
  await privacy(state).frame(async (mask) => {
    taken.push(mask);
    state.front = state.front === "1" ? "2" : "1";
  });
  assert.equal(taken.at(-1).area, null);
});
test("other agents never learn the names of private windows", () => {
  const vault = win("3", "Bitwarden", [0, 0, 1, 1]);
  const bar = { ...win("99", "Ishara", [0, 0, 1, 1]) };
  const { openWindows } = {
    openWindows: privacy({
      windows: [notes, vault, bar, chat],
      front: "1",
    }).openWindows(),
  };
  assert.deepEqual(
    openWindows.map((w) => [w.title, w.front]),
    [
      ["Notes", true],
      ["Chat", false],
    ],
  );
});
test("refuses input on private and unseen places", () => {
  const vault = win("3", "Bitwarden", [0, 0, 1, 1]);
  const type = { action: "type", text: "x" };
  assert.throws(
    () => privacy({ windows: [vault], front: "3" }).check(type),
    /private window/,
  );
  const guard = privacy({ windows: [notes, chat], front: "1" });
  guard.check(type);
  guard.check({ action: "click", x: 200, y: 200 });
  assert.throws(
    () => guard.check({ action: "click", x: 900, y: 900 }),
    /hidden/,
  );
});
