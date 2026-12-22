const test = require("node:test");
const assert = require("node:assert/strict");
const {
  noteFor,
  parseNotes,
  validNotes,
  addressed,
} = require("../app/personal");
const { readMessage } = require("../app/chat-stream");
const { Google, Claude } = require("../app/openai");
const { saveConfig } = require("../app/providers");
const { checkKey } = require("../app/connections");

test("notes are sent only for the app in front", () => {
  const notes = parseNotes("Chrome: new tabs\nnot a note\nExcel : use commas ");
  assert.deepEqual(notes, [
    { app: "Chrome", text: "new tabs" },
    { app: "Excel", text: "use commas" },
  ]);
  assert.ok(validNotes(notes));
  assert.ok(!validNotes([{ app: "a:b", text: "x" }]));
  assert.match(noteFor(notes, { name: "chrome" }), /new tabs$/);
  assert.equal(noteFor(notes, { name: "notepad" }), "");
  assert.equal(noteFor(notes, null), "");
});
test("the wake word accepts how speech spells the name", () => {
  for (const text of [
    "Ishara, scroll down",
    "Hey Ishara open Chrome",
    "hey, Eshara. Stop",
    "ইশারা, নিচে নামো",
  ])
    assert.ok(addressed(text), text);
  for (const text of ["Scroll down", "I told Ishara to stop", "Isharafat"])
    assert.ok(!addressed(text), text);
});
const stream = (finish) =>
  new Response(
    [
      {
        delta: {
          tool_calls: [
            { id: "a", function: { name: "desktop", arguments: "{}" } },
          ],
        },
      },
      { delta: {}, finish_reason: finish },
    ]
      .map((c) => "data: " + JSON.stringify({ choices: [c] }) + "\n\n")
      .join(""),
    { headers: { "Content-Type": "text/event-stream" } },
  );
test("Google may end a tool call with stop, other services may not", async () => {
  const read = Google.prototype.read;
  for (const finish of ["stop", "tool_calls"])
    assert.equal((await read(stream(finish))).tool_calls.length, 1);
  await assert.rejects(read(stream("length")));
  await assert.rejects(readMessage(stream("stop")));
});
test("Claude needs an API key, never a sign-in token", async () => {
  const storage = {
    isEncryptionAvailable: () => true,
    encryptString: (text) => Buffer.from(text),
  };
  const save = (key) =>
    saveConfig(
      {},
      {
        provider: "anthropic",
        model: "claude-haiku-5-5",
        key,
        preferences: "",
      },
      storage,
      {},
    );
  assert.throws(() => save("sk-ant-oat01-token"), /sk-ant-api/);
  assert.ok(save("sk-ant-api03-key").anthropicSecret);
  assert.equal(new URL(Claude.endpoint).host, "api.anthropic.com");
  let sent;
  await checkKey("anthropic", "claude-haiku-5-5", "k", async (url, init) => {
    sent = { url, headers: init.headers };
    return new Response("{}");
  });
  assert.equal(sent.headers["x-api-key"], "k");
  assert.ok(sent.headers["anthropic-version"]);
});
