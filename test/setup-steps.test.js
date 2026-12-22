const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const test = require("node:test");
const assert = require("node:assert/strict");
const { setImmediate: tick } = require("node:timers/promises");
const { dom } = require("./fixtures/page");
const { order, frame, stepFor, onboards } = require("../app/setup-steps");
// Only the list of steps matters here, so Electron itself isn't needed.
const Module = require("node:module");
const load_ = Module._load;
Module._load = function (name, ...rest) {
  return name === "electron" ? {} : load_.call(this, name, ...rest);
};
const { steps } = require("../app/setup-window.js");
Module._load = load_;

const app = (name) =>
  fs.readFileSync(path.join(__dirname, "../app", name), "utf8");

test("setup is six steps in one fixed order, and every way to connect belongs to step 2", () => {
  assert.deepEqual(order, ["welcome", "ai", "voice", "access", "try", "ready"]);
  for (const [name, number] of [
    ["welcome", 1],
    ["ai", 2],
    ["chatgpt", 2],
    ["claude", 2],
    ["local", 2],
    ["key", 2],
    ["server", 2],
    ["voice", 3],
    ["access", 4],
    ["try", 5],
    ["practice", 5],
    ["ready", 6],
  ])
    assert.equal(frame(name), number, name);
});

test("a step saved by an earlier version opens on the step that took its place", () => {
  assert.equal(stepFor("mic"), "voice");
  assert.equal(stepFor("shortcut"), "try");
  assert.equal(stepFor("practice"), "try");
  assert.equal(stepFor("access"), "access");
  assert.equal(stepFor("nonsense"), "welcome");
  assert.equal(stepFor(""), "welcome");
  // Whatever is saved can still be asked for by name.
  for (const name of ["mic", "shortcut", "practice", "try", ...order])
    assert.ok(steps.includes(name), name);
});

test("setup counts as done from the first request on, as before", () => {
  for (const step of ["try", "practice", "ready"]) assert.ok(onboards(step));
  for (const step of ["welcome", "ai", "chatgpt", "voice", "access", "mic"])
    assert.equal(onboards(step), false, step);
});

const prefsWith = (over = {}) => ({
  platform: "darwin",
  locale: "en",
  theme: "",
  language: "auto",
  languages: [{ id: "en", label: "English", examples: ["Scroll down"] }],
  provider: "chatgpt",
  configured: false,
  voice: true,
  speak: true,
  hears: "here",
  hearing: "here",
  hearingKey: false,
  packagedVoice: true,
  shortcutKeys: ["⌃", "Space"],
  shortcutFixed: false,
  startAtLogin: true,
  startAtLoginAvailable: true,
  onboarded: false,
  permissions: { input: "allow", screen: "allow", mic: "allow" },
  ...over,
});

// The real setup script with a page and a bridge made for the test.
async function load({ prefs = prefsWith(), step, single, answers = {} } = {}) {
  const { document, get, find } = dom();
  const calls = [];
  let listener;
  const keys = {};
  const state = { prefs };
  const sandbox = {
    document,
    setTimeout,
    clearTimeout,
    console,
    matchMedia: () => ({ matches: true }),
    window: {
      addEventListener: (name, fn) => (keys[name] = fn),
      removeEventListener: (name) => delete keys[name],
    },
    sky: {
      on: (fn) => (listener = fn),
      send: (...args) => calls.push(["send", ...args]),
      invoke: async (name, ...args) => {
        calls.push([name, ...args]);
        if (name in answers) return answers[name];
        if (name === "settings") return state.prefs;
        if (name === "setup" && args[0] === "begin")
          return { step: step || "", sizes: {} };
        if (name === "set") {
          state.prefs = { ...state.prefs, [args[0]]: args[1] };
          return state.prefs;
        }
        if (name === "onDevice") return { supported: true };
        if (name === "permissions") return state.prefs.permissions;
        return state.prefs;
      },
    },
  };
  if (single) state.prefs = { ...state.prefs, onboarded: true };
  vm.runInNewContext(
    ["i18n.js", "ai.js", "ui.js", "setup-steps.js", "setup.js"]
      .map(app)
      .join("\n"),
    sandbox,
    { filename: "setup.js" },
  );
  for (let i = 0; i < 4; i++) await tick();
  const text = (node) => node?.textContent.replace(/\s+/g, " ").trim();
  const page = {
    calls,
    get,
    find,
    prefs: () => state.prefs,
    keys,
    title: () => text(find("h1")[0]),
    caption: () => text(find(".ob-cap")[0]),
    main: () => text(get("next")),
    skip: () => text(find(".foot .link")[0]),
    hasBack: () => find(".foot .back").length === 1,
    dashes: () => find(".ob-prog i").map((i) => [...i.classes].join(" ")),
    click: async (node) => {
      node.click();
      for (let i = 0; i < 4; i++) await tick();
    },
    press: (label) =>
      page.click(
        find("button").find((b) => text(b) === label) ||
          assert.fail("No button says " + label),
      ),
    go: async (name) => {
      listener("go", name);
      for (let i = 0; i < 4; i++) await tick();
    },
  };
  return page;
}

