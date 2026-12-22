const test = require("node:test");
const assert = require("node:assert/strict");
const { validate } = require("../app/commands");
const { readSketch, sketchStep, inStrokes } = require("../app/sketch");

const near = (a, b, by = 0.6) =>
  a.forEach((n, i) => assert.ok(Math.abs(n - b[i]) <= by, `${a} is not ${b}`));
const sketch = (text) => ({
  action: "sketch",
  x: 200,
  y: 300,
  w: 400,
  h: 400,
  text,
  effect: "none",
});

test("every path command ends where it should", () => {
  const ends = {
    "M10 10 L20 30": [20, 30],
    "m10 10 5 5 5 5": [20, 20],
    "M10 10h5v-5": [15, 5],
    "M10,10C10,20 20,20 20,10s10-10 10 0": [30, 10],
    "M0 0Q5 10 10 0T20 0": [20, 0],
    "M0 0A5 5 0 0 1 10 0": [10, 0],
    "M0 0a5 5 0 0110 0": [10, 0],
    "M1 1 L5 1 L5 5 Z": [1, 1],
  };
  for (const [d, end] of Object.entries(ends))
    near(readSketch(`<path d="${d}"/>`).at(-1).at(-1), end, 0.01);
});
test("an arc bends to the side its flag says", () => {
  const top = readSketch('<path d="M0 0A5 5 0 0 1 10 0"/>')[0];
  near([Math.min(...top.map((p) => p[1]))], [-5], 0.1);
  const bottom = readSketch('<path d="M0 0A5 5 0 0 0 10 0"/>')[0];
  near([Math.max(...bottom.map((p) => p[1]))], [5], 0.1);
});
test("shapes and separate parts of a path become separate lines", () => {
  const lines = readSketch(
    `<svg><circle cx="5" cy="5" r="5"/><rect x='0' y='0' width='4' height='2'/>
     <polygon points="0,0 4,0 4,4"/><path stroke-width="2" d="M0 0L1 1M5 5L6 6"/></svg>`,
  );
  assert.equal(lines.length, 5);
  for (const closed of lines.slice(0, 3)) near(closed[0], closed.at(-1), 0.01);
});
test("a picture fills its place and keeps its shape on a wide screen", () => {
  const ratio = 16 / 9;
  const step = sketchStep(sketch('<circle cx="50" cy="50" r="30"/>'), ratio);
  const all = [[step.x, step.y], ...step.path, [step.to_x, step.to_y]];
  const size = (n) =>
    Math.max(...all.map((p) => p[n])) - Math.min(...all.map((p) => p[n]));
  near([size(0) * ratio], [size(1)], 1);
  near([size(1)], [400], 1);
  near([Math.max(...all.map((p) => p[1]))], [700]);
  assert.equal(step.action, "drag");
  assert.equal(step.effect, "none");
});
test("other steps stay where they are around a sketch", () => {
  const steps = [
    { action: "click", x: 1, y: 1 },
    sketch('<line x1="0" y1="0" x2="9" y2="0"/>'),
    { action: "wait" },
  ];
  assert.deepEqual(
    inStrokes(validate(steps), 2).map((s) => s.action),
    ["click", "drag", "wait"],
  );
});
test("a picture is one step, so the screen is compared once", () => {
  const step = sketchStep(
    sketch(
      '<line x1="0" y1="0" x2="9" y2="0"/><line x1="0" y1="9" x2="9" y2="9"/>',
    ),
    1,
  );
  assert.equal(step.more.length, 1);
  // Pencil lines need no question, also when the model leaves the effect out.
  assert.equal(
    sketchStep({ ...sketch("M0 0L5 5"), effect: undefined }, 1).effect,
    "none",
  );
  near([step.y, step.more[0].y], [300, 700]);
});
test("a picture that can't be drawn is refused before any input", () => {
  for (const text of [
    "a cow",
    '<path d="M0 0"/>',
    '<path d="M0 0 L5"/>',
    '<path transform="scale(2)" d="M0 0L5 5"/>',
    '<line x1="0" y1="0" x2="9" y2="0"/>'.repeat(81),
  ])
    assert.throws(() => validate([sketch(text)]), /Invalid sketch/, text);
  assert.throws(() => validate([{ ...sketch("M0 0L5 5"), w: 900 }]), /region/);
});
