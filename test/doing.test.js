const test = require("node:test");
const assert = require("node:assert/strict");
const { doing } = require("../app/doing");

test("what Ishara is doing comes from the request itself, with no model trip", () => {
  for (const [request, says] of [
    ["play 2048", "Playing 2048"],
    ["Can you please play 2048 for me?", "Playing 2048"],
    [
      "open excalidraw and draft a sketch of the login page",
      "Drafting a sketch of the login",
    ],
    ["open Calculator", "Opening Calculator"],
    ["Open Facebook and like the first post", "Opening Facebook"],
    ["go ahead and send it", "Sending it"],
    ["what can you see?", null],
    ["the weather in Dhaka", null],
    ["", null],
  ])
    assert.equal(doing(request), says, request);
});

test("a request in Bangla is answered in Bangla", () => {
  for (const [request, says] of [
    ["ফেসবুক খোলো", "ফেসবুক খুলছি"],
    ["ক্যালকুলেটর বন্ধ করো", "ক্যালকুলেটর বন্ধ করছি"],
    ["ইউটিউবে গান চালাও", "ইউটিউবে গান চালাচ্ছি"],
    ["আবহাওয়া কেমন?", null],
  ])
    assert.equal(doing(request), says, request);
});