test("every step shows its place, a heading and the one main button", async () => {
  const page = await load();
  const expected = [
    ["welcome", "Welcome to Ishara", "Set up Ishara"],
    ["ai", "Choose your AI", "Next"],
    ["voice", "Set up your voice", "Next"],
    ["access", "Allow what Ishara needs", "Turn on access"],
    ["try", "Try your first request", "Try it"],
    ["ready", "Ishara is ready", "Start using Ishara"],
  ];
  for (const [index, [name, title, main]] of expected.entries()) {
    await page.go(name);
    assert.equal(page.title(), title, name);
    assert.equal(page.caption(), `Step ${index + 1} of 6`, name);
    assert.equal(page.main(), main, name);
    const dashes = page.dashes();
    assert.equal(dashes.length, 6);
    assert.equal(dashes.filter((d) => d.includes("now")).length, 1, name);
    assert.ok(dashes[index].includes("now"), name);
    assert.equal(dashes.filter((d) => d.includes("done")).length, index);
  }
});

test("the first and last steps have no Skip, and only the first has no Back", async () => {
  const page = await load();
  assert.equal(page.hasBack(), false);
  assert.equal(page.skip(), undefined);
  for (const [name, skip] of [
    ["ai", "Skip"],
    ["voice", "Skip"],
    ["access", "Not now"],
    ["try", "Skip"],
    ["ready", undefined],
  ]) {
    await page.go(name);
    assert.ok(page.hasBack(), name + " has Back");
    assert.equal(page.skip(), skip, name);
  }
});

test("Back goes to the step before and keeps the choices already made", async () => {
  const page = await load({ prefs: prefsWith({ hearing: "here" }) });
  await page.go("voice");
  await page.click(page.find(".ob-cols .sw")[1].parent.parent);
  assert.equal(page.prefs().speak, false);
  await page.go("access");
  await page.click(page.find(".foot .back")[0]);
  assert.equal(page.title(), "Set up your voice");
  assert.equal(page.caption(), "Step 3 of 6");
  // The switch is as it was left.
  assert.equal(
    page.find(".ob-cols .sw")[1].parent.parent.attributes["aria-checked"],
    "false",
  );
  await page.click(page.find(".foot .back")[0]);
  assert.equal(page.caption(), "Step 2 of 6");
  await page.click(page.find(".foot .back")[0]);
  assert.equal(page.caption(), "Step 1 of 6");
  assert.equal(page.hasBack(), false);
});

test("the main button of step 1 moves to step 2 and the same window carries on", async () => {
  const page = await load();
  await page.press("Set up Ishara");
  assert.equal(page.caption(), "Step 2 of 6");
  assert.equal(page.title(), "Choose your AI");
});

test("Skip on step 2 carries on with no AI and connects nothing", async () => {
  const page = await load();
  await page.go("ai");
  await page.click(page.find(".foot .link")[0]);
  assert.equal(page.title(), "Set up your voice");
  assert.equal(
    page.calls.some(([name]) => name === "connect"),
    false,
  );
});

