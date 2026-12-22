const test = require("node:test");
const assert = require("node:assert/strict");
const { workMode, withheld, paceName, clearsMarks } = require("../app/mode");
const { CustomGateway } = require("../app/vercel");

const tr = (text) => text;
const describe = (s) => s.action;
const steps = [
  { action: "click", x: 1, y: 1 },
  { action: "wait" },
  { action: "type", text: "apples" },
];
test("only “act” lets input through", () => {
  for (const mode of ["act", undefined, "nonsense"])
    assert.equal(withheld(mode, steps, describe, tr), null);
  assert.equal(workMode("nonsense"), "act");
  assert.match(withheld("guide", steps, describe, tr), /Nothing was done/);
});
test("a preview lists each input and its text, without waits", () => {
  assert.equal(
    withheld("preview", steps, describe, tr),
    "Preview. Nothing was done. Ishara would do this:\n• click\n• type: apples",
  );
});
test("drawing on the screen is always allowed", () => {
  const marks = [{ action: "label" }, { action: "box" }, { action: "wait" }];
  for (const mode of ["act", "preview", "guide"])
    assert.equal(withheld(mode, marks, describe, tr), null);
});

test("an earlier “slower mouse” becomes the careful speed", () => {
  assert.equal(paceName({ slow: true }), "careful");
  assert.equal(paceName({ slow: true, pace: "fast" }), "fast");
  assert.equal(paceName({}), "normal");
});
test("clears drawings only when that is the whole request", () => {
  for (const text of ["clear the drawings", "Remove marks.", "hide labels"])
    assert.ok(clearsMarks(text), text);
  for (const text of ["clear the form", "remove the labels column", "clear"])
    assert.ok(!clearsMarks(text), text);
});
test("a correction in the middle keeps the request it corrects", async () => {
  const bodies = [];
  let hold;
  const client = new CustomGateway(
    "key",
    {
      baseUrl: "http://127.0.0.1:1/v1",
      model: "m",
      preferences: "",
      status() {},
      arm() {},
      cancel() {},
      frame: async () => "data:image/jpeg;base64,AA==",
      act: async () => "",
      done() {},
      error: assert.fail,
    },
    async (_, init) => {
      bodies.push(JSON.parse(init.body));
      if (bodies.length === 1) await new Promise((r) => (hold = r));
      return Response.json({
        choices: [{ message: { role: "assistant", content: "Done." } }],
      });
    },
  );
  const first = client.ask("Open the red folder");
  while (!hold) await new Promise(setImmediate);
  await client.ask("no, the blue one");
  hold();
  await first;
  const said = JSON.stringify(bodies[1].messages);
  assert.match(said, /Open the red folder/);
  assert.match(said, /Interrupted before finishing/);
  await client.ask("Thanks. What is on the page?");
  assert.equal(
    JSON.stringify(bodies[2].messages).match(/Interrupted/g).length,
    1,
  );
});
