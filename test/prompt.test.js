const test = require("node:test");
const assert = require("node:assert/strict");
const { instructions } = require("../app/realtime");

// Every answer from the model costs the person seconds. The prompt asks for
// few looks: planned steps in one call, shortcuts without a look first, and
// an expect on each step that changes the page, so Ishara checks it itself.
test("the prompt asks for few looks", () => {
  assert.match(instructions, /Each answer costs the person seconds/);
  assert.match(instructions, /need no look first/);
  assert.match(
    instructions,
    /Give each step that changes the page or window an expect/,
  );
});

// The answer is read aloud and shown on a bar of one line. "Perfect! ✅
// **YouTube search is complete.** Top results: …" took seconds to write and
// to hear; "Opened lofi music on YouTube." says the same.
test("the prompt asks for a short, plain answer", () => {
  assert.match(instructions, /at most 8 plain words/);
  assert.match(instructions, /No lists, no markdown, no emoji/);
  assert.match(instructions, /a request in Bangla gets a Bangla answer/);
});

// “জাপানের রাজধানী কী?” with Notepad in front was typed into Notepad. A
// question is answered in words; the screen is left as it is.
test("the prompt answers a question in words, without touching the screen", () => {
  assert.match(instructions, /A question gets its answer in words only/);
});
