const test = require("node:test");
const assert = require("node:assert/strict");
const { Visibility } = require("../app/visibility");

function bar() {
  const win = { visible: true, unseen: false };
  return Object.assign(win, {
    isDestroyed: () => false,
    isVisible: () => win.visible,
    isFocused: () => false,
    getBounds: () => ({ x: 100, y: 0, width: 200, height: 50 }),
    hide: () => (win.visible = false),
    showInactive: () => (win.visible = true),
    setContentProtection: (on) => (win.unseen = on),
  });
}
test("on Windows the bar stays visible while Ishara works", () => {
  const win = bar();
  const view = new Visibility(win, "win32");
  assert.equal(view.park(), true);
  assert.deepEqual([win.visible, win.unseen], [true, true]);
  assert.equal(view.park(), false);
  // It still steps aside for a click in its own place.
  assert.equal(view.park({ x: 500, y: 500 }), false);
  assert.equal(view.park({ x: 150, y: 20 }), true);
  assert.equal(win.visible, false);
  view.restore();
  assert.deepEqual([win.visible, win.unseen], [true, false]);
});
test("elsewhere the bar hides for a screenshot", () => {
  const win = bar();
  const view = new Visibility(win, "darwin");
  assert.equal(view.park(), true);
  assert.deepEqual([win.visible, win.unseen], [false, false]);
  view.restore();
  assert.equal(win.visible, true);
});
