const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const test = require("node:test");
const assert = require("node:assert/strict");
const { setImmediate: tick } = require("node:timers/promises");

// Just enough of a page for Ishara's window: elements with classes,
// attributes, children and simple selectors.
function dom() {
  const roots = new Map();
  function element(tag) {
    let own = "";
    const node = {
      localName: tag,
      children: [],
      attributes: {},
      dataset: {},
      style: {},
      classes: new Set(),
      parent: null,
      hidden: false,
      disabled: false,
      value: "",
      placeholder: "",
      tabIndex: 0,
      get className() {
        return [...node.classes].join(" ");
      },
      set className(text) {
        node.classes = new Set(text.split(/\s+/).filter(Boolean));
      },
      get textContent() {
        return own + node.children.map((c) => c.textContent).join("");
      },
      set textContent(text) {
        own = String(text);
        node.children = [];
      },
      set innerHTML(_) {},
      set ariaChecked(value) {
        node.attributes["aria-checked"] = value;
      },
      get ariaChecked() {
        return node.attributes["aria-checked"];
      },
      classList: {
        add: (...names) => names.forEach((n) => node.classes.add(n)),
        remove: (...names) => names.forEach((n) => node.classes.delete(n)),
        toggle: (name, on) =>
          node.classes[(on ?? !node.classes.has(name)) ? "add" : "delete"](
            name,
          ),
        contains: (name) => node.classes.has(name),
      },
      setAttribute(name, value) {
        node.attributes[name] = String(value);
        if (name === "disabled") node.disabled = true;
        if (name === "hidden") node.hidden = true;
        if (name.startsWith("data-")) node.dataset[name.slice(5)] = value;
      },
      getAttribute: (name) => node.attributes[name] ?? null,
      toggleAttribute(name, on) {
        if (on) node.setAttribute(name, "");
        else node.removeAttribute(name);
      },
      removeAttribute(name) {
        delete node.attributes[name];
        if (name === "disabled") node.disabled = false;
      },
      append(...nodes) {
        for (const child of nodes.flat()) {
          if (child == null || child === false) continue;
          const added =
            typeof child === "object" ? child : { textContent: String(child) };
          added.parent = node;
          node.children.push(added);
        }
      },
      prepend(...nodes) {
        const before = node.children;
        node.children = [];
        node.append(...nodes, ...before);
      },
      replaceChildren(...nodes) {
        node.children = [];
        node.append(...nodes);
      },
      querySelector: (selector) => node.querySelectorAll(selector)[0] || null,
      querySelectorAll: (selector) => query(descendants(node), selector),
      focus() {},
      select() {},
      click() {
        node.onclick?.({ preventDefault() {} });
      },
    };
    return node;
  }
  const descendants = (node) =>
    node.children.flatMap((c) => (c.localName ? [c, ...descendants(c)] : []));
  const matches = (node, compound) => {
    const parts = compound.match(/[#.]?[\w-]+|\[[^\]]+\]/g) || [];
    return parts.every((part) => {
      if (part.startsWith(".")) return node.classes.has(part.slice(1));
      if (part.startsWith("#")) return node.attributes.id === part.slice(1);
      if (part.startsWith("[")) {
        const [, name, value] = part.match(/^\[([\w-]+)(?:="([^"]*)")?\]$/);
        return value === undefined
          ? node.attributes[name] !== undefined
          : node.attributes[name] === value;
      }
      return node.localName === part;
    });
  };
  const query = (nodes, selector) => {
    const chain = selector.trim().split(/\s+/);
    return nodes.filter((node) => {
      if (!matches(node, chain.at(-1))) return false;
      let at = chain.length - 2;
      for (let up = node.parent; up && at >= 0; up = up.parent)
        if (matches(up, chain[at])) at--;
      return at < 0;
    });
  };
  const get = (id) => {
    if (!roots.has(id)) {
      const node = element("div");
      node.attributes.id = id;
      roots.set(id, node);
    }
    return roots.get(id);
  };
  const all = () => [...roots.values()].flatMap((r) => [r, ...descendants(r)]);
  const document = {
    documentElement: element("html"),
    activeElement: null,
    getElementById: get,
    createElement: (tag) => element(tag),
    createElementNS: (_, tag) => element(tag),
    querySelector: (selector) => query(all(), selector)[0] || null,
    querySelectorAll: (selector) => query(all(), selector),
  };
  return { document, get, find: (selector) => query(all(), selector) };
}

const steps = [
  ["Found 48 screenshots on the desktop", 1000, 400],
  ["Made the folder “Screenshots”", 1400, 900],
  ["Moved the files", 2300, 3900],
  ["Checked the result", 6200, 400],
].map(([text, at, ms]) => ({ text, at, ms }));
const last = {
  text: "Put my screenshots in a folder",
  by: "Tomás",
  at: 1000,
  firstAt: 1400,
  ended: 6600,
  state: "done",
  lane: "screen",
  brain: "chatgpt gpt-5",
  replies: 0,
  steps,
  answer: "",
};
const sam = {
  id: "w1",
  name: "Sam",
  role: "Messages",
  job: "Reads my new mail and drafts replies.",
  lead: false,
  ai: "",
  notes: 0,
  last: { at: 5000, answer: "Sorted 14 emails, drafted 2 replies" },
};
const stateWith = (over = {}) => ({
  platform: "win32",
  locale: "en",
  theme: "",
  text: "Ready",
  kind: "",
  keys: ["Ctrl", "Space"],
  busy: false,
  mode: "act",
  ai: { ready: true, service: "chatgpt", model: "gpt-5" },
  voice: { on: true, listening: false, by: "here" },
  agents: { available: true, on: false, names: [] },
  browser: false,
  journal: {
    current: last,
    recent: [],
    listening: false,
    heard: "",
    waiting: false,
  },
  lanes: [],
  team: { workers: [sam], jobs: [], projects: [], waiting: [] },
  teamLanguage: { running: false, done: 0, total: 0, failed: 0, why: "" },
  ownPhone: false,
  canPost: true,
  onboarded: true,
  ...over,
});
const prefsWith = (over = {}) => ({
  version: "1.2.3",
  platform: "win32",
  provider: "chatgpt",
  configured: true,
  model: "gpt-5",
  models: {},
  credentials: {},
  customBaseUrl: "",
  hears: "here",
  hearing: "here",
  hearingKey: false,
  language: "auto",
  languages: [],
  reviewMode: "matters",
  mode: "act",
  voice: true,
  autoListen: false,
  wakeWord: false,
  speak: true,
  theme: "",
  themes: [{ id: "", name: "Midnight", detail: "Dark blue" }],
  uiLanguage: "",
  show: "both",
  startAtLoginAvailable: true,
  startAtLogin: false,
  shortcutKeys: ["Ctrl", "Space"],
  shortcutFixed: false,
  memories: [],
  usage: { requests: 0, seconds: 0, turns: 0 },
  agentsAvailable: false,
  permissions: { input: "ok", screen: "ok", mic: "ok" },
  ...over,
});

// The real window scripts with the page above around them.
async function loadHome(state, prefs = prefsWith()) {
  const { document, get, find } = dom();
  const calls = [];
  let listener;
  const sandbox = {
    document,
    setTimeout,
    clearTimeout,
    // The clock that counts a running step must not keep the test alive.
    setInterval: (fn, ms) => setInterval(fn, ms).unref(),
    clearInterval,
    console,
    performance,
    window: { addEventListener() {}, removeEventListener() {} },
    // The system asks for the dark look unless a test says otherwise.
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    sky: {
      home: async (name, value) => {
        calls.push([name, value]);
        if (name !== "pref") return state;
        const { channel, args } = value;
        if (channel === "set") prefs = { ...prefs, [args[0]]: args[1] };
        return prefs;
      },
      on: (fn) => (listener = fn),
    },
  };
  const read = (name) =>
    fs.readFileSync(path.join(__dirname, "../app", name), "utf8");
  vm.runInNewContext(
    [
      "i18n.js",
      "ai.js",
      "ui.js",
      "personal.js",
      "settings-pages.js",
      "home-settings.js",
      "home-team.js",
      "home.js",
    ]
      .map(read)
      .join("\n"),
    sandbox,
    { filename: "home.js" },
  );
  await tick();
  await tick();
  const text = (node) => node.textContent.replace(/\s+/g, " ").trim();
  return {
    document,
    global: sandbox,
    get,
    find,
    calls,
    text,
    texts: (selector) => find(selector).map(text),
    update: (next) => listener("state", next),
    open: (section) => listener("settings", section),
  };
}

test("the last request shows every step numbered and ticked, with its seconds and the whole time", async () => {
  const home = await loadHome(stateWith());
  const rows = home.find(".home-step");
  assert.equal(rows.length, 4);
  assert.equal(home.text(rows[0].querySelector(".n")), "1/4");
  assert.equal(home.text(rows[0].querySelector(".s")), "0.4 s");
  assert.equal(home.find(".home-step .st.ok").length, 4);
  assert.match(home.texts(".home-total")[0], /All 4 steps done.*5\.6 s/);
  // One quiet line, not four number tiles.
  assert.equal(home.find(".home-time").length, 0);
  assert.equal(home.texts(".home-meta")[0], "First step after 0.4 s · ChatGPT");
  assert.match(home.text(home.get("brain")), /ChatGPT/);
  home.update(
    stateWith({ ai: { ready: true, service: "claudecode", model: "sonnet" } }),
  );
  assert.doesNotMatch(home.text(home.get("brain")), /Claude.*Claude/);
  assert.match(home.texts(".home-report")[0], /Sam.*Sorted 14 emails/);
  assert.equal(home.get("send").disabled, false);
});

test("while Ishara works the running step turns, Send waits and Stop takes the microphone's place", async () => {
  const working = {
    ...last,
    state: "working",
    ended: undefined,
    steps: [...steps.slice(0, 2), { text: "Moving the files", at: 2300 }],
  };
  const home = await loadHome(
    stateWith({
      busy: true,
      text: "Working",
      kind: "busy",
      journal: { ...stateWith().journal, current: working },
    }),
  );
  assert.equal(home.find(".home-step").length, 3);
  assert.equal(home.find(".home-step .st.go").length, 1);
  assert.equal(home.find(".home-total").length, 0);
  assert.equal(home.get("send").disabled, true);
  assert.equal(home.get("stop").hidden, false);
  assert.equal(home.get("mic").hidden, true);
  assert.equal(
    home.get("text").placeholder,
    "Ishara is working. Press Esc to stop.",
  );
  assert.match(
    home.texts(".home-meta")[0],
    /First step after 0\.4 s · .* so far$/,
  );
});

test("the mode chips offer Do it, Show only and Guide, and choosing one tells Ishara", async () => {
  const home = await loadHome(stateWith());
  const chips = home.find("#mode button");
  assert.deepEqual(chips.map(home.text), ["Do it", "Show only", "Guide"]);
  assert.equal(chips[0].getAttribute("aria-checked"), "true");
  chips[1].click();
  await tick();
  assert.ok(calledWith(home.calls, "mode", "preview"));
});

test("Home lists Ishara first beside the page, and Recent leads to History", async () => {
  const home = await loadHome(stateWith());
  assert.equal(home.get("win").classList.contains("nolist"), false);
  assert.equal(home.get("team").hidden, false);
  const [self] = home.find(".home-person");
  assert.match(home.text(self), /^Ishara/);
  assert.equal(self.getAttribute("aria-selected"), "true");
  home.get("nav-team").click();
  assert.equal(
    home.find(".home-person")[0].getAttribute("aria-selected"),
    "false",
  );
  home.get("nav-home").click();
  home.find(".home-reports header button")[0].click();
  assert.equal(home.get("nav-history").getAttribute("aria-current"), "page");
  assert.equal(home.get("nav-home").getAttribute("aria-current"), null);
});

test("a person in the team opens their report, and the field is addressed to them", async () => {
  const home = await loadHome(stateWith());
  home.get("nav-team").click();
  const person = home.find(".home-person")[1];
  assert.match(home.text(person), /Sam.*Messages.*Sorted 14 emails/);
  person.click();
  assert.match(home.text(home.get("state-text")), /Report from Sam/);
  assert.equal(home.get("chip").hidden, false);
  assert.equal(home.text(home.get("chip")), "To Sam");
  home.get("text").value = "Reply to them";
  home.get("ask").onsubmit({ preventDefault() {} });
  await tick();
  assert.ok(calledWith(home.calls, "ask", "Sam, Reply to them"));
});

const calledWith = (calls, name, value) =>
  calls.some(([n, v]) => n === name && v === value);

const openSettings = async (prefs) => {
  const home = await loadHome(stateWith(), prefs);
  home.get("nav-settings").click();
  await tick();
  return home;
};

test("Settings in the rail lists the sections with what each is set to, and hides the ask field", async () => {
  const home = await openSettings();
  assert.equal(home.get("sections").hidden, false);
  assert.equal(home.get("team").hidden, true);
  assert.equal(home.get("win").classList.contains("nolist"), false);
  assert.equal(home.get("ask-box").hidden, true);
  assert.equal(home.get("nav-settings").getAttribute("aria-current"), "page");
  assert.deepEqual(home.texts(".home-person.sec b"), [
    "Your AI",
    "Voice",
    "Ask before",
    "Access",
    "Skills",
    "Look",
    "Shortcut",
    "General",
    "More",
    "How it works",
  ]);
  const values = home.texts(".home-person.sec .cap");
  assert.match(values[0], /^ChatGPT/);
  assert.equal(values[1], "Turned into text on this PC");
  assert.equal(values[2], "Moving, sending, buying, deleting");
  assert.equal(values[3], "Everything is on");
  assert.equal(values[4], "0 skills, 0 on");
  assert.equal(values[5], "Midnight");
  assert.equal(values[6], "Ctrl Space");
  assert.equal(values[8], "Version 1.2.3");
  // The first section is open.
  assert.equal(home.text(home.find(".home-h")[0]), "Your AI");
});

test("choosing a section shows its controls and marks it in the list", async () => {
  const home = await openSettings();
  const [, voice] = home.find(".home-person.sec");
  voice.click();
  assert.equal(home.text(home.find(".home-h")[0]), "Voice");
  assert.equal(
    home.find(".home-person.sec")[1].getAttribute("aria-selected"),
    "true",
  );
  assert.equal(
    home.find(".home-person.sec")[0].getAttribute("aria-selected"),
    "false",
  );
  assert.ok(
    home.find("#settings .ln").some((r) => /^Voice/.test(home.text(r))),
  );
  // General holds the quick switches, above More.
  home.find(".home-person.sec")[7].click();
  assert.equal(home.text(home.find(".home-h")[0]), "General");
  assert.ok(
    home.find("#settings .ln").some((r) => /Open at login/.test(home.text(r))),
  );
});

test("changing a switch asks main to set that one option, through the settings channel", async () => {
  const home = await openSettings();
  home.find(".home-person.sec")[1].click();
  const [voice] = home
    .find("#settings button.ln")
    .filter((r) => /^Voice/.test(home.text(r)));
  voice.click();
  await tick();
  // The page's objects come from another realm: compare them as plain data.
  const sent = home.calls.filter(([name]) => name === "pref").at(-1);
  assert.deepEqual(JSON.parse(JSON.stringify(sent)), [
    "pref",
    { channel: "set", args: ["voice", false] },
  ]);
  // The panel follows what main answered.
  await tick();
  assert.match(home.texts(".home-person.sec .cap")[1], /^Off$/);
});

test("a sub page has a way back, and Settings is left without a trace in Home", async () => {
  const home = await openSettings();
  home.find(".home-person.sec")[1].click();
  const [language] = home
    .find("#settings button.ln")
    .filter((r) => /Language/.test(home.text(r)));
  language.click();
  assert.equal(home.text(home.find(".home-h")[0]), "Language");
  home.find(".home-top .rnd")[0].click();
  assert.equal(home.text(home.find(".home-h")[0]), "Voice");
  home.get("nav-home").click();
  assert.equal(home.get("sections").hidden, true);
  assert.equal(home.get("ask-box").hidden, false);
});

test("main can open Settings at a section, even before Home has loaded", async () => {
  const home = await loadHome(stateWith());
  home.update(stateWith());
  home.open("voice");
  await tick();
  assert.equal(home.text(home.find(".home-h")[0]), "Voice");
  assert.equal(home.get("sections").hidden, false);
});

test("before first-run setup is done, Settings in the rail leaves it to main", async () => {
  const home = await loadHome(stateWith({ onboarded: false }));
  home.get("nav-settings").click();
  await tick();
  assert.ok(calledWith(home.calls, "settings", undefined));
  assert.equal(home.get("sections").hidden, true);
});

test("an installed copy reaches Check now for updates from More", async () => {
  const home = await openSettings(prefsWith({ packaged: true }));
  const more = home
    .find(".home-person.sec")
    .find((s) => /^More/.test(home.text(s)));
  more.click();
  const [updates] = home
    .find("#settings button.ln")
    .filter((r) => /^Updates/.test(home.text(r)));
  assert.ok(updates, "More lists Updates");
  updates.click();
  assert.equal(home.text(home.find(".home-h")[0]), "Updates");
  const [now] = home
    .find("#settings button")
    .filter((b) => home.text(b) === "Check now");
  now.click();
  await tick();
  assert.ok(
    home.calls.some(
      ([name, value]) => name === "pref" && value.channel === "checkUpdates",
    ),
  );
});

test("the window is light when the person picks Light, and dark again on Dark", async () => {
  const home = await loadHome(stateWith({ appearance: "light" }));
  const root = home.document.documentElement;
  assert.equal(root.dataset.look, "day");
  assert.ok(
    home.calls.some(([name, value]) => name === "look" && value === "day"),
  );
  home.update(stateWith({ appearance: "dark" }));
  assert.equal(root.dataset.look, "");
  assert.ok(
    home.calls.some(([name, value]) => name === "look" && value === ""),
  );
});

test("a report saved on one line still shows its heading and list", async () => {
  const home = await loadHome(stateWith());
  const node = home.global.reply(
    "All done. ## Final report: audit **Summary:** fine - The banner is empty - Only 2 reviews",
    () => {},
  );
  const tags = node.children.map((child) => child.localName);
  assert.deepEqual(tags, ["p", "p", "ul"]);
  assert.equal(node.children[2].children.length, 2);
});
