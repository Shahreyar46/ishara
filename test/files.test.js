const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { Files, meant, opens } = require("../app/files");
const { AboutPc, readBrowsers } = require("../app/about-pc");
const { validate } = require("../app/commands");
const { finishes } = require("../app/codex");
const { firstApp } = require("../app/installed-apps");
const { claudeCode, chatElsewhere } = require("../app/habits");

const hour = 3600;
function folder(list) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ishara-files-"));
  for (const [name, age = 24] of list) {
    const file = path.join(dir, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, name);
    const at = Date.now() / 1000 - age * hour;
    fs.utimesSync(file, at, at);
  }
  return dir;
}
function make(dir, options = {}) {
  const asked = [];
  const trashed = [];
  const files = new Files({
    places: () => ({ downloads: dir }),
    ask: async (question) => {
      asked.push(question);
      return options.yes !== false;
    },
    trash: async (file) => trashed.push(file),
    open: async () => "",
    show: async () => {},
    log: () => path.join(dir, ".undo.json"),
    ...options,
  });
  return { files, asked, trashed };
}
const here = { place: "downloads" };

test("finds files by words and kind, newest first", async () => {
  const dir = folder([
    ["old trip.mp4", 90],
    ["deep/er/new trip.mov", 2],
    ["trip.txt", 1],
    ["node_modules/trip.mp4", 1],
    ["secret trip.mp4", 1],
  ]);
  const { files } = make(dir, { hidden: (name) => name.includes("secret") });
  await files.find({ text: "trip", kind: "video", ...here });
  assert.deepEqual(
    files.list.map((f) => path.basename(f.file)),
    ["new trip.mov", "old trip.mp4"],
  );
  assert.match(await files.find({ text: "zzz", ...here }), /No file matches/);
  await assert.rejects(files.find({ place: "moon" }), /Unknown place/);
});
test("words such as “my newest video” are a kind, not a name", () => {
  for (const [say, words, kind, sort] of [
    ["my newest video", [], "video"],
    ["আমার সবচেয়ে নতুন ভিডিও ফাইলটা", [], "video"],
    ["the biggest photo of Rahim", ["rahim"], "picture", "largest"],
    ["invoice march", ["invoice", "march"]],
  ])
    assert.deepEqual(meant(say), { words, kind, sort }, say);
  assert.deepEqual(meant("video plan", "document").words, ["video", "plan"]);
});
test("a file that could run something is only shown", async () => {
  const dir = folder([["setup.exe"], ["notes.txt"]]);
  const did = [];
  const { files } = make(dir, {
    open: async (f) => void did.push(["open", path.basename(f)]),
    show: async (f) => void did.push(["show", path.basename(f)]),
  });
  await files.find({ kind: "program", ...here });
  await files.openFile(1);
  await files.find({ text: "notes", ...here });
  await files.openFile(1);
  assert.deepEqual(did, [
    ["show", "setup.exe"],
    ["open", "notes.txt"],
  ]);
  for (const bad of ["a.bat", "a.ps1", "a.js", "a.lnk", "a.scr", "a"])
    assert.equal(opens(bad), false, bad);
  await assert.rejects(files.openFile(9), /No such number/);
});
test("tidying asks first, never overwrites and can be undone", async () => {
  const list = [
    ["a.jpg"],
    ["b.pdf"],
    ["app.lnk"],
    ["half.crdownload"],
    ["now.pdf", 0],
    ["Pictures/a.jpg"],
    ["odd.xyz"],
  ];
  const dir = folder(list);
  const no = make(dir, { yes: false });
  assert.match(await no.files.tidy("downloads"), /did not allow/);
  assert.ok(fs.existsSync(path.join(dir, "a.jpg")));
  const { files, asked } = make(dir);
  assert.match(await files.tidy("downloads"), /Moved 2 of 2/);
  assert.equal(asked[0].kind, "move");
  assert.equal(
    fs.readFileSync(path.join(dir, "Pictures/a (2).jpg"), "utf8"),
    "a.jpg",
  );
  assert.ok(fs.existsSync(path.join(dir, "Documents/b.pdf")));
  for (const stays of ["app.lnk", "half.crdownload", "now.pdf", "odd.xyz"])
    assert.ok(fs.existsSync(path.join(dir, stays)), stays);
  assert.match(await files.untidy(), /Put 2 files back/);
  for (const [name] of list)
    assert.ok(fs.existsSync(path.join(dir, name)), name);
  assert.equal(fs.existsSync(path.join(dir, "Documents")), false);
});
test("clearing asks, and keeps what a program still uses", async () => {
  const dir = folder([
    ["big.zip"],
    ["temp/old/a.bin", 100],
    ["temp/used/a.bin", 100],
    ["temp/used/b.bin", 0],
  ]);
  for (const name of ["old", "used"]) {
    const at = Date.now() / 1000 - 100 * hour;
    fs.utimesSync(path.join(dir, "temp", name), at, at);
  }
  // Pretend that four days went by, since a birth time can't be changed.
  const later = { now: () => Date.now() + 4 * 864e5 };
  const past = Date.now() / 1000 + 4 * 24 * hour;
  fs.utimesSync(path.join(dir, "temp/used/b.bin"), past, past);
  const { files, asked, trashed } = make(dir, later);
  files.list = [
    { what: "file", file: path.join(dir, "big.zip"), bytes: 7 },
    { what: "temp", file: path.join(dir, "temp"), bytes: 14, label: "Temp" },
  ];
  await files.clear([1, 2]);
  assert.equal(asked[0].forGood, true);
  assert.deepEqual(trashed, [path.join(dir, "big.zip")]);
  assert.equal(fs.existsSync(path.join(dir, "temp/old")), false);
  assert.equal(fs.existsSync(path.join(dir, "temp/used/a.bin")), true);
  const no = make(dir, { yes: false });
  no.files.list = [{ what: "file", file: "x", bytes: 1 }];
  assert.match(await no.files.clear([1]), /did not allow/);
  assert.deepEqual(no.trashed, []);
});
test("an AI learns only what fits the request", async () => {
  const pc = new AboutPc({
    apps: () => ["Clipchamp"],
    drives: async () => ["C: 5 GB free"],
    read: async () => [
      {
        browser: "Chrome",
        profile: "Work",
        account: "a@b.example",
        extensions: ["Dark"],
      },
    ],
  });
  await pc.learn();
  assert.equal(await pc.for("write a poem"), "");
  assert.match(await pc.for("জিমেইল খোলো"), /a@b\.example/);
  assert.doesNotMatch(await pc.for("কোন এক্সটেনশন আছে"), /a@b/);
  assert.match(await pc.for("আমার ভিডিও এডিটর খোলো"), /Clipchamp/);
  assert.match(await pc.for("C ড্রাইভে জায়গা কত"), /5 GB/);
});
test("browser profiles are read with the names of extensions", async () => {
  const home = folder([["x"]]);
  const root = path.join(home, "Google/Chrome/User Data");
  const at = path.join(root, "Default/Extensions", "a".repeat(32), "1.0");
  fs.mkdirSync(path.join(at, "_locales/en"), { recursive: true });
  fs.writeFileSync(
    path.join(root, "Local State"),
    JSON.stringify({
      profile: { info_cache: { Default: { name: "Me", user_name: "m@x" } } },
    }),
  );
  fs.writeFileSync(
    path.join(at, "manifest.json"),
    JSON.stringify({ name: "__MSG_appName__", default_locale: "en" }),
  );
  fs.writeFileSync(
    path.join(at, "_locales/en/messages.json"),
    JSON.stringify({ appname: { message: "Dark Reader" } }),
  );
  assert.deepEqual(await readBrowsers({ LOCALAPPDATA: home }), [
    {
      browser: "Chrome",
      profile: "Me",
      account: "m@x",
      extensions: ["Dark Reader"],
    },
  ]);
});
test("file steps are checked like the others", () => {
  const [step] = validate([
    { action: "find", kind: "nonsense", sort: "x", text: "a", effect: "none" },
  ]);
  assert.equal(step.kind, undefined);
  assert.deepEqual(step.numbers, []);
  assert.throws(() => validate([{ action: "clear", numbers: ["x"] }]));
});
test("an answer given beforehand counts only when every step worked", () => {
  const ok =
    "The screen changed. Check the result in the new image before continuing.";
  const open = { action: "open", text: "notepad", effect: "none" };
  const type = { action: "type", text: "a", effect: "none" };
  const given = { answer: " Done ", steps: [open, type] };
  assert.equal(finishes(given, ok + " " + ok), "Done");
  assert.equal(finishes(given, ok), "");
  assert.equal(finishes(given, ok + " " + ok + " skipped"), "");
  assert.equal(finishes({ steps: [open] }, ok), "");
  const send = { ...type, effect: "send" };
  assert.equal(finishes({ answer: "x", steps: [send] }, ok), "");
  const find = { action: "find", effect: "none" };
  assert.equal(finishes({ answer: "x", steps: [find] }, ok), "");
});
test("the app a request starts with is known before the AI answers", () => {
  const names = { notepad: "Notepad", ক্যালকুলেটর: "Calculator", slack: "Slack" };
  const lookup = (name) => names[name];
  const first = (text) => firstApp(text, lookup);
  assert.equal(first("Open Notepad and write three lines"), "Notepad");
  assert.equal(first("ক্যালকুলেটরে ৪৫০ আর ৩৭৫ যোগ করো"), "Calculator");
  assert.equal(first("ক্যালকুলেটর খুলে দেখাও"), "Calculator");
  assert.equal(first("ক্যালকুলেটর বন্ধ করে দাও এখনই"), undefined);
  assert.equal(first("notepad is an app, isn't it"), undefined);
  assert.equal(first("write about notepad"), undefined);
});
test("Claude Code gets a request only when it is named", () => {
  assert.equal(claudeCode("use Claude Code to tidy my desk"), "tidy my desk");
  assert.equal(claudeCode("ক্লড কোড দিয়ে করো: রিপোর্ট লেখো"), "রিপোর্ট লেখো");
  assert.equal(claudeCode("ask claude about tea"), "");
  assert.match(chatElsewhere("ask claude about tea"), /claude\.ai/);
});
