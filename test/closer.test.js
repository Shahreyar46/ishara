const { test } = require("node:test");
const assert = require("node:assert/strict");
const { around, region, closerNote, withoutZoom } = require("../app/closer");
const { focusNote } = require("../app/controls/map");

test("a close-up stays on the screen and keeps the click inside it", () => {
  for (const [x, y] of [
    [0, 0],
    [1000, 1000],
    [500, 20],
  ]) {
    const part = around(x, y);
    assert.ok(part.x >= 0 && part.y >= 0);
    assert.ok(part.x + part.w <= 1000 && part.y + part.h <= 1000);
    assert.ok(x >= part.x && x <= part.x + part.w);
    assert.ok(y >= part.y && y <= part.y + part.h);
  }
  const small = region({ x: 995, y: 10, w: 2, h: 2 });
  assert.deepEqual(small, { x: 880, y: 0, w: 120, h: 120 });
});
test("the note about a close-up speaks in the model's own numbers", () => {
  const part = { x: 100, y: 200, w: 300, h: 300 };
  const size = { width: 1920, height: 1080 };
  assert.match(closerNote(part, size), /x 192 to 768, y 216 to 540/);
  assert.match(closerNote(part), /x 100 to 400, y 200 to 500/);
  assert.doesNotMatch(closerNote(part, size), /ring/);
  assert.match(closerNote(around(5, 5), size), /ring/);
});
test("zoom leaves the steps that do something in place", () => {
  const click = { action: "click", x: 1, y: 1 };
  const zoom = { action: "zoom", x: 0, y: 0, w: 500, h: 500 };
  assert.deepEqual(withoutZoom([click, zoom]), {
    rest: [click],
    part: { x: 0, y: 0, w: 500, h: 500 },
  });
  assert.equal(withoutZoom([click]).part, null);
});
test("the AI hears when typed text went somewhere else", () => {
  assert.match(
    focusNote({ name: "Subject", holds: "no" }),
    /NOT in the box "Subject"/,
  );
  assert.match(
    focusNote({ name: "Subject", holds: "yes" }),
    /is in the box "Subject"/,
  );
  assert.equal(focusNote({ name: "" }), "");
  assert.equal(focusNote(null), "");
  // A name that could be a secret is left out.
  assert.doesNotMatch(
    focusNote({ name: "password: x", holds: "yes" }),
    /password/,
  );
});