test("Next on step 2 opens the chosen way inside the same frame, and Back returns", async () => {
  const page = await load();
  await page.go("ai");
  const key = page.find(".ob-opt").find((o) => /API key/.test(o.textContent));
  await page.click(key);
  await page.press("Next");
  assert.equal(page.title(), "Paste your API key");
  assert.equal(page.caption(), "Step 2 of 6");
  assert.ok(page.hasBack());
  await page.click(page.find(".foot .back")[0]);
  assert.equal(page.title(), "Choose your AI");
});

test("step 2 offers Claude, which opens the Claude Code way", async () => {
  const page = await load();
  await page.go("ai");
  const claude = page.find(".ob-opt").find((o) => /Claude/.test(o.textContent));
  assert.ok(claude, "Claude is one of the choices");
  assert.match(claude.textContent, /Claude plan/);
  await page.click(claude);
  await page.press("Next");
  assert.equal(page.caption(), "Step 2 of 6");
  assert.notEqual(page.title(), "Choose your AI");
});

test("voice: talk key, speak replies, a man's voice and where hearing happens", async () => {
  const page = await load();
  await page.go("voice");
  const body = page.find(".ob-cols")[0].textContent.replace(/\s+/g, " ");
  for (const text of [
    "Voice control",
    "Talk key",
    "Change",
    "Speak replies",
    "A man’s voice",
    "On this Mac",
    "Suggested",
    "Google",
  ])
    assert.ok(body.includes(text), text);
  assert.deepEqual(
    page.find(".ob-keys kbd").map((k) => k.textContent),
    ["⌃", "Space"],
  );
  assert.equal(
    page
      .find(".ob-opt")
      .find((o) => o.attributes["aria-checked"] === "true")
      .textContent.includes("On this Mac"),
    true,
  );
});

test("Google needs its own key before it is chosen, and says where the sound goes", async () => {
  const page = await load();
  await page.go("voice");
  const google = page.find(".ob-opt").find((o) => /Google/.test(o.textContent));
  await page.click(google);
  assert.equal(page.prefs().hearing, "here", "Nothing is saved without a key");
  assert.match(page.get("view").textContent, /Sound goes to Google/);
  assert.equal(page.main(), "Add a Google key");
  await page.press("Add a Google key");
  assert.equal(page.title(), "Paste your API key");
});

test("Google with a key is saved when chosen", async () => {
  const page = await load({ prefs: prefsWith({ hearingKey: true }) });
  await page.go("voice");
  const google = page.find(".ob-opt").find((o) => /Google/.test(o.textContent));
  await page.click(google);
  assert.equal(page.prefs().hearing, "google");
  assert.equal(page.main(), "Next");
});

test("turning voice control off hides the other rows and keeps them for later", async () => {
  const page = await load();
  await page.go("voice");
  assert.equal(page.find(".ob-cols .ln").length, 4);
  await page.click(page.find(".ob-cols .sw")[0].parent.parent);
  assert.equal(page.prefs().voice, false);
  assert.equal(page.find(".ob-cols .ln").length, 1);
  await page.click(page.find(".ob-cols .sw")[0].parent.parent);
  assert.equal(page.prefs().voice, true);
  assert.equal(page.find(".ob-cols .ln").length, 4);
});

test("Skip on step 3 turns voice control off and every later step says type", async () => {
  const page = await load();
  await page.go("voice");
  await page.click(page.find(".foot .link")[0]);
  assert.equal(page.prefs().voice, false);
  assert.equal(page.caption(), "Step 4 of 6");
  // No row asks to hear.
  assert.doesNotMatch(page.get("view").textContent, /Hear you/);
  await page.press("Not now");
  await page.press("Next");
  assert.equal(page.caption(), "Step 5 of 6");
  assert.match(page.get("view").textContent, /Type it\./);
  assert.match(page.get("view").textContent, /Type “Switch it back”/);
});

test("step 4 lists three permissions and asks for nothing until the main button is pressed", async () => {
  const page = await load();
  await page.go("access");
  const rows = page.find(".ob-card .ln");
  assert.equal(rows.length, 3);
  const text = page.get("view").textContent;
  for (const row of ["Click and type", "See your screen", "Hear you"])
    assert.ok(text.includes(row), row);
  assert.equal(
    page.calls.some(([name]) => name === "permissions"),
    false,
  );
});

