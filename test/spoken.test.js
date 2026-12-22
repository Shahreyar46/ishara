// What the instant lane understands without an AI. The wording and the
// matching rules follow Mikuda (MIT), src/instant/words.rs.
const test = require("node:test");
const assert = require("node:assert/strict");
const { local, said, validate } = require("../app/commands");
const { setApps } = require("../app/installed-apps");
const { distance, closest, unspell, bare, bareName } = require("../app/spoken");
const { arrangeWindow, closeWindow } = require("../app/close-window");

setApps(
  [
    "Calculator",
    "Notepad",
    "Figma",
    "Slack",
    "Visual Studio Code",
    "Spotify",
    "Microsoft Excel",
    "Paint",
    "Google Chrome",
  ].map((name) => ({ name, id: name })),
);
const tr = (text, values = {}) =>
  text.replace(/\{(\w+)\}/g, (_, key) => values[key]);
const win = (input) => local(input, "en", "win32");
const press = (text, times) => ({
  action: "press",
  text,
  ...(times ? { times } : {}),
});

test("bare shortcuts said as words press the keys", () => {
  for (const [input, chord] of [
    ["copy", "primary+c"],
    ["Paste.", "primary+v"],
    ["cut", "primary+x"],
    ["undo", "primary+z"],
    ["undo that", "primary+z"],
    ["redo", "primary+y"],
    ["save", "primary+s"],
    ["save it", "primary+s"],
    ["select all", "primary+a"],
    ["close tab", "primary+w"],
    ["close the tab", "primary+w"],
    ["reopen tab", "primary+shift+t"],
    ["reopen closed tab", "primary+shift+t"],
    ["reopen the closed tab", "primary+shift+t"],
    ["new tab", "primary+t"],
    ["refresh", "f5"],
    ["reload", "f5"],
    ["refresh the page", "f5"],
    ["go back", "alt+left"],
    ["go forward", "alt+right"],
    ["zoom in", "primary+="],
    ["zoom out", "primary+-"],
    ["show desktop", "meta+d"],
    ["show the desktop", "meta+d"],
    ["minimize all", "meta+d"],
    ["minimize everything", "meta+d"],
    ["minimise all windows", "meta+d"],
    ["switch window", "alt+tab"],
    ["can you please copy", "primary+c"],
    ["paste for me", "primary+v"],
  ])
    assert.deepEqual(win(input), press(chord), input);
  for (const input of ["copy", "undo", "show desktop", "close tab"])
    validate([win(input)], true);
  // On a Mac the main key is Command and redo is Shift+Command+Z.
  assert.deepEqual(local("redo", "en", "darwin"), press("primary+shift+z"));
  assert.deepEqual(local("refresh", "en", "darwin"), press("primary+r"));
  assert.notEqual(local("show desktop", "en", "darwin")?.action, "press");
});

test("a sentence that only contains these words still goes to the AI", () => {
  for (const input of [
    "copy the paragraph about cats into a new doc",
    "save me some time by summarizing this",
    "what is open source",
    "paste it into the email and send it",
    "undo the last three changes",
    "close the second tab",
    "refresh my memory about the invoice",
    "cut the video at one minute",
    "save the file as report dot pdf",
    "run npm install",
    "run the tests",
    "start the meeting recording",
    "show me recipes with chicken",
    "i need help with my taxes",
    "i need a coffee",
    "switch to the previous tab if it is open",
    "minimize the volume of the music",
    "restore my backup from last week",
    "close all the things i opened today",
    "go back to the page about cats and copy the title",
    "launch the rocket",
    "zoom in on the second picture",
  ])
    assert.equal(win(input), undefined, input);
});

test("open verbs and polite wording", () => {
  const opens = (text) => ({ action: "open", text });
  for (const [input, name] of [
    ["launch calculator", "calculator"],
    ["start notepad", "notepad"],
    ["run notepad", "notepad"],
    ["switch to calculator", "calculator"],
    ["switched to calculator", "calculator"],
    ["bring up notepad", "notepad"],
    ["show me calculator", "calculator"],
    ["i need calculator", "calculator"],
    ["I need a calculator", "calculator"],
    ["can you open calculator for me", "calculator"],
    ["please open calculator now", "calculator"],
    ["open calculator again", "calculator"],
    ["Hey, could you please launch the calculator app", "calculator"],
    ["open calculator from the taskbar", "calculator"],
    ["open the calculator app from the bottom task bar", "calculator"],
    ["open Slack", "slack"],
    ["open the Visual Studio Code app", "vscode"],
  ])
    assert.deepEqual(win(input), opens(name), input);
  // “Switch to” brings an open one forward; it never asks for a new window.
  assert.equal(win("switch to notepad").fresh, undefined);
  validate([win("launch calculator")], true);
});

