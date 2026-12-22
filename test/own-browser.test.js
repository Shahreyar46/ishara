const test = require("node:test");
const assert = require("node:assert/strict");
const { address, chord, OwnBrowser } = require("../app/own-browser");
const { validate } = require("../app/commands");
const { cost } = require("../app/controls/cost");

test("addresses open and anything else becomes a search", () => {
  assert.equal(address("bdnews24.com"), "https://bdnews24.com/");
  assert.equal(address(" https://a.example/x?y=1 "), "https://a.example/x?y=1");
  assert.equal(address("bbc.com/bengali"), "https://bbc.com/bengali");
  assert.equal(
    address("আজকের খবর"),
    "https://www.google.com/search?q=" + encodeURIComponent("আজকের খবর"),
  );
});
test("only web pages open", () => {
  for (const bad of [
    "file:///C:/Users",
    "javascript:alert(1)",
    "data:text/html,x",
    "chrome://settings",
    "view-source:https://a.example",
    "https://name:secret@a.example",
    "",
  ])
    assert.throws(() => address(bad), /web/i, bad);
});
test("keys reach the page, and browser keys do what people expect", () => {
  assert.equal(chord("primary+l", "win32").command, "address");
  assert.equal(chord("alt+left", "win32").command, "back");
  assert.equal(chord("enter", "win32").text, "\r");
  assert.deepEqual(chord("primary+a", "darwin").commands, ["selectAll"]);
  assert.equal(chord("primary+a", "darwin").modifiers, 4);
  assert.equal(chord("primary+a", "win32").modifiers, 2);
  assert.equal(chord("shift+tab", "win32").modifiers, 8);
});
test("a page can name a button that pays, and that is still asked about", () => {
  const app = { id: "ishara-browser", name: "shop.example" };
  const click = { action: "click", x: 5, y: 5, effect: "none" };
  assert.equal(cost(click, { item: { name: "Place order" }, app }), "pay");
  assert.equal(cost(click, { item: { name: "Read more" }, app }), null);
  const enter = { action: "press", text: "enter" };
  assert.equal(cost({ ...enter, effect: "none" }, { app }), null);
  assert.equal(cost({ ...enter, effect: "send" }, { app }), "send");
});
test("browse is a step like the others", () => {
  assert.equal(validate([{ action: "browse", text: "a.com" }]).length, 1);
  assert.throws(() => validate([{ action: "browse" }]), /Invalid text/);
});
test("what is further down a page is sent once", () => {
  const web = new OwnBrowser({ create() {} });
  Object.defineProperty(web, "url", { value: "https://a.example/" });
  assert.equal(web.unsaid("long text"), "long text");
  assert.equal(web.unsaid("long text"), "(as before)");
  assert.equal(web.unsaid("other text"), "other text");
});
test("a page from an earlier request is mentioned for a short while only", () => {
  const web = new OwnBrowser({ create() {} });
  Object.defineProperty(web, "url", { value: "https://host.example/" });
  Object.defineProperty(web, "page", { value: { getTitle: () => "Hosting" } });
  assert.equal(web.leftover(0), "", "never looked at");
  web.used = 1000;
  assert.match(web.leftover(61000), /Hosting.*Ignore it unless/);
  assert.equal(web.leftover(121000), "");
});
