const test = require("node:test");
const assert = require("node:assert/strict");
const { KnowHow } = require("../app/know-how");

test("a request brings the tips that fit it, once", () => {
  const know = new KnowHow();
  for (const [text, word] of [
    ["এসানুল হক এসান নামের মেইল খুঁজে তাকে মেইল করো", "MAIL"],
    ["send an email to Sam", "MAIL"],
    ["হোয়াটসঅ্যাপ খুলে ক্যাফে গ্রুপে লেখো", "WHATSAPP"],
    ["open slack and message Alex", "SLACK"],
    ["ক্যালকুলেটর দিয়ে ১২৫ আর ৩৭৫ যোগ করো", "CALCULATOR"],
  ]) {
    const task = {};
    assert(know.for(text, task).startsWith(word), text);
    assert(know.for(text, task).startsWith("ANY APP"), text);
    assert.equal(know.for(text, task), "", text);
  }
  assert.equal(know.for("what time is it", {}), "");
});

test("the app in front brings its own tips, also when nobody names it", () => {
  const know = new KnowHow();
  assert.match(know.for("cut this in half", {}, "Resolve"), /^DAVINCI/);
  assert.match(know.for("make it bigger", {}, "mspaint"), /^PAINT/);
  assert.match(know.for("rename this", {}, "Code"), /^CODE EDITOR/);
  assert.equal(know.for("what time is it", {}, "Foxit"), "");
});
test("understanding people gets more thought than clicking", () => {
  const { needsThought } = require("../app/know-how");
  for (const text of [
    "এহসান ভাইকে একটা রিপ্লাই দাও",
    "ওই মেসেজের উত্তর দাও",
    "reply to Sam",
    "এটা কেন হচ্ছে?",
    "write a mail to Sam about the meeting",
  ])
    assert.equal(needsThought(text), true, text);
  for (const text of [
    "open calculator",
    "type hello",
    "নোটপ্যাডে লেখো কাল মিটিং",
    "স্পটিফাই চালু করো",
  ])
    assert.equal(needsThought(text), false, text);
  assert.match(
    new KnowHow().for("এহসান ভাইকে একটা রিপ্লাই দাও", {}),
    /REPLY: First find every message/,
  );
});
