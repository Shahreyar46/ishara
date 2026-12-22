const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { tmpdir } = require("node:os");
const { Journal } = require("../app/journal");
const {
  HEAD,
  TEST_TASKS,
  Times,
  line,
  plain,
  table,
  dataFolder,
} = require("../app/times");

const place = (t) => {
  const dir = fs.mkdtempSync(path.join(tmpdir(), "ishara-times-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return path.join(dir, "task-times.csv");
};
const at = Date.UTC(2026, 11, 19, 10, 0, 0);
const item = (over = {}) => ({
  text: "Open Chrome",
  at,
  firstAt: at + 1500,
  ended: at + 2000,
  state: "done",
  lane: "screen",
  brain: "claudecode haiku",
  replies: 2,
  ...over,
});

test("a finished request becomes one CSV line and the header is written once", (t) => {
  const file = place(t);
  const times = new Times({ file });
  times.record(item());
  times.record(item({ text: "scroll down", lane: "instant", brain: "" }));
  const lines = fs.readFileSync(file, "utf8").trimEnd().split("\n");
  assert.equal(lines.length, 3);
  assert.equal(lines[0] + "\n", HEAD);
  assert.ok(lines[1].startsWith("2026-12-19T10:00:00Z,"));
  assert.ok(
    lines[1].includes(
      ',claudecode haiku,screen,"Open Chrome",1.5,2.0,2,finished,',
    ),
    lines[1],
  );
  assert.ok(lines[2].includes(",none,instant,"), lines[2]);
  assert.equal(TEST_TASKS.length, 11);
  assert.equal(TEST_TASKS[0], "Open Notepad and type hello from Ishara");
});

test("the file name may be a function, and a stopped request has no first action", (t) => {
  const file = place(t);
  const times = new Times({ file: () => file });
  times.record(item({ state: "stopped", firstAt: undefined, ended: at + 300 }));
  const [, row] = fs.readFileSync(file, "utf8").trimEnd().split("\n");
  assert.ok(row.endsWith(',"Open Chrome",,0.3,2,stopped,,'), row);
});

test("a request that went wrong keeps the reason shown, so it can be sent", () => {
  const wrong = line(
    item({
      state: "problem",
      answer: 'That didn’t work. Voice couldn’t start, "now"\nTry again',
    }),
  );
  assert.ok(
    wrong.endsWith(
      ',problem,,"That didn’t work. Voice couldn’t start, ""now"" Try again"',
    ),
    wrong,
  );
  // A finished request's answer is the model's words. It stays out.
  assert.ok(
    line(item({ answer: "Here is your secret plan" })).endsWith(",finished,,"),
  );
  const long = line(item({ state: "problem", answer: "y".repeat(400) }));
  assert.ok(!long.includes("y".repeat(201)));
});

test("request text is safe for a spreadsheet", () => {
  assert.ok(line(item({ text: "=1+1" })).includes(`"'=1+1"`));
  assert.ok(line(item({ text: 'say "hi"\nnow' })).includes(`"say ""hi"" now"`));
  const long = line(item({ text: "x".repeat(300) }));
  assert.ok(long.includes(`"${"x".repeat(120)}"`));
  assert.ok(!long.includes("x".repeat(121)));
});

test("rows read back by header name even when columns move", (t) => {
  const file = place(t);
  fs.writeFileSync(
    file,
    "time (UTC),request,brain,lane,all (s),first action (s),replies,ended,correct\n" +
      '2026-12-19T10:00:00Z,"Scroll down",none,instant,0.3,0.3,0,finished,yes\n',
  );
  const [row] = new Times({ file }).rows();
  assert.deepEqual(row, {
    time: "2026-12-19T10:00:00Z",
    brain: "none",
    lane: "instant",
    request: "Scroll down",
    first: 0.3,
    all: 0.3,
    replies: 0,
    ended: "finished",
    correct: true,
  });
  assert.deepEqual(new Times({ file: file + ".missing" }).rows(), []);
});

test("medians use finished rows only", () => {
  const row = (all, ended = "finished", first = all) => ({
    time: "2026-12-19T10:00:00Z",
    brain: "none",
    lane: "instant",
    request: "Scroll down",
    first,
    all,
    replies: 0,
    ended,
    correct: null,
  });
  const text = table([row(0.3), row(0.5), row(0.1, "stopped")]);
  assert.match(
    text,
    /\| 7 \| none \| instant \| 3 \(2 finished\) \| 0\.4 \| 0\.4 \| 0 \|/,
  );
  assert.match(text, /## All requests/);
  assert.match(text, /\| instant \| 3 \(2 finished\) \| 0\.4 \| 0\.4 \|/);
});

test("a change since a day is named", () => {
  const row = (time, all) => ({
    time,
    brain: "claudecode haiku",
    lane: "screen",
    request: "Open youtube.com",
    first: all,
    all,
    replies: 1,
    ended: "finished",
    correct: null,
  });
  const text = table(
    [row("2026-12-18T10:00:00Z", 4.0), row("2026-12-19T10:00:00Z", 2.0)],
    { since: "2026-12-19" },
  );
  assert.match(
    text,
    /\| 2 \| claudecode haiku \| screen \| 1 \(1 finished\) \| 2\.0 \| 4\.0 → 2\.0 \| 1 \| faster \|/,
  );
});

test("plain words drop the wake word", () => {
  assert.equal(plain("Hey Ishara, open Notepad!"), "open notepad");
  assert.equal(plain("ইশারা স্ক্রল ডাউন"), "স্ক্রল ডাউন");
  assert.equal(plain("  Scroll   down. "), "scroll down");
});

test("the data folder follows the platform", () => {
  assert.equal(dataFolder({ ISHARA_DATA: "/x" }, "linux"), "/x");
  assert.equal(
    dataFolder({ APPDATA: "C:\\Users\\a\\AppData\\Roaming" }, "win32"),
    path.win32.join("C:\\Users\\a\\AppData\\Roaming", "Ishara"),
  );
  assert.equal(
    dataFolder({ HOME: "/Users/a" }, "darwin"),
    path.posix.join("/Users/a", "Library", "Application Support", "Ishara"),
  );
  assert.equal(
    dataFolder({ HOME: "/home/a" }, "linux"),
    path.posix.join("/home/a", ".config", "Ishara"),
  );
  assert.equal(
    dataFolder({ HOME: "/home/a", XDG_CONFIG_HOME: "/cfg" }, "linux"),
    path.posix.join("/cfg", "Ishara"),
  );
});

test("a journal with a times log writes one row per request", (t) => {
  const file = place(t);
  const times = new Times({ file });
  let time = at;
  const journal = new Journal({
    now: () => time,
    ended: (i) => times.record(i),
  });
  journal.begin("scroll down", { lane: "instant" });
  time += 200;
  journal.acted();
  time += 100;
  journal.event("end", { kind: "done", text: "Done" });
  journal.begin("open chrome", { lane: "instant" });
  journal.event("reset");
  const lines = fs.readFileSync(file, "utf8").trimEnd().split("\n");
  assert.equal(lines.length, 3);
  assert.ok(
    lines[1].includes(',none,instant,"scroll down",0.2,0.3,0,finished,'),
  );
  assert.ok(lines[2].includes(',none,instant,"open chrome",,0.0,0,stopped,'));
});
