const assert = require("node:assert/strict");
const test = require("node:test");
const { validate } = require("../app/commands");
const {
  awaitExpected,
  holdsIn,
  failedExpect,
} = require("../app/controls/guard");

test("a step may say what must show after it", () => {
  const [step] = validate([
    { action: "press", text: "ctrl+p", effect: "x", expect: "  Print  " },
  ]);
  assert.equal(step.expect, "Print");
  assert.doesNotThrow(() => validate([{ action: "press", text: "tab" }]));
});

test("punctuation in what must show is read as spaces, not a failed batch", () => {
  const check = (expect) =>
    validate([{ action: "press", text: "tab", effect: "x", expect }])[0].expect;
  assert.equal(check("সূরা ফাতিহা।"), "সূরা ফাতিহা");
  assert.equal(check("Al-Fatiha - YouTube"), "Al Fatiha YouTube");
  assert.equal(check("x;y"), "x y");
  assert.equal(check("<b>"), "b");
});

test("an empty or unreadable check is dropped and the step still runs", () => {
  for (const bad of ["", "   ", "।", 5, null, {}, ["a"]]) {
    const [step] = validate([
      { action: "press", text: "tab", effect: "x", expect: bad },
    ]);
    assert.equal(step.expect, undefined);
  }
  const [long] = validate([
    { action: "press", text: "tab", effect: "x", expect: "word ".repeat(40) },
  ]);
  assert.ok(long.expect.length <= 120);
  assert.match(long.expect, /^(word ?)+$/);
  assert.ok(!long.expect.endsWith(" "));
});

test("holdsIn compares words with the title or one control name", () => {
  assert.equal(holdsIn("notepad", { title: "Untitled - Notepad" }), true);
  assert.equal(holdsIn("save as", { names: ["Save As"] }), true);
  assert.equal(
    holdsIn("print", { title: "Untitled - Notepad", names: ["Save As"] }),
    false,
  );
  assert.equal(holdsIn("cats", { names: ["Cat"] }), true);
  assert.equal(
    holdsIn("save notepad", { title: "Notepad", names: ["Save"] }),
    true,
  );
  assert.equal(
    holdsIn("save print", { title: "Notepad", names: ["Save", "Print"] }),
    false,
  );
  assert.equal(holdsIn("   ", { title: "x" }), false);
});

test("awaitExpected polls until it holds, then gives up after the wait", async () => {
  let t = 0;
  const clock = { now: () => t, sleep: async (ms) => (t += ms) };
  let polls = 0;
  const ok = await awaitExpected(async () => ++polls === 3, "x", clock);
  assert.equal(ok, true);
  assert.equal(polls, 3);
  t = 0;
  polls = 0;
  const no = await awaitExpected(() => (polls++, false), "x", clock);
  assert.equal(no, false);
  assert.ok(polls >= 2 && polls <= 12);
  assert.ok(t >= 3000);
});

test("failedExpect names the step and what was missing", () => {
  assert.equal(
    failedExpect(2, "Print"),
    "Steps 1 to 2 done, but the check of step 2 failed: “Print” is not in the title or the list. The steps after it were not done.",
  );
});
