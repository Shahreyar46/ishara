const test = require("node:test");
const assert = require("node:assert/strict");
const { belongs, closeWindow, mayClose } = require("../app/close-window");
const { local, validate } = require("../app/commands");
const { setApps } = require("../app/installed-apps");

test("closing an app by name needs no AI", () => {
  setApps(
    ["Calculator", "Slack", "Notepad"].map((name) => ({ name, id: name })),
  );
  for (const [text, name] of [
    ["close calculator", "calculator"],
    ["Close the Slack app.", "Slack"],
    ["ক্যালকুলেটর বন্ধ করো", "calculator"],
    ["ক্যালকুলেটর অফ করো।", "calculator"],
    ["ক্যালকুলেটরটা বন্ধ করে দাও", "calculator"],
    ["calculator off koro", "calculator"],
    ["স্ল্যাক বন্ধ করুন", "Slack"],
  ]) {
    const step = local(text, "auto", "win32");
    assert.equal(step?.action, "close", text);
    assert.equal(step.text.toLowerCase(), name.toLowerCase(), text);
  }
  for (const text of [
    "ভিডিও বন্ধ করো",
    "close the second tab",
    "close calculator and open notepad",
    "বন্ধ করো",
  ])
    assert.equal(local(text, "auto", "win32"), undefined, text);
  assert.equal(local("close calculator", "auto", "darwin"), undefined);
});
test("only the window of that app is meant", () => {
  const titled = (title) => ({ title, program: "" });
  assert(belongs(titled("Calculator"), "calculator"));
  assert(belongs(titled("Alex (DM) - Acme - Slack"), "slack"));
  assert(belongs(titled("News - Google Chrome"), "chrome"));
  assert(belongs(titled("Downloads - File Explorer"), "files"));
  assert(!belongs(titled("Calculator - Google Chrome"), "calculator"));
  assert(!belongs(titled("Slack tips - Notepad"), "slack"));
});
test("the window closes itself, and a question it asks is reported", async () => {
  const run = async (name, after) => {
    const closed = [];
    const open = new Set(["a", "b"]);
    const system = {
      list: () => [
        { id: "a", title: "Calculator" },
        { id: "b", title: "Calculator" },
      ],
      active: () => "b",
      open: (id) => open.has(id),
      asking: () => after === "asks",
      close: (id) => {
        closed.push(id);
        if (after === "closes") open.delete(id);
      },
    };
    return [await closeWindow(name, { system }), ...closed];
  };
  assert.deepEqual(await run("calculator", "closes"), ["closed", "a"]);
  assert.deepEqual(await run("current", "closes"), ["closed", "b"]);
  assert.deepEqual(await run("calculator", "asks"), ["asking", "a"]);
  assert.deepEqual(await run("slack", "closes"), ["missing"]);
});
test(
  "Alt+F4 closes the window in front",
  { skip: process.platform !== "win32" },
  () => {
    const [step] = validate([
      { action: "press", text: "alt+f4", effect: "none" },
    ]);
    assert.deepEqual([step.action, step.text], ["close", "current"]);
  },
);

test("only a request to close something closes an app it didn't open", () => {
  for (const said of ["close slack", "পেইন্ট বন্ধ করে দাও", "quit paint please"])
    assert(mayClose(said, "Paint"), said);
  assert(!mayClose("ক্লকে ৭ মিনিটের টাইমার যোগ করো", "Paint"));
  assert(!mayClose("add a 7 minute timer", "current"));
  assert(mayClose("check the size in paint", "Paint", ["paint"]));
});

test("Antigravity is known by its Bangla spellings and closes by itself", () => {
  setApps([]);
  for (const said of [
    "এন্টিগ্র্যাভিটি বন্ধ করো",
    "অ্যান্টিগ্র্যাভিটি বন্ধ করো",
    "এন্টি-ক্যাভিটি বন্ধ করো",
    "অ্যান্টিক্যাভিটি বন্ধ করো",
    "এন্টিগ্র্যাভিটিটা বন্ধ করে দাও",
  ]) {
    const step = local(said, "auto", "win32");
    assert.deepEqual(
      [step?.action, step?.text],
      ["close", "antigravity"],
      said,
    );
  }
  const titled = (title) => ({ title, program: "" });
  assert(belongs(titled("ishara - Antigravity"), "antigravity"));
  assert(!belongs(titled("ishara - Visual Studio Code"), "antigravity"));
});

test("a close request for another app never closes the window in front", async () => {
  const run = async (said, title = "app.js - ishara - Visual Studio Code") => {
    const closed = [];
    const open = new Set(["code"]);
    const system = {
      list: () => [{ id: "code", title }],
      active: () => "code",
      open: (id) => open.has(id),
      asking: () => false,
      close: (id) => {
        closed.push(id);
        open.delete(id);
      },
    };
    return [await closeWindow("current", { system, request: said }), ...closed];
  };
  for (const said of [
    "এখন এন্টি-ক্যাভিটিটাকে বন্ধ মানে কেটে দাও, ক্লোজ করে দাও অ্যাপসটা",
    "close the antigravity window",
    "close antigravity",
  ])
    assert.deepEqual(await run(said), ["unsure"], said);
  for (const said of [
    "close this window",
    "close it",
    "close",
    "বন্ধ করো",
    "এটা বন্ধ করো",
    "close visual studio code",
  ])
    assert.deepEqual(await run(said), ["closed", "code"], said);
  // Without a request (the person's own command) nothing changes.
  assert.equal((await run(undefined))[0], "closed");
});
