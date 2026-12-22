const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const test = require("node:test");
const { validate, local } = require("../app/commands");
const {
  findApp,
  openInstalled,
  setApps,
  windowsList,
} = require("../app/installed-apps");

const list = [
  { name: "Paint", id: "Microsoft.Paint_8wekyb3d8bbwe!App" },
  { name: "Foxit PDF Reader", id: "{A}\\Foxit\\FoxitPDFReader.exe" },
  { name: "Microsoft To Do", id: "Microsoft.Todos_8wekyb3d8bbwe!App" },
  { name: "GitHub Desktop", id: "com.squirrel.GitHubDesktop" },
  { name: "Git Bash", id: "git.bash" },
  { name: "Git GUI", id: "git.gui" },
  { name: "Uninstall Foxit PDF Reader", id: "x" },
  { name: "Node.js website", id: "https://nodejs.org/" },
  { name: "WinRAR help", id: "{A}\\WinRAR\\WinRAR.chm" },
];
test.beforeEach(() => setApps(list));
test.after(() => setApps([]));

test("an installed app opens by its name, its short name or its Bangla name", () => {
  assert.equal(findApp("paint").name, "Paint");
  assert.equal(findApp("পেইন্ট").name, "Paint");
  assert.equal(findApp("to do").name, "Microsoft To Do");
  assert.equal(findApp("foxit").name, "Foxit PDF Reader");
  assert.equal(findApp("foxit", true), undefined);
  assert.equal(findApp("git"), undefined);
  for (const text of ["", "uninstall foxit pdf reader", "node.js website"])
    assert.equal(findApp(text), undefined, text);
});

test("an AI may name any installed app, but no path or program file", () => {
  const [step] = validate([{ action: "open", text: "github desktop" }]);
  assert.equal(step.text, "GitHub Desktop");
  for (const text of ["cmd.exe /c dir", "C:\\x.exe", "git"])
    assert.throws(
      () => validate([{ action: "open", text }]),
      /Unsupported app/,
      text,
    );
});

test("a short request for an installed app needs no AI", () => {
  for (const text of [
    "open paint",
    "Open the Paint app.",
    "পেইন্ট খোলো",
    "paint kholo",
  ])
    assert.deepEqual(
      local(text, "auto", "win32"),
      { action: "open", text: "Paint" },
      text,
    );
  for (const text of ["open paint and draw a cat", "পেইন্ট খুলে বিড়াল আঁকো"])
    assert.equal(local(text, "auto", "win32"), undefined, text);
});

test("the app starts through Windows with its own ID and no shell", async () => {
  let call;
  const start = (...args) => {
    call = args;
    const child = new EventEmitter();
    child.unref = () => {};
    setImmediate(() => child.emit("spawn"));
    return child;
  };
  const options = { platform: "win32", env: { SystemRoot: "C:\\Windows" } };
  await openInstalled("Paint", { ...options, start });
  assert.equal(call[0], "C:\\Windows\\explorer.exe");
  assert.deepEqual(call[1], ["shell:AppsFolder\\" + list[0].id]);
  assert.equal(call[2].shell, false);
  await assert.rejects(openInstalled("nothing", options), /Unsupported app/);
});

test("reads the list Windows gives, also when it has one app", async () => {
  const one = async () => '{"Name":"Paint","AppID":"p"}';
  assert.deepEqual(await windowsList({}, one), [{ name: "Paint", id: "p" }]);
});

test("a request that names an app here stays out of the browser", () => {
  const { namedApp } = require("../app/installed-apps");
  setApps(
    ["Slack", "Google Chrome", "Photos", "Microsoft Teams"].map((name) => ({
      name,
      id: name,
    })),
  );
  for (const [text, name] of [
    ["open slack desktop app and send message to Alex", "Slack"],
    ["Slack খুলে Alex-কে Hello পাঠাও", "Slack"],
    ["স্ল্যাকে এহসানকে হ্যালো লেখো", "Slack"],
    ["message Sam on teams", "Microsoft Teams"],
    ["open the photos app", "Photos"],
    ["find photos of Dhaka", undefined],
    ["open chrome app", undefined],
    ["open slack.com", undefined],
    ["open Slack in the browser", undefined],
    ["ওয়েবে Slack খোলো", undefined],
    ["tell me the news", undefined],
  ])
    assert.equal(namedApp(text)?.name, name, text);
});
test("an app that only a later part needs doesn't hold the first part", () => {
  const { appToStart } = require("../app/installed-apps");
  setApps([{ name: "WhatsApp", id: "WhatsApp" }]);
  for (const text of [
    "Check my sales on Freemius, then send them to Cafe on WhatsApp",
    "ফ্রিমিয়াসে সেলস দেখো। তারপর হোয়াটসঅ্যাপে ক্যাফে গ্রুপে পাঠাও",
  ])
    assert.equal(appToStart(text), undefined, text);
  for (const text of [
    "Open WhatsApp, then write to Sam",
    "হোয়াটসঅ্যাপে ক্যাফে গ্রুপে পাঠাও: সেলস ভালো",
    "send it on WhatsApp",
  ])
    assert.equal(appToStart(text)?.name, "WhatsApp", text);
});
