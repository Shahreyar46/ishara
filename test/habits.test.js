const test = require("node:test");
const assert = require("node:assert/strict");
const {
  toRemember,
  forgetsAll,
  validMemories,
  remembered,
  chatElsewhere,
  allowance,
} = require("../app/habits");

test("remembers facts, but never secrets", () => {
  assert.equal(
    toRemember("Hey Ishara, remember that I use Chrome").note,
    "I use Chrome",
  );
  assert.equal(
    toRemember("ইশারা, মনে রেখো আমি বাংলা চাই").note,
    "আমি বাংলা চাই",
  );
  for (const text of [
    "remember my password is tiger",
    "remember the card 4242 4242 4242 4242",
    "remember my api key",
  ])
    assert.equal(toRemember(text).secret, true, text);
  for (const text of ["do you remember me?", "open Chrome", "remember"])
    assert.equal(toRemember(text), null, text);
  assert.ok(forgetsAll("forget everything you remember"));
  assert.ok(!forgetsAll("delete all"));
  assert.ok(validMemories(["a"]) && !validMemories(["", 1]));
  assert.match(remembered(["I use Chrome"]), /never permission.*I use Chrome/);
  assert.equal(remembered([]), "");
});
test("opens a chat only at the two known addresses", () => {
  assert.equal(
    chatElsewhere("Ask ChatGPT about tea & cake"),
    "https://chatgpt.com/?q=tea%20%26%20cake",
  );
  assert.equal(
    chatElsewhere("open a chat in Claude"),
    "https://claude.ai/new?q=",
  );
  assert.equal(chatElsewhere("ask Bob about tea"), null);
});
test("a daily limit warns twice and then asks", () => {
  assert.equal(allowance(10, 0), null);
  assert.deepEqual(
    [0, 10, 20, 24, 25, 30].map((n) => allowance(n, 25)),
    [null, null, "most", null, "ask", "ask"],
  );
  assert.equal(allowance(13, 25), "half");
  assert.equal(allowance(30, 25, true), null);
});
