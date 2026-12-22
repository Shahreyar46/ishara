// Which requests the quick model may do, judged by the words alone.
const test = require("node:test");
const assert = require("node:assert/strict");
const { simple, goesOn } = require("../app/quick");

test("short single tasks are simple", () => {
  for (const text of [
    "open youtube",
    "search cats on youtube",
    "click the subscribe button",
    "open notepad and type hello",
    "close this tab",
    "play the second video",
    "what is 2 plus 2",
    "scroll down a bit",
    "go to gmail.com",
    "open the first 2 videos",
    "ক্যালকুলেটর খোলো",
  ])
    assert.equal(simple(text), true, text);
});

test("several steps, writing and many items are not", () => {
  for (const text of [
    "",
    "find 4 youtube videos about cats and list their titles and links in a new google sheet",
    "write an essay about the sea",
    "compare these two files and explain the difference",
    "open notepad and then open calculator and then open paint",
    "বিড়াল নিয়ে চারটা ভিডিও খুঁজে শিটে লেখো",
    "open three tabs",
    "পাঁচটি ট্যাব খোলো",
  ])
    assert.equal(simple(text), false, text);
});

test("only going on is recognised", () => {
  assert.equal(goesOn("okay go ahead"), true);
  assert.equal(goesOn("Yes, continue"), true);
  assert.equal(goesOn("open youtube"), false);
  assert.equal(goesOn(""), false);
});
