const test = require("node:test");
const assert = require("node:assert/strict");
const { Journal } = require("../app/journal");

function fixture() {
  let time = 1000;
  const journal = new Journal({ now: () => time });
  return { journal, later: (ms) => (time += ms) };
}
test("a request shows its steps with their times and its answer", () => {
  const { journal, later } = fixture();
  journal.begin("Open Chrome");
  journal.event("status", "Looking");
  later(900);
  journal.event("status", "Looking");
  journal.event("status", "Clicking");
  later(300);
  journal.event("end", { kind: "reply", text: "It’s open." });
  const { current } = journal.view();
  assert.deepEqual(
    current.steps.map((s) => [s.text, s.ms]),
    [
      ["Looking", 900],
      ["Clicking", 300],
    ],
  );
  assert.equal(current.state, "done");
  assert.equal(current.answer, "It’s open.");
  assert.equal(current.ended - current.at, 1200);
  // What the bar says afterwards doesn't change the result.
  journal.event("end", { kind: "note", text: "Press Esc again" });
  journal.event("reset");
  assert.equal(journal.view().current.state, "done");
});
test("only a pause offers to carry on", () => {
  for (const [end, state, again] of [
    [{ kind: "paused", text: "Paused" }, "paused", true],
    [{ kind: "done", text: "Done" }, "done", false],
    [
      { kind: "notice", notice: { title: "No", text: "Why" } },
      "problem",
      false,
    ],
    [
      {
        kind: "notice",
        notice: { title: "No", text: "Why", right: { act: "carry" } },
      },
      "problem",
      true,
    ],
  ]) {
    const { journal } = fixture();
    journal.begin("x");
    journal.event("end", end);
    assert.equal(journal.current.state, state);
    assert.equal(journal.current.again, again);
  }
});
test("earlier requests move to the list, which stays short and can be cleared", () => {
  const { journal } = fixture();
  for (let i = 0; i < 30; i++) journal.begin("Request " + i);
  assert.equal(journal.recent.length, 20);
  assert.equal(journal.recent[0].text, "Request 28");
  assert.equal(journal.recent[0].state, "stopped");
  journal.event("reset");
  assert.equal(journal.current.state, "stopped");
  journal.forget();
  assert.deepEqual([journal.recent, journal.current], [[], null]);
});
test("a request records its lane, brain, first action, replies and tells when it ended", () => {
  const ended = [];
  let time = 1000;
  const journal = new Journal({
    now: () => time,
    ended: (item) => ended.push(item),
  });
  journal.begin("Open Chrome", { lane: "screen", brain: "claudecode haiku" });
  journal.reply();
  time += 1500;
  journal.acted();
  time += 200;
  journal.acted(); // only the first one counts
  journal.reply();
  time += 300;
  journal.event("end", { kind: "done", text: "Done" });
  assert.equal(ended.length, 1);
  const [item] = ended;
  assert.deepEqual(
    [
      item.lane,
      item.brain,
      item.firstAt - item.at,
      item.replies,
      item.ended - item.at,
      item.state,
    ],
    ["screen", "claudecode haiku", 1500, 2, 2000, "done"],
  );
  journal.begin("scroll down", { lane: "instant" });
  journal.begin("next"); // the earlier one is settled as stopped
  assert.equal(ended.length, 2);
  assert.equal(ended[1].state, "stopped");
  assert.equal(ended[1].lane, "instant");
  assert.equal(ended[1].firstAt, undefined);
  journal.lane("direct");
  assert.equal(journal.current.lane, "direct");
});