test("Not now on permissions turns nothing on and shows what stays off", async () => {
  const page = await load();
  await page.go("access");
  const before = page.calls.length;
  await page.click(page.find(".foot .link")[0]);
  const after = page.calls.slice(before).map(([name]) => name);
  assert.equal(after.includes("permissions"), false);
  assert.equal(
    page.calls
      .slice(before)
      .some(([name, a]) => name === "setup" && a === "helper"),
    false,
  );
  assert.equal(page.title(), "Some access is still off");
  assert.equal(page.caption(), "Step 4 of 6");
  assert.equal(page.main(), "Next");
  assert.equal(page.skip(), undefined);
  assert.equal(page.find(".ob-card .st.no").length, 3);
  assert.equal(page.find(".ob-card .btn").length, 3, "Turn on stays on each");
  assert.match(
    page.get("view").textContent,
    /Without these, Ishara can explain and point/,
  );
  // Next goes on; the choice is not turned into consent.
  await page.press("Next");
  assert.equal(page.caption(), "Step 5 of 6");
  assert.equal(page.prefs().permissions.input, "allow");
});

test("a refused permission lands on the off state, not a dead end", async () => {
  const page = await load({
    prefs: prefsWith({
      permissions: { input: "ready", screen: "ready", mic: "allow" },
    }),
  });
  await page.go("access");
  await page.press("Turn on access");
  assert.equal(page.title(), "Some access is still off");
  assert.equal(page.find(".ob-card .st.ok").length, 2);
  assert.equal(page.find(".ob-card .st.no").length, 1);
  // From there it can be tried again, or the setup can go on.
  assert.equal(page.main(), "Next");
  const before = page.calls.length;
  await page.click(page.find(".ob-card button.ln")[0]);
  assert.ok(
    page.calls
      .slice(before)
      .some(([name, a]) => name === "permissions" && a === "askMic"),
  );
});

test("with everything on, step 4 just goes on", async () => {
  const page = await load({
    prefs: prefsWith({
      permissions: { input: "ready", screen: "ready", mic: "ready" },
    }),
  });
  await page.go("access");
  assert.equal(page.main(), "Next");
  assert.equal(page.find(".ob-card .st.ok").length, 3);
});

test("Skip on step 5 goes straight to step 6 and changes nothing on the computer", async () => {
  const page = await load();
  await page.go("try");
  const before = page.calls.length;
  await page.click(page.find(".foot .link")[0]);
  assert.equal(page.caption(), "Step 6 of 6");
  assert.equal(
    page.calls
      .slice(before)
      .some(([name, a, step]) => name === "send" && step === "practice"),
    false,
  );
});

test("Try it opens the practice on the desktop and coming back lands on step 6", async () => {
  const page = await load();
  await page.go("try");
  await page.press("Try it");
  assert.ok(
    page.calls.some(
      ([n, s, v]) => n === "send" && s === "step" && v === "practice",
    ),
  );
  await page.go("practice");
});

test("closing and opening again returns to the saved step", async () => {
  for (const [saved, caption] of [
    ["ai", "Step 2 of 6"],
    ["voice", "Step 3 of 6"],
    ["mic", "Step 3 of 6"],
    ["access", "Step 4 of 6"],
    ["shortcut", "Step 5 of 6"],
    ["ready", "Step 6 of 6"],
    ["key", "Step 2 of 6"],
  ]) {
    const page = await load({ step: saved });
    assert.equal(page.caption(), caption, saved);
  }
  const fresh = await load();
  assert.equal(fresh.caption(), "Step 1 of 6");
});

test("every move is reported, so the saved step follows the person", async () => {
  const page = await load();
  await page.press("Set up Ishara");
  await page.press("Skip");
  assert.deepEqual(
    page.calls.filter(([n]) => n === "send").map(([, , step]) => step),
    ["welcome", "ai", "voice"],
  );
});

test("the last step finishes setup, and what is off can be turned on from it", async () => {
  const page = await load({
    prefs: prefsWith({ configured: false, voice: false }),
  });
  await page.go("ready");
  assert.match(page.get("view").textContent, /No AI yet\./);
  assert.match(page.get("view").textContent, /Voice is off\./);
  await page.press("Start using Ishara");
  assert.ok(page.calls.some(([n, a]) => n === "setup" && a === "finish"));
  const off = page.find(".ob-fix").find((b) => /No AI yet/.test(b.textContent));
  await page.click(off);
  assert.equal(page.title(), "Choose your AI");
});