test("a spelled-out, misheard or short name still opens the app", () => {
  const opens = (text) => ({ action: "open", text });
  assert.equal(unspell("open f-i-g-m-a"), "open figma");
  assert.equal(unspell("a-b c-d"), "a-b c-d");
  assert.deepEqual(win("open F-I-G-M-A"), opens("Figma"));
  // How Whisper has been heard to spell Figma.
  for (const input of ["open fema", "open female", "open sigma", "open fig ma"])
    assert.deepEqual(win(input), opens("Figma"), input);
  assert.deepEqual(win("open calc"), opens("calculator"));
  assert.deepEqual(win("open vs code"), opens("vscode"));
  // One or two letters wrong, and only one app is near.
  assert.deepEqual(win("open calculater"), opens("calculator"));
  assert.deepEqual(win("open notepadd"), opens("notepad"));
  assert.deepEqual(win("launch spotifi"), opens("spotify"));
  assert.deepEqual(win("open microsoft excell"), opens("excel"));
  // Too far, too short, or a file name: nothing is guessed.
  for (const input of [
    "open zzzzzz",
    "open cal",
    "open report.pdf",
    "open xyz",
  ])
    assert.notEqual(win(input)?.action, "open", input);
  // “run”, “show” and “i need” only take an exact name.
  assert.equal(win("run calculater"), undefined);
  assert.equal(win("show me calculater"), undefined);
});

test("the matching helpers", () => {
  assert.equal(distance("kitten", "sitting"), 3);
  assert.equal(distance("abc", "abc"), 0);
  const names = ["calculator", "notepad", "notes app"];
  assert.equal(closest("calculater", names), "calculator");
  assert.equal(closest("notepaad", names), "notepad");
  assert.equal(closest("zzzz", names), undefined);
  assert.equal(closest("cal", names), undefined, "too short");
  // Two as near as each other is no answer.
  assert.equal(closest("paink", ["paint", "paine"]), undefined);
  assert.equal(bare("please open figma now"), "open figma");
  assert.equal(bare("hey can you open figma for me please"), "open figma");
  assert.equal(bareName("the figma app from the bottom task bar"), "figma");
  assert.equal(bareName("up my notepad window"), "notepad");
});

test("window commands name the window, or the one in front", () => {
  assert.deepEqual(win("minimize"), {
    action: "window",
    op: "minimize",
    text: "current",
  });
  for (const input of [
    "minimize it",
    "minimise this",
    "minimize the window",
    "minimize this window",
  ])
    assert.deepEqual(
      win(input),
      { action: "window", op: "minimize", text: "current" },
      input,
    );
  assert.deepEqual(win("maximize it"), {
    action: "window",
    op: "maximize",
    text: "current",
  });
  assert.deepEqual(win("restore"), {
    action: "window",
    op: "restore",
    text: "current",
  });
  assert.deepEqual(win("minimize slack"), {
    action: "window",
    op: "minimize",
    text: "slack",
  });
  assert.deepEqual(win("please maximize the calculator window"), {
    action: "window",
    op: "maximize",
    text: "calculator",
  });
  assert.deepEqual(win("restore notepad"), {
    action: "window",
    op: "restore",
    text: "notepad",
  });
  // A name that is not an app is left to the AI, and nothing else of this
  // kind is understood off Windows.
  assert.equal(win("minimize the sound"), undefined);
  assert.equal(local("minimize it", "en", "darwin"), undefined);
  assert.deepEqual(validate([win("minimize it")], true)[0].op, "minimize");
  // Only a person’s own words may do this, never a model.
  assert.throws(() => validate([win("minimize it")]), /Unsupported action/);
  assert.throws(() =>
    validate([{ action: "window", op: "format", text: "current" }], true),
  );
});

