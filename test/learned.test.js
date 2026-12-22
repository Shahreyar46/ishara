const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { Learned, alike } = require("../app/learned");

const clock = { id: "Time.exe", name: "Clock" };
const click = { action: "click", x: 1, y: 1 };
const tab = { role: "tab", name: "Timer" };
const add = { role: "button", name: "Add new timer" };
function make() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ishara-learned-"));
  const file = () => path.join(dir, "learned.json");
  return { file, store: new Learned({ file }) };
}
async function once(store, request, steps, done = true) {
  const task = {};
  const told = store.for(task, request);
  for (const [step, item, app = clock] of steps)
    store.step(task, request, step, { item, app });
  await store.end(done);
  return told;
}
const way = [
  [{ action: "open", text: "Clock" }],
  [click, tab],
  [click, add],
  [{ action: "type", text: "my private words" }],
];

test("a way that worked comes back for a similar request, also after a restart", async () => {
  const { file, store } = make();
  assert.equal(await once(store, "set a 7 minute timer in clock", way), "");
  const saved = fs.readFileSync(file(), "utf8");
  assert(!saved.includes("private words"));
  const again = new Learned({ file });
  await again.load();
  const told = again.for({}, "set a 12 minute timer in clock");
  assert.match(
    told,
    /Clock.*open Clock → click tab “Timer” → click button “Add new timer” → type the text/,
  );
  assert.equal(again.for({}, "play some music"), "");
  await again.forget();
  assert.equal(fs.readFileSync(file(), "utf8"), "[]");
});

test("nothing is learned where a label can be a person, a page or a command", async () => {
  const { store } = make();
  for (const id of ["chrome.exe", "WhatsApp.exe", "slack.exe", "cmd.exe"])
    await once(
      store,
      "do this job",
      way.map(([s, i]) => [s, i, { id, name: id }]),
    );
  await once(store, "empty it", [
    ...way,
    [click, { role: "button", name: "Delete" }],
  ]);
  await once(store, "type my password there", way);
  await once(store, "stopped halfway", way, false);
  // Clicks nobody can name say nothing useful the next time.
  await once(store, "draw it", [
    [{ action: "open", text: "X" }],
    [click],
    [click],
    [click],
  ]);
  assert.equal(store.routes.length, 0);
});

test("a way that stops working is dropped, and a shorter one wins", async () => {
  const { store } = make();
  await once(store, "start the stopwatch", way);
  await once(store, "start the stopwatch", way.slice(0, 2));
  assert.equal(store.routes.length, 1);
  assert.equal(store.routes[0].steps.length, 2);
  assert.match(await once(store, "start the stopwatch", [], false), /LAST/);
  await once(store, "start the stopwatch", [], false);
  assert.equal(store.routes.length, 0);
});

test("a wrong turn that was undone is left out", async () => {
  const { store } = make();
  await once(store, "draw a star", [
    [{ action: "open", text: "Paint" }],
    [click, { role: "switch", name: "Oval" }],
    [{ action: "press", text: "primary+z" }],
    [click, { role: "switch", name: "Star" }],
  ]);
  assert.deepEqual(store.routes[0].steps, [
    "open Paint",
    "click switch “Star”",
  ]);
});

test("similar means the same job, in Bangla too", () => {
  assert(
    alike("ক্লকে ৭ মিনিটের টাইমার বানাও", "ক্লকে ১২ মিনিটের টাইমার বানাও") > 0.9,
  );
  assert(alike("open paint and draw a cow", "close slack") < 0.2);
});
