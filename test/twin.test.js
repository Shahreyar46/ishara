const assert = require("node:assert/strict");
const test = require("node:test");
const { englishTwin } = require("../app/commands");

test("a Bangla answer after work gets English words that say it is done", () => {
  assert.equal(englishTwin("Facebook খুলেছি।", true, "done"), "Done.");
  assert.equal(
    englishTwin("দুটো ট্যাব বন্ধ করেছি। আর কিছু?", true, "reply"),
    "Done. The details are on screen.",
  );
});

test("a Bangla answer to a question points to the screen", () => {
  assert.equal(
    englishTwin("বাংলাদেশের রাজধানী ঢাকা।", false, "reply"),
    "The answer is on screen.",
  );
});

test("an answer this computer can already say has no twin", () => {
  assert.equal(englishTwin("Opened Notepad", true, "done"), undefined);
  assert.equal(englishTwin("", true, "done"), undefined);
  assert.equal(englishTwin(null, true, "done"), undefined);
});

const { splitSay } = require("../app/commands");
test("an English line to say is taken off the shown answer", () => {
  assert.deepEqual(splitSay("১০০ গুণ ৫ = ৫০০\nSay: 100 times 5 is 500."), {
    text: "১০০ গুণ ৫ = ৫০০",
    say: "100 times 5 is 500.",
  });
  assert.deepEqual(splitSay("ক্যালকুলেটর খুলেছি। Say: Opened Calculator."), {
    text: "ক্যালকুলেটর খুলেছি।",
    say: "Opened Calculator.",
  });
  assert.deepEqual(splitSay("Opened Notepad"), {
    text: "Opened Notepad",
    say: "",
  });
  // Only the last line counts, and it never leaves an empty answer.
  assert.deepEqual(splitSay("Say: hi"), { text: "Say: hi", say: "" });
});

const { onlyAnswer } = require("../app/commands");
test("notes the AI wrote before its answer are not shown", () => {
  assert.equal(
    onlyAnswer(
      "Text is committed and visible. The banner is complete now. Answer: ব্যানার তৈরি হয়ে গেছে।",
    ),
    "ব্যানার তৈরি হয়ে গেছে।",
  );
  assert.equal(onlyAnswer("Answer:\nঢাকা"), "ঢাকা");
  assert.equal(onlyAnswer("Opened Notepad"), "Opened Notepad");
  // A word inside a sentence is not a marker, and nothing is left empty.
  assert.equal(
    onlyAnswer("The answer: 42 is right"),
    "The answer: 42 is right",
  );
  assert.equal(onlyAnswer("Done. Answer:"), "Done. Answer:");
});
