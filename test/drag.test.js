const test = require("node:test");
const assert = require("node:assert/strict");
const { validate } = require("../app/commands");
const { cost } = require("../app/controls/cost");
const { Privacy } = require("../app/privacy");

const drag = { action: "drag", x: 100, y: 100, to_x: 300, to_y: 100 };
test("a drag needs two different places on the screen", () => {
  validate([{ ...drag }]);
  for (const wrong of [{ to_x: undefined }, { to_x: 1001 }, { to_x: 100 }])
    assert.throws(() => validate([{ ...drag, ...wrong }]));
});
test("a key repeats at most 20 times", () => {
  const press = (times) =>
    validate([{ action: "press", text: "left", times }])[0].times;
  assert.equal(press(undefined), undefined);
  assert.equal(press(5), 5);
  for (const times of [0, 21, 1.5]) assert.throws(() => press(times));
});
test("function keys reach every app", () => {
  const press = (text) => validate([{ action: "press", text }])[0].text;
  for (const key of ["f2", "F12", "shift+f10", "ctrl+f5"])
    assert.equal(press(key), key.toLowerCase());
  assert.throws(() => press("f13"));
});
test("a click can repeat too, such as on an arrow that adds one", () => {
  const click = (times) =>
    validate([{ action: "click", x: 1, y: 1, times }])[0].times;
  assert.equal(click(7), 7);
  assert.equal(click(90), 20);
  for (const times of [undefined, 1, 0, "3"])
    assert.equal(click(times), undefined);
});
test("drawings drop unknown colors and keep known ones", () => {
  const mark = { action: "arrow", x: 1, y: 1, to_x: 9, to_y: 9 };
  assert.equal(validate([{ ...mark, color: "red" }])[0].color, "red");
  assert.equal(validate([{ ...mark, color: "url(x)" }])[0].color, undefined);
});
test("dragging files asks first, dragging in other apps follows the effect", () => {
  const files = { id: "explorer.exe", name: "explorer" };
  const draw = { id: "mspaint.exe", name: "mspaint" };
  const step = { ...drag, effect: "none" };
  assert.equal(cost(step, { app: files, platform: "win32" }), "move");
  assert.equal(cost(step, { app: draw, platform: "win32" }), null);
  assert.ok(cost(drag, { app: draw, platform: "win32" }));
});
test("a drag can't start or end on something hidden", () => {
  const window = {
    id: "1",
    pid: 1,
    program: "app",
    title: "Notes",
    rect: { x: 0, y: 0, w: 0.2, h: 0.2 },
  };
  const privacy = new Privacy({
    read: () => ({ windows: [window], front: "1" }),
    bounds: () => ({ x: 0, y: 0, width: 1, height: 1 }),
    options: () => ({}),
  });
  privacy.check({ ...drag, to_x: 150 });
  assert.throws(() => privacy.check(drag), /hidden/);
});

test("a checklist needs a place and lines, and counts from zero", () => {
  const list = { action: "checklist", x: 700, y: 200, text: "One\nTwo" };
  assert.equal(validate([{ ...list }])[0].done, 0);
  assert.equal(validate([{ ...list, done: 1 }])[0].done, 1);
  assert.throws(() => validate([{ ...list, text: " " }]));
  assert.throws(() => validate([{ ...list, x: undefined }]));
});

test("a drag can follow a curve and end where it began", () => {
  const circle = {
    action: "drag",
    x: 500,
    y: 400,
    to_x: 500,
    to_y: 400,
    path: [
      [600, 500],
      [500, 600],
      [400, 500],
    ],
  };
  assert.equal(validate([{ ...circle }])[0].path.length, 3);
  for (const path of [[[1]], [[1, 2000]], "x", Array(61).fill([1, 1])])
    assert.throws(() => validate([{ ...circle, path }]), JSON.stringify(path));
});