test("close it closes the page in a browser, else the front window", () => {
  for (const input of ["close it", "close this", "close that"])
    assert.deepEqual(
      win(input),
      { action: "close", text: "current", page: true },
      input,
    );
  assert.deepEqual(win("close this window"), {
    action: "close",
    text: "current",
  });
  assert.deepEqual(win("close the window"), {
    action: "close",
    text: "current",
  });
  // A name still closes that app, as it did.
  assert.deepEqual(win("close calculator"), {
    action: "close",
    text: "calculator",
  });
  assert.deepEqual(win("quit calculator"), {
    action: "close",
    text: "calculator",
  });
  // Only on an exact name does one close all of an app’s windows.
  assert.deepEqual(win("close all notepad windows"), {
    action: "close",
    text: "notepad",
    all: true,
  });
  assert.deepEqual(win("quit all slack windows"), {
    action: "close",
    text: "slack",
    all: true,
  });
  for (const input of [
    "close all notepadd windows",
    "close all windows",
    "close all the things",
    "close all file explorer windows",
  ])
    assert.equal(win(input)?.all, undefined, input);
  if (process.platform === "win32") {
    assert.equal(validate([win("close it")], true)[0].page, true);
    assert.equal(
      validate([win("close all notepad windows")], true)[0].all,
      true,
    );
    // A model can neither close a page nor every window of an app.
    const [model] = validate([{ action: "close", text: "notepad", all: true }]);
    assert.equal(model.all, undefined);
  }
});

test("what is open is answered in words", () => {
  for (const input of [
    "what is open",
    "what's open",
    "What’s open?",
    "what apps are open",
    "which apps are open",
    "what windows are open",
    "what is running",
  ])
    assert.deepEqual(win(input), { action: "window", op: "list" }, input);
  assert.equal(win("what is open source"), undefined);
  assert.equal(win("what is open in the second column"), undefined);
});

test("volume and media keys", () => {
  assert.deepEqual(win("volume up"), press("volumeup", 5));
  assert.deepEqual(win("turn the volume down"), press("volumedown", 5));
  assert.deepEqual(win("mute"), press("volumemute"));
  assert.deepEqual(win("unmute"), press("volumemute"));
  assert.deepEqual(win("next song"), press("medianext"));
  assert.deepEqual(win("skip this track"), press("medianext"));
  assert.deepEqual(win("previous track"), press("mediaprev"));
  assert.deepEqual(win("play music"), press("mediaplay"));
  assert.deepEqual(win("pause the music"), press("mediaplay"));
  assert.deepEqual(win("stop music"), press("mediastop"));
  if (process.platform === "win32")
    for (const input of ["volume up", "mute", "next song", "stop the music"])
      validate([win(input)], true);
  // Windows only; the other desktops have no such key in the driver.
  assert.equal(local("volume up", "en", "darwin"), undefined);
  assert.equal(local("volume up", "en", "linux"), undefined);
  for (const input of [
    "turn up the heat",
    "mute the microphone in the call",
    "play the next song by queen",
    "stop the music video at the end",
    "pause",
  ])
    assert.equal(win(input), undefined, input);
});

test("every one of them says what it did", () => {
  const says = (input) => said(win(input), tr);
  for (const [input, reply] of [
    ["copy", "Copied"],
    ["paste", "Pasted"],
    ["cut", "Cut"],
    ["undo", "Undone"],
    ["redo", "Redone"],
    ["save", "Saved"],
    ["select all", "Selected all"],
    ["close tab", "Closed the tab"],
    ["reopen tab", "Reopened the tab"],
    ["new tab", "Opened a new tab"],
    ["refresh", "Refreshed"],
    ["go back", "Went back"],
    ["go forward", "Went forward"],
    ["zoom in", "Zoomed in"],
    ["zoom out", "Zoomed out"],
    ["show desktop", "Showed the desktop"],
    ["switch window", "Switched window"],
    ["minimize slack", "Minimized Slack"],
    ["minimize it", "Minimized the window"],
    ["maximize notepad", "Maximized Notepad"],
    ["restore it", "Restored the window"],
    ["close it", "Closed it"],
    ["close all notepad windows", "Closed all Notepad windows"],
    ["volume up", "Volume up"],
    ["volume down", "Volume down"],
    ["mute", "Toggled mute"],
    ["next song", "Next track"],
    ["previous track", "Previous track"],
    ["play music", "Played or paused"],
    ["stop music", "Stopped the music"],
    ["launch calculator", "Opened Calculator"],
  ])
    assert.equal(says(input), reply, input);
  // A key that has no friendly name keeps the old reply.
  assert.equal(said(press("ctrl+s"), tr), "Pressed Ctrl+S");
});