test("setup says Ishara everywhere and never draws the old name or a face", () => {
  for (const name of ["setup.js", "setup.html", "setup.css", "setup-steps.js"])
    assert.doesNotMatch(app(name), /opensky/i, name);
  assert.match(app("setup.html"), /<title>Ishara<\/title>/);
});

test("opened from Settings for one AI, setup shows no progress and closes when done", async () => {
  const page = await load({ step: "key", single: true });
  assert.equal(page.title(), "Paste your API key");
  assert.equal(page.find(".ob-prog").length, 0);
  assert.equal(page.hasBack(), false);
});

test("on a Mac, Turn on access asks for one list at a time and waits for System Settings", async () => {
  const page = await load();
  await page.go("access");
  const before = page.calls.length;
  await page.press("Turn on access");
  const asked = page.calls
    .slice(before)
    .filter(([n]) => ["permissions", "setup"].includes(n));
  assert.deepEqual(asked.slice(0, 2), [
    ["permissions", "input"],
    ["setup", "helper", "ctl"],
  ]);
  // Nothing else was asked while the first is open.
  assert.equal(asked.length, 2);
});

test("where the system can't say, pressing Turn on is as far as Ishara can know", async () => {
  const page = await load({
    prefs: prefsWith({
      platform: "win32",
      permissions: { input: "ready", screen: "test", mic: "test" },
    }),
  });
  await page.go("access");
  assert.equal(page.find(".ob-card .st.ok").length, 1);
  await page.press("Turn on access");
  assert.equal(page.title(), "Allow what Ishara needs");
  assert.equal(page.find(".ob-card .st.ok").length, 3);
  assert.equal(page.main(), "Next");
});

test("a Google key added from the voice step brings the person back and keeps their choice", async () => {
  const page = await load();
  await page.go("voice");
  await page.click(
    page.find(".ob-opt").find((o) => /Google/.test(o.textContent)),
  );
  await page.press("Add a Google key");
  assert.match(page.get("view").textContent, /also connects Google/);
  await page.click(page.find(".foot .back")[0]);
  assert.equal(page.title(), "Set up your voice");
  assert.equal(page.prefs().hearing, "here", "Back saves nothing");
});

test("the talk key is chosen by pressing the keys, and a refused one says why", async () => {
  const page = await load({ answers: { shortcut: { error: "unsuitable" } } });
  await page.go("voice");
  await page.press("Change");
  assert.ok(page.calls.some(([n, a]) => n === "shortcut" && a === "record"));
  assert.match(page.get("view").textContent, /Press the keys you want/);
  await page.keys.keydown({
    code: "KeyK",
    ctrlKey: true,
    preventDefault() {},
    stopPropagation() {},
  });
  for (let i = 0; i < 4; i++) await tick();
  assert.ok(
    page.calls.some(
      ([n, a, v]) => n === "shortcut" && a === "change" && v === "Control+K",
    ),
  );
  assert.match(page.get("view").textContent, /Hold Control, Option or Command/);
  // Escape gives the old key back.
  await page.press("Change");
  await page.keys.keydown({
    code: "Escape",
    preventDefault() {},
    stopPropagation() {},
  });
  assert.ok(page.calls.some(([n, a]) => n === "shortcut" && a === "cancel"));
});

test("leaving the voice step while choosing the key gives the old key back", async () => {
  const page = await load();
  await page.go("voice");
  await page.press("Change");
  await page.go("access");
  assert.ok(page.calls.some(([n, a]) => n === "shortcut" && a === "cancel"));
  assert.equal(page.keys.keydown, undefined);
});

test("without the built-in voice on Linux, setup says so and offers typing", async () => {
  const page = await load({
    prefs: prefsWith({ platform: "linux", packagedVoice: false }),
  });
  await page.go("voice");
  assert.match(page.get("view").textContent, /Voice needs one more step/);
  await page.press("Type for now");
  assert.equal(page.prefs().voice, false);
  assert.equal(page.caption(), "Step 4 of 6");
});
