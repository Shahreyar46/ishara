const assert = require("node:assert/strict");
const test = require("node:test");
const ChatCompletions = require("../app/chat-completions");
test("a client passes mute to its speech", () => {
  const C = ChatCompletions;
  const calls = [];
  C.prototype.mute.call({ speech: { mute: (on) => calls.push(on) } }, true);
  C.prototype.mute.call({}, true);
  assert.deepEqual(calls, [true]);
});