test("every new sentence is translated", () => {
  const { translate } = require("../app/i18n");
  for (const text of [
    "Copied",
    "Pasted",
    "Cut",
    "Undone",
    "Redone",
    "Saved",
    "Selected all",
    "Closed the tab",
    "Reopened the tab",
    "Opened a new tab",
    "Refreshed",
    "Went back",
    "Went forward",
    "Zoomed in",
    "Zoomed out",
    "Showed the desktop",
    "Switched window",
    "Minimized {name}",
    "Maximized {name}",
    "Restored {name}",
    "Minimized the window",
    "Maximized the window",
    "Restored the window",
    "Closed it",
    "Closed all {name} windows",
    "Volume up",
    "Volume down",
    "Toggled mute",
    "Next track",
    "Previous track",
    "Played or paused",
    "Stopped the music",
    "You have {names} open",
    "Nothing is open",
    "No window is in front.",
    "More than one {name} window is open, so nothing was changed.",
  ])
    for (const locale of ["ko", "zh-Hans", "zh-Hant", "bn"])
      assert.notEqual(
        translate(locale, text, { name: "X", names: "X" }),
        text,
        locale + ": " + text,
      );
});

function fake(windows, front) {
  const log = [];
  return {
    log,
    list: () => windows.map((w) => ({ ...w })),
    active: () => front,
    same: (a, b) => a === b,
    arrange: (id, op) => log.push([id, op]),
    close(id) {
      log.push([id, "close"]);
      const at = windows.findIndex((w) => w.id === id);
      if (at >= 0) windows.splice(at, 1);
    },
    open: (id) => windows.some((w) => w.id === id),
    asking: () => false,
  };
}
const quick = { pause: async () => {} };

test("a window is arranged only when it is one exact window, checked again", async () => {
  const windows = [
    { id: 1, title: "Inbox - Slack" },
    { id: 2, title: "Untitled - Notepad" },
    { id: 3, title: "a.txt - Notepad" },
  ];
  const system = fake(windows, 1);
  assert.equal(
    await arrangeWindow("minimize", "current", { system, ...quick }),
    "done",
  );
  assert.equal(
    await arrangeWindow("maximize", "slack", { system, ...quick }),
    "done",
  );
  assert.deepEqual(system.log, [
    [1, "minimize"],
    [1, "maximize"],
  ]);
  // Two windows of the app: nothing is changed.
  assert.equal(
    await arrangeWindow("minimize", "notepad", { system, ...quick }),
    "ambiguous",
  );
  assert.equal(
    await arrangeWindow("minimize", "figma", { system, ...quick }),
    "missing",
  );
  assert.equal(system.log.length, 2);
  // Nothing in front, or the person switched while it waited.
  assert.equal(
    await arrangeWindow("minimize", "current", {
      system: fake(windows, 99),
      ...quick,
    }),
    "none",
  );
  let front = 1;
  const moving = { ...fake(windows, 1), active: () => front };
  const result = await arrangeWindow("minimize", "current", {
    system: moving,
    pause: async () => (front = 2),
  });
  assert.equal(result, "changed");
  assert.equal(moving.log.length, 0);
});

test("close all closes every window of an exact name, one at a time", async () => {
  const windows = [
    { id: 1, title: "Untitled - Notepad" },
    { id: 2, title: "a.txt - Notepad" },
    { id: 3, title: "Inbox - Slack" },
  ];
  const system = fake(windows, 1);
  assert.equal(
    await closeWindow("notepad", { system, all: true, ...quick }),
    "closed",
  );
  assert.deepEqual(
    windows.map((w) => w.id),
    [3],
  );
  assert.equal(
    await closeWindow("notepad", { system, all: true, ...quick }),
    "missing",
  );
  // An app that asks about unsaved work is left alone and reported.
  const asking = fake([{ id: 7, title: "Notepad" }], 7);
  asking.close = () => {};
  asking.asking = () => true;
  assert.equal(
    await closeWindow("notepad", { system: asking, all: true, ...quick }),
    "asking",
  );
});

test("the open programs are listed once each, by their own names", () => {
  const { openNames } = require("../app/window-names");
  assert.deepEqual(
    openNames([
      { title: "Inbox - Gmail - Google Chrome", program: "chrome" },
      { title: "Docs - Google Chrome", program: "chrome" },
      { title: "Downloads", program: "explorer" },
      { title: "Calculator", program: "ApplicationFrameHost" },
      { title: "Alex (DM) - Acme - Slack", program: "slack" },
      { title: "Page - Microsoft Edge", program: "msedge" },
    ]),
    ["Chrome", "File Explorer", "Calculator", "Slack", "Edge"],
  );
  assert.deepEqual(openNames([]), []);
  assert.equal(
    openNames(
      Array.from({ length: 30 }, (_, i) => ({ title: "x", program: "p" + i })),
    ).length,
    12,
  );
});

test("a name with marks in it is never guessed at", () => {
  for (const input of ["open whatsapp:", "open spotify/x", "open notepad.exe"])
    assert.notEqual(win(input)?.action, "open", input);
});
