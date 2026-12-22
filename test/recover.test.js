const test = require("node:test");
const assert = require("node:assert/strict");
const { Recovery } = require("../app/recover");
const { validate } = require("../app/commands");

test("plans again only when nothing unexpected was sent", () => {
  for (const message of [
    "Paused · The target changed. Ask again.",
    "Paused · That action had no visible effect.",
    "Expected 1–24 actions",
  ])
    assert.ok(new Recovery().advice(Error(message)), message);
});
test("never continues after the person stopped, refused or took over", () => {
  for (const message of [
    "Paused · You took control",
    "Action cancelled",
    "Cancelled",
    "Paused · A private window is in front.",
    "Paused · Couldn’t confirm this button. No second click was sent.",
    "Windows blocked input to this window.",
  ])
    assert.equal(new Recovery().advice(Error(message)), null, message);
});
test("gives up after four tries", () => {
  const recovery = new Recovery();
  const error = Error("Paused · The target changed. Ask again.");
  for (let i = 0; i < 4; i++) assert.ok(recovery.advice(error));
  assert.equal(recovery.advice(error), null);
});
test("each mistake in the steps is one the model can correct", () => {
  for (const steps of [
    [],
    [{ action: "fly" }],
    [{ action: "type", text: "" }],
    [{ action: "label", text: "a", x: 2000, y: 1 }],
    [{ action: "scroll", dy: 0.5 }],
    [{ action: "open", text: "nothing like this" }],
    [{ action: "drag", x: 1, y: 1, to_x: 1, to_y: 1 }],
  ]) {
    let error;
    try {
      validate(steps);
    } catch (e) {
      error = e;
    }
    assert.ok(new Recovery().advice(error), error?.message);
  }
});
test("a step meant for another browser goes back to the model, not to the person", () => {
  const recovery = new Recovery();
  assert.match(
    recovery.advice(
      Error(
        "Paused · The page is open in the person's own browser in front. Work there with click, type and press; primary+l goes to another address.",
      ),
    ),
    /primary\+l, type the full address/,
  );
  assert.match(
    recovery.advice(Error("Paused · Ishara’s own browser is turned off.")),
    /browse is turned off here/,
  );
});
test("a step whose expected words never showed goes back to the model", () => {
  const { failedExpect } = require("../app/controls/guard");
  const advice = new Recovery().advice(Error(failedExpect(2, "Notepad")));
  assert.match(advice, /check of step 2 failed: “Notepad”/);
  assert.match(advice, /Look at the new image/);
});
