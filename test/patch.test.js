const test = require("node:test");
const assert = require("node:assert/strict");
const { samePatch, sameCore } = require("../app/controls/patch");

const width = 240;
const height = 108;
const at = { x: 120, y: 54 };
function picture(...shapes) {
  const pixels = Buffer.alloc(width * height * 4, 255);
  for (const [x, y, w, h, gray] of shapes)
    for (let row = y; row < y + h; row++)
      pixels.fill(gray, (row * width + x) * 4, (row * width + x + w) * 4);
  return pixels;
}
// A bordered button whose words are short dark strokes.
const words = (left, count) =>
  Array.from({ length: count }, (_, i) => [left + i * 7, 60, 2, 14, 20]);
const button = (border, fill, text) =>
  picture([0, 30, width, 50, border], [0, 32, width, 46, fill], ...text);
const plain = button(118, 239, words(70, 8));
const hovered = button(79, 229, [...words(70, 8), [118, 52, 12, 18, 0]]);

test("a button that darkens under our pointer is the same button", () => {
  assert.equal(samePatch(plain, hovered, width, false), false);
  assert.equal(samePatch(plain, hovered, width, at), true);
});
test("other words, a moved button or a menu on top still count", () => {
  for (const other of [
    button(79, 229, words(160, 8)),
    picture([0, 50, width, 50, 118], [0, 52, width, 46, 239]),
    picture([0, 0, width, height, 30]),
  ])
    assert.equal(samePatch(plain, other, width, at), false);
  assert.equal(samePatch(plain, plain.subarray(4), width, at), false);
});

test("a tooltip next to the button doesn't matter, the button does", () => {
  const tooltip = button(79, 229, [...words(70, 8), [130, 84, 100, 20, 40]]);
  assert.equal(samePatch(plain, tooltip, width, at), false);
  assert.equal(sameCore(plain, tooltip, width, at), true);
  const other = button(79, 229, words(96, 3));
  assert.equal(sameCore(plain, other, width, at), false);
  assert.equal(sameCore(plain, picture(), width, at), false);
});

test("a blinking text cursor is not another box, other words are", () => {
  const box = (...more) => button(118, 239, more);
  const caret = box([112, 44, 2, 20, 0]);
  assert.equal(sameCore(box(), caret, width, at), true);
  assert.equal(sameCore(caret, box(), width, at), true);
  assert.equal(sameCore(box(), box(...words(100, 4)), width, at), false);
});

test("a menu row that lights up under the pointer is the same row", () => {
  const row = (ground, ink, text) =>
    picture(
      [0, 40, width, 30, ground],
      ...text.map(([x, y, w, h]) => [x, y - 14, w, h, ink]),
    );
  const before = row(255, 30, words(90, 8));
  const lit = row(225, 130, words(90, 8));
  assert.equal(sameCore(before, lit, width, at), false);
  assert.equal(sameCore(before, lit, width, at, true), true);
  const other = row(225, 130, words(93, 5));
  assert.equal(sameCore(before, other, width, at, true), false);
  assert.equal(sameCore(before, picture(), width, at, true), false);
});
