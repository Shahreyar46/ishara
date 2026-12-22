const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { tmpdir } = require("node:os");
const { parse, Timers } = require("../app/timers");
const { translate } = require("../app/i18n");

const folder = (t) => {
  const dir = fs.mkdtempSync(path.join(tmpdir(), "ishara-timers-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return path.join(dir, "timers.json");
};
const tr = (bn) => (text, values) => translate(bn ? "bn" : "en", text, values);
// 3:00 PM on 19 December 2026, this computer's own clock.
const three = new Date(2026, 11, 19, 15, 0, 0).getTime();
const make = (t, file = folder(t), start = three) => {
  t.mock.timers.enable({ apis: ["Date"], now: start });
  return { file, timers: new Timers({ file, tr }) };
};
const minute = 60000;

test("English timers and reminders are read", () => {
  for (const [said, ms] of [
    ["set a timer for 10 minutes", 10 * minute],
    ["Set a timer for ten minutes.", 10 * minute],
    ["timer 5 min", 5 * minute],
    ["10 minute timer", 10 * minute],
    ["set a 25 minute timer", 25 * minute],
    ["please set a timer for 1 hour and 30 minutes", 90 * minute],
    ["start a timer for half an hour", 30 * minute],
    ["timer for 90 seconds", 90000],
    ["timer for twenty five minutes", 25 * minute],
  ])
    assert.deepEqual(
      { ms: parse(said)?.ms, kind: parse(said)?.kind },
      { ms, kind: "set" },
      said,
    );
  assert.deepEqual(parse("remind me in 20 minutes to call Rafi"), {
    kind: "set",
    ms: 20 * minute,
    about: "call Rafi",
    bn: false,
  });
  assert.equal(parse("remind me to drink water in 2 hours").ms, 120 * minute);
  assert.equal(
    parse("remind me to drink water in 2 hours").about,
    "drink water",
  );
  const at = parse("remind me at 5 pm to stretch");
  assert.deepEqual(
    { kind: at.kind, hour: at.hour, minute: at.minute, about: at.about },
    { kind: "at", hour: 17, minute: 0, about: "stretch" },
  );
  const half = parse("remind me at 5:30 pm to stretch");
  assert.deepEqual([half.hour, half.minute], [17, 30]);
  assert.equal(parse("remind me tomorrow at 9 am to pay rent").tomorrow, true);
  assert.equal(parse("how much time is left").kind, "left");
  assert.equal(parse("how long is left?").kind, "left");
  assert.equal(parse("cancel the timer").kind, "cancel");
  assert.equal(parse("cancel the reminder").what, "reminder");
  assert.equal(parse("cancel the timer").what, "timer");
});

test("Bangla timers and reminders are read", () => {
  const set = parse("১০ মিনিটের টাইমার দাও");
  assert.deepEqual([set.kind, set.ms, set.bn], ["set", 10 * minute, true]);
  assert.equal(parse("টাইমার ২ ঘণ্টা").ms, 120 * minute);
  assert.equal(parse("আধা ঘণ্টার টাইমার দাও").ms, 30 * minute);
  const later = parse("৫ মিনিট পরে মনে করিয়ে দিও");
  assert.deepEqual(
    [later.kind, later.ms, later.about],
    ["set", 5 * minute, ""],
  );
  const call = parse("১০ মিনিট পরে মনে করিয়ে দিও চা খেতে");
  assert.deepEqual([call.ms, call.about], [10 * minute, "চা খেতে"]);
  const tea = parse("বিকেল ৫টায় মনে করিয়ে দিও চা খেতে");
  assert.deepEqual(
    [tea.kind, tea.hour, tea.minute, tea.about, tea.bn],
    ["at", 17, 0, "চা খেতে", true],
  );
  assert.equal(parse("টাইমার বাতিল করো").kind, "cancel");
  assert.equal(parse("কত সময় বাকি").kind, "left");
  assert.equal(parse("আর কত সময় বাকি?").kind, "left");
});

test("other requests are not timers", () => {
  for (const said of [
    "open calculator",
    "what is a timer",
    "set a timer",
    "set a timer for later",
    "remind me",
    "every day at 8 remind me to stretch",
    "টাইমার",
    "",
  ])
    assert.equal(parse(said), null, said);
});

test("a timer is set, saved, and rings once when due", (t) => {
  const { file, timers } = make(t);
  assert.equal(
    timers.ask("set a timer for 10 minutes"),
    "Timer set for 10 minutes",
  );
  assert.deepEqual(timers.due(), []);
  const saved = JSON.parse(fs.readFileSync(file, "utf8"));
  assert.equal(saved.timers.length, 1);
  assert.equal(saved.timers[0].due, three + 10 * minute);
  if (process.platform !== "win32")
    assert.equal(fs.statSync(file).mode & 0o777, 0o600);
  t.mock.timers.setTime(three + 10 * minute + 500);
  assert.deepEqual(timers.due(), [
    { text: "Your 10 minutes timer is done", bn: false },
  ]);
  assert.deepEqual(timers.due(), []);
  assert.deepEqual(JSON.parse(fs.readFileSync(file, "utf8")).timers, []);
});

test("replies, in English and in Bangla", (t) => {
  const { timers } = make(t);
  assert.equal(
    timers.ask("remind me in 20 minutes to call Rafi"),
    "I’ll remind you in 20 minutes to call Rafi",
  );
  assert.equal(
    timers.ask("remind me at 5 pm to stretch"),
    "I’ll remind you at 5:00 PM to stretch",
  );
  assert.equal(
    timers.ask("১০ মিনিটের টাইমার দাও"),
    "১০ মিনিট-এর টাইমার সেট করেছি",
  );
  assert.match(
    timers.ask("বিকেল ৫টায় মনে করিয়ে দিও চা খেতে"),
    /বিকেল ৫:০০.*মনে করিয়ে দেব.*চা খেতে/,
  );
  assert.equal(timers.ask("open calculator"), null);
});

test("a time of day without am or pm is the next one that comes", (t) => {
  const { file, timers } = make(t);
  // 3 PM now: 5 is 5 PM today, and 2 is 2 AM tomorrow.
  assert.equal(
    timers.ask("remind me at 5 to stretch"),
    "I’ll remind you at 5:00 PM to stretch",
  );
  assert.match(timers.ask("remind me at 2 to sleep"), /2:00 AM tomorrow/);
  const [five, two] = JSON.parse(fs.readFileSync(file, "utf8")).timers;
  assert.equal(five.due, new Date(2026, 11, 19, 17).getTime());
  assert.equal(two.due, new Date(2026, 11, 20, 2).getTime());
});

test("time left and cancelling", (t) => {
  const { timers } = make(t);
  assert.equal(timers.ask("how much time is left"), "There is no timer.");
  assert.equal(timers.ask("cancel the timer"), "There is no timer.");
  timers.ask("set a timer for 10 minutes");
  t.mock.timers.setTime(three + 3 * minute + 30000);
  assert.equal(
    timers.ask("how much time is left"),
    "6 minutes 30 seconds left",
  );
  assert.equal(timers.ask("কত সময় বাকি"), "৬ মিনিট ৩০ সেকেন্ড বাকি");
  timers.ask("set a timer for 20 minutes");
  assert.match(
    timers.ask("how much time is left"),
    /6 minutes 30 seconds left on the next of 2/,
  );
  assert.equal(timers.ask("cancel the timer"), "Cancelled 2 timers.");
  assert.equal(timers.ask("cancel the timer"), "There is no timer.");
  timers.ask("set a timer for 5 minutes");
  assert.equal(timers.ask("টাইমার বাতিল করো"), "টাইমার বাতিল করেছি।");
  assert.deepEqual(timers.due(), []);
});

test("a timer that came due while closed is told once at the next start", (t) => {
  const { file, timers } = make(t);
  timers.ask("remind me in 20 minutes to call Rafi");
  timers.ask("১০ মিনিটের টাইমার দাও");
  // Ishara is closed for two hours.
  t.mock.timers.setTime(three + 120 * minute);
  const next = new Timers({ file, tr });
  const rung = next.due();
  assert.equal(rung.length, 2);
  assert.match(rung[1].text, /^This was due at 3:20 PM\. Reminder: call Rafi$/);
  assert.equal(rung[0].bn, true);
  assert.match(rung[0].text, /৩:১০/);
  assert.deepEqual(next.due(), []);
  assert.deepEqual(new Timers({ file, tr }).due(), []);
});

test("one still waiting at the next start keeps waiting", (t) => {
  const { file, timers } = make(t);
  timers.ask("set a timer for 1 hour");
  t.mock.timers.setTime(three + 10 * minute);
  const next = new Timers({ file, tr });
  assert.deepEqual(next.due(), []);
  assert.equal(next.ask("how much time is left"), "50 minutes left");
});

test("nonsense and too many are refused", (t) => {
  const { timers } = make(t);
  assert.equal(
    timers.ask("set a timer for 0 minutes"),
    "A timer can be from 1 second to 24 hours.",
  );
  assert.equal(
    timers.ask("set a timer for 25 hours"),
    "A timer can be from 1 second to 24 hours.",
  );
  assert.equal(
    timers.ask("set a timer for 99999999999999 hours"),
    "A timer can be from 1 second to 24 hours.",
  );
  assert.equal(
    timers.ask("set a timer for 24 hours"),
    "Timer set for 24 hours",
  );
  for (let i = 0; i < 19; i++) timers.ask(`set a timer for ${i + 1} minutes`);
  assert.equal(
    timers.ask("set a timer for 3 minutes"),
    "Too many timers are set. Cancel one first.",
  );
});

test("a damaged file is ignored, and what it holds is checked", (t) => {
  const file = folder(t);
  fs.writeFileSync(file, "{not json");
  const { timers } = make(t, file);
  assert.deepEqual(timers.due(), []);
  assert.equal(
    timers.ask("set a timer for 1 minute"),
    "Timer set for 1 minute",
  );
  const bad = [
    { due: "soon", about: "x" },
    { due: three + minute, about: 5 },
    null,
    { due: three + minute, about: "ok", timer: false },
  ];
  fs.writeFileSync(file, JSON.stringify({ timers: bad }));
  const loaded = new Timers({ file, tr });
  t.mock.timers.setTime(three + 2 * minute);
  assert.deepEqual(
    loaded.due().map((r) => r.text),
    ["Reminder: ok"],
  );
});
