const { test } = require("node:test");
const assert = require("node:assert/strict");
const { Lanes, needsPerson } = require("../app/lanes");
const { redact } = require("../app/habits");
const { signed, line } = require("../app/signature");

const later = () => new Promise((done) => setImmediate(done));
function page(words = {}) {
  return {
    url: "",
    opened: [],
    async open(to) {
      this.url = to;
      this.opened.push(to);
      return "";
    },
    text() {
      return Promise.resolve(words[this.url] || "");
    },
    aim: async () => {},
    follow: async (step) => step,
    step: async function (step) {
      (this.did ??= []).push(step);
    },
    control: async () => ({ name: "Send", x: 1, y: 1 }),
    focused: async () => null,
    frame: async () => "frame",
    note: async () => "note",
    leave(keep) {
      this.kept = !!keep;
    },
  };
}
function office(options = {}) {
  const ended = [];
  const lanes = new Lanes({
    tr: (text) => text,
    doing: (step) => step.action,
    notAsked: "not asked",
    asks: () => false,
    least: () => "",
    blank: () => "blank",
    brief: () => "",
    changed: () => {},
    ended: (lane, state, answer) =>
      ended.push([lane.item.worker, state, answer]),
    ...options,
  });
  // Stands in for the AI: the test says what it does.
  const begin = (worker, web = page(), item = {}) => {
    let ai;
    const lane = lanes.start(
      { worker, text: "read it", watched: true, ...item },
      { id: worker, steps: [] },
      web,
      (callbacks) => (ai = { ...callbacks, ask: async () => {}, close() {} }),
    );
    return { lane, ai, web };
  };
  return { lanes, ended, begin };
}

test("employees work at the same time, each in a page of their own", async () => {
  const { lanes, ended, begin } = office();
  const a = begin(
    "a",
    page({ "https://a.test": "A 1", "https://b.test": "B" }),
  );
  const b = begin("b");
  assert.equal(lanes.list.length, 2);
  const read = await a.ai.act([
    { action: "browse", text: "https://a.test" },
    { action: "browse", text: "https://b.test" },
  ]);
  assert.match(read, /PAGE 1 · https:\/\/a\.test\nA 1[^]*PAGE 2[^]*\nB/);
  assert.deepEqual(b.web.opened, []);
  a.ai.done("A is fine");
  // What it read and answered from is kept as its way.
  assert.deepEqual(ended, [
    ["a", "done", "A is fine\nWAY: read it: https://a.test https://b.test"],
  ]);
  assert.equal(a.web.kept, false);
  assert.equal(lanes.list.length, 1);
  b.ai.done("B is fine");
  assert.equal(lanes.list.length, 0);
});
test("at most three at once", () => {
  const { lanes, begin } = office();
  for (const name of ["a", "b", "c"]) begin(name);
  assert.equal(lanes.room, false);
});
test("what needs a program goes to the screen", async () => {
  const { ended, begin } = office();
  const { ai } = begin("a");
  await assert.rejects(ai.act([{ action: "open", text: "WhatsApp" }]), {
    message: "Cancelled",
  });
  assert.deepEqual(ended, [["a", "desk", "WhatsApp"]]);
  // Nothing after that counts.
  ai.done("late");
  assert.equal(ended.length, 1);
});
test("nothing that needs a yes is done without one", async () => {
  const { begin } = office({ asks: () => true });
  const { ai, web } = begin("a");
  await ai.act([{ action: "browse", text: "https://a.test" }]);
  const said = await ai.act([{ action: "click", x: 5, y: 5, effect: "send" }]);
  assert.equal(said, needsPerson);
  assert.equal(web.did, undefined);
});
test("an address nobody named is refused or left to the person", async () => {
  for (const [need, says] of [
    ["refuse", /not asked/],
    ["ask", /person's own yes/],
  ]) {
    const { ai, web } = office({ least: () => need }).begin("a");
    await assert.rejects(
      ai.act([{ action: "browse", text: "https://x.test/?code=123456" }]),
      says,
    );
    assert.deepEqual(web.opened, []);
  }
});
test("a page with something written in it stays open", async () => {
  const { begin } = office();
  const { ai, web } = begin("a");
  await ai.act([{ action: "browse", text: "https://a.test" }]);
  await ai.act([{ action: "type", text: "hello" }]);
  ai.done("It is written");
  assert.equal(web.kept, true);
});
test("stop ends one or all of them", async () => {
  const { lanes, ended, begin } = office();
  begin("a");
  begin("b");
  begin("c");
  lanes.stop("b");
  assert.deepEqual(ended, [["b", "stopped", "Stopped"]]);
  lanes.stop();
  await later();
  assert.equal(lanes.list.length, 0);
  assert.equal(ended.length, 3);
});
test("a report keeps its dates and sums, but no secrets", () => {
  for (const text of [
    "2026-12-01 to 2026-12-18: $1,234,567.89 (+438.4%)",
    "2026-12-01 2026-12-18 vs 2026-11-01 2026-11-18",
    "Token sales rose 12%",
    "https://dashboard.freemius.com/#!/live/products/1234567/plugins-dashboard-overview-page/",
  ])
    assert.equal(redact(text), text);
  for (const text of [
    "password: hunter22",
    "4111 1111 1111 1111",
    "4111111111111111",
    "sk_live_" + "x1".repeat(12),
    "পাসওয়ার্ড: abc১২",
  ])
    assert.equal(redact(text), "•••");
});
test("mail is signed once", () => {
  assert.equal(signed("Hello"), "Hello\n\n" + line);
  assert.equal(signed(signed("Hello")), signed("Hello"));
});

test("a slow browser is tried again, a private page ends the work", async () => {
  const slow = page();
  let tries = 0;
  slow.url = "https://a.test";
  slow.frame = async () => {
    if (!tries++) throw Error("Paused · Chrome didn’t answer.");
    return "seen";
  };
  assert.equal(await office().begin("a", slow).ai.frame(), "seen");
  const hidden = page();
  hidden.url = "https://bank.test";
  hidden.frame = async () => {
    throw Error("Paused · This page looks private, so your AI can’t see it.");
  };
  await assert.rejects(office().begin("a", hidden).ai.frame(), /private/);
});
test("the pages a lane read and answered from become its way", () => {
  const { withWay } = require("../app/lanes");
  const lane = {
    item: { text: "sales: this month" },
    read: ["https://a.example/x?range=month", "https://a.example/y"],
  };
  assert.equal(
    withWay(lane, "done", "$5"),
    "$5\nWAY: sales this month: https://a.example/x?range=month https://a.example/y",
  );
  // Its own way stays. Nothing is learned from a failure or from writing.
  assert.equal(
    withWay(lane, "done", "$5\nWAY: s: https://b"),
    "$5\nWAY: s: https://b",
  );
  assert.equal(withWay(lane, "problem", "no"), "no");
  assert.equal(withWay({ ...lane, wrote: true }, "done", "$5"), "$5");
  assert.equal(withWay({ item: lane.item }, "done", "$5"), "$5");
});
