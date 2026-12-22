const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const test = require("node:test");
const assert = require("node:assert/strict");
const { translate } = require("../app/i18n");

// The real bar script with just enough of a page around it.
function loadBar(options = {}) {
  const elements = new Map();
  const sent = [];
  const processors = [];
  let emit;
  function element(id, children = []) {
    const classes = new Set();
    const attributes = {};
    return {
      id,
      value: "",
      placeholder: "",
      textContent: "",
      children,
      dataset: {},
      style: {},
      offsetHeight: 42,
      offsetWidth: 80,
      scrollTop: 0,
      hidden: ["sheet", "settings"].includes(id),
      classList: {
        toggle: (name, on) => classes[on ? "add" : "delete"](name),
        contains: (name) => classes.has(name),
      },
      get firstChild() {
        return this.children[0];
      },
      append(...nodes) {
        this.children.push(...nodes);
      },
      replaceChildren(...nodes) {
        this.children = nodes;
      },
      setAttribute: (name, value) => (attributes[name] = value),
      matches: () => false,
      querySelector() {
        return this.children.find((c) => c?.id?.startsWith?.(".prog"))
          ?.children[0];
      },
      getContext: () => ({ measureText: (t) => ({ width: t.length * 7 }) }),
      focus() {},
    };
  }
  const get = (id) => {
    if (!elements.has(id)) elements.set(id, element(id));
    return elements.get(id);
  };
  const h = (tag, all, ...children) => {
    const { style: _, ...props } = all || {};
    const localName = tag.split(/[.#]/)[0];
    const node = element(tag, children.flat().filter(Boolean));
    return Object.assign(node, { localName }, props);
  };
  const stream = {
    getAudioTracks: () => [{ onended: null }],
    getTracks: () => [],
  };
  const sandbox = {
    document: {
      documentElement: get("html"),
      getElementById: get,
      querySelector: () => null,
      createElement: (tag) => element(tag),
    },
    screen: { availHeight: 900 },
    getComputedStyle: () => ({ font: "14px sans-serif" }),
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    performance: { now: () => Date.now() },
    ResizeObserver: class {
      observe() {}
    },
    navigator: {
      mediaDevices: {
        getUserMedia: options.getUserMedia || (async () => stream),
        getDisplayMedia: options.getDisplayMedia || (async () => stream),
      },
    },
    AudioContext: class {
      audioWorklet = { addModule: async () => {} };
      destination = {};
      createMediaStreamSource() {
        return { connect: () => ({ connect: () => ({}) }) };
      }
      async resume() {}
      async close() {}
    },
    AudioWorkletNode: class {
      port = {};
      constructor() {
        processors.push(this);
      }
    },
    Wave: class {
      start() {}
      stop() {}
      set() {}
    },
    loudness: () => 0,
    draw: (name) => element(name),
    h,
    btn: (kind, label, onclick) => h("button." + kind, { onclick }, label),
    two: (...buttons) => h(".two", null, ...buttons),
    reason: (error) => error.message,
    sky: {
      send: (name, ...args) => name !== "resize" && sent.push([name, ...args]),
      invoke:
        options.invoke ||
        (async (name) =>
          name === "voice" ? { rate: 24000, capture: false } : {}),
      on: (name, fn) => {
        if (name === "ui") emit = fn;
      },
    },
    tr: (text, values) => translate("en", text, values),
    SpeechSynthesisUtterance: class {
      constructor(text) {
        this.text = text;
      }
    },
    speechSynthesis: {
      spoken: [],
      cancelled: 0,
      voices: null,
      changed: [],
      addEventListener(name, fn) {
        if (name === "voiceschanged") this.changed.push(fn);
      },
      getVoices() {
        return (
          this.voices ?? [
            { lang: "en-US", localService: true },
            { lang: "bn-BD", localService: true },
          ]
        );
      },
      speak(utterance) {
        this.spoken.push(utterance);
      },
      cancel() {
        this.cancelled++;
      },
    },
    atob: (text) => Buffer.from(text, "base64").toString("binary"),
    Blob: class {
      constructor(parts, { type }) {
        this.type = type;
      }
    },
    URL: { createObjectURL: () => "blob:x", revokeObjectURL() {} },
    Audio: class {
      constructor(url) {
        this.url = url;
        options.played?.push(this);
      }
      play() {
        return Promise.resolve();
      }
      pause() {}
    },
    closeSettings() {},
    openSettings() {},
  };
  const source = fs.readFileSync(path.join(__dirname, "../app/bar.js"), "utf8");
  // The formatting of replies is shared with Ishara's window.
  const shared = fs.readFileSync(path.join(__dirname, "../app/ui.js"), "utf8");
  const replies = shared.slice(shared.indexOf("// Replies are data."));
  // Settings live in their own script; here they only set what the bar reads.
  const settings = "function applyPrefs(next) { prefs = next; }\n";
  vm.runInNewContext(replies + "\n" + source + "\n" + settings, sandbox, {
    filename: "bar.js",
  });
  const text = (node) =>
    typeof node === "string"
      ? node
      : node.textContent + node.children.map(text).join("");
  return {
    get,
    sent,
    processors,
    voice: sandbox.speechSynthesis,
    text: (id) => text(get(id)),
    // The two buttons under a message.
    buttons: () => get("sheet").children.at(-1).children,
    ui: (name, data) => emit(name, data),
    submit: () => get("command").onsubmit({ preventDefault() {} }),
  };
}

test("spoken words show in the bar and never land in the typed draft", async () => {
  const { get, sent, ui, submit } = loadBar();
  await submit();
  assert.equal(get("wave").hidden, false);
  assert.equal(get("stop").hidden, false);
  await ui("partial", "open calculator");
  assert.equal(get("words").textContent, "open calculator");
  assert.equal(get("prompt").value, "");
  await submit();
  assert.deepEqual(sent, [["stop"]]);
  await ui("reset");
  assert.equal(get("words").hidden, true);
  assert.equal(get("prompt").hidden, false);
});

test("a typed draft survives a voice session and submits as typed", async () => {
  const { get, sent, ui, submit } = loadBar();
  await submit();
  get("prompt").value = "my draft";
  await ui("partial", "click save");
  assert.equal(get("words").textContent, "click save");
  // A preview can turn out to be nothing.
  await ui("partial", "");
  assert.equal(get("words").hidden, true);
  await ui("reset");
  assert.equal(get("prompt").value, "my draft");
  await submit();
  assert.deepEqual(sent, [["command", "my draft"]]);
  assert.equal(get("prompt").value, "");
});

test("the bar waits while a question is open, whatever else arrives", async () => {
  const { get, ui, sent } = loadBar();
  await ui("busy", true);
  await ui("status", "Clicking");
  await ui("review", true);
  await ui("status", "Typing");
  assert.equal(get("words").textContent, "Waiting for you");
  assert.equal(get("stop").hidden, false);
  await ui("review", false);
  await ui("status", "Typing");
  assert.equal(get("words").textContent, "Typing");
  await ui("busy", false);
  assert.equal(get("prompt").hidden, false);
  // Nothing the bar can send answers the question.
  assert.deepEqual(sent, []);
});

test("a message names its way out and the bar only reports which button it was", async () => {
  const { get, ui, sent, buttons, text } = loadBar();
  await ui("end", {
    kind: "notice",
    notice: {
      title: "Not sent",
      text: "Everything is still as it was.",
      left: { label: "Discard", act: "dismiss" },
      right: { label: "Try again", act: "carry" },
    },
  });
  assert.equal(get("sheet").hidden, false);
  assert.match(text("sheet"), /Not sent.*DiscardTry again/);
  buttons()[1].onclick();
  assert.equal(get("sheet").hidden, true);
  assert.deepEqual(sent, [["next", "carry"]]);
});

test("a reply is shown as text, with only bold, lists and web addresses formatted", async () => {
  const { get, ui } = loadBar();
  await ui("end", {
    kind: "reply",
    text: "**Over** by 142\n- <img src=x onerror=alert(1)>\n- https://example.com/a.\nhttp://example.com",
  });
  const [reply] = get("sheet").children;
  const [first, list, last] = reply.children;
  assert.equal(first.children[0].localName, "b");
  assert.equal(list.localName, "ul");
  assert.deepEqual(
    [...list.children[0].children],
    ["<img src=x onerror=alert(1)>"],
  );
  assert.equal(list.children[1].children[0].localName, "a");
  assert.equal(list.children[1].children[1], ".");
  assert.deepEqual([...last.children], ["http://example.com"]);
});

test("download progress doesn't cover a reply or come back after it is closed", async () => {
  const { get, ui, text } = loadBar();
  const update = (percent) =>
    ui("update", { title: "Getting Ishara 0.10", text: "", percent });
  await update(0);
  await update(40);
  assert.equal(get("sheet").querySelector(".prog i").style.width, "40%");
  await ui("end", { kind: "reply", text: "Here it is" });
  await update(80);
  assert.equal(text("sheet"), "Here it is");
});

test("voice stops if a microphone opens but never delivers audio", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const permission = Promise.withResolvers();
  const requested = Promise.withResolvers();
  let stopped = 0;
  const track = { stop: () => stopped++ };
  const { submit, sent, ui, get } = loadBar({
    getUserMedia: () => {
      requested.resolve();
      return permission.promise;
    },
  });
  const opening = submit();
  await requested.promise;
  t.mock.timers.tick(10000);
  assert.equal(get("stop").hidden, false);
  assert.deepEqual(sent, []);
  permission.resolve({
    getTracks: () => [track],
    getAudioTracks: () => [track],
  });
  await opening;
  t.mock.timers.tick(5000);
  assert.deepEqual(sent, [["stop", "microphone"]]);
  await ui("reset");
  assert.equal(stopped, 1);
});

test("silent PCM keeps voice active until the audio stream stalls", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const { submit, processors, sent, ui } = loadBar({
    invoke: async () => ({ rate: 16000, capture: false }),
  });
  await submit();
  const data = new ArrayBuffer(640);
  t.mock.timers.tick(4000);
  processors[0].port.onmessage({ data });
  t.mock.timers.tick(4999);
  assert.deepEqual(sent, [["audio", data]]);
  t.mock.timers.tick(1);
  assert.deepEqual(sent, [
    ["audio", data],
    ["stop", "microphone"],
  ]);
  await ui("reset");
  t.mock.timers.tick(10000);
  assert.equal(sent.length, 2);
});

test("only the current worklet can report audio or stop a restarted session", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const { submit, processors, sent, ui } = loadBar();
  await submit();
  t.mock.timers.tick(3000);
  await ui("reset");
  await submit();
  const data = new ArrayBuffer(960);
  processors[0].onprocessorerror?.();
  processors[0].port.onmessage({ data });
  t.mock.timers.tick(2000);
  processors[1].port.onmessage({ data });
  assert.deepEqual(sent, [["audio", data]]);
  processors[1].onprocessorerror?.();
  processors[1].port.onmessage({ data });
  await ui("reset");
  assert.deepEqual(sent, [
    ["audio", data],
    ["stop", "microphone"],
  ]);
});

test("voice reports a lost track or mismatched PCM without forwarding it", async () => {
  for (const reason of ["ended", "wrongRate"]) {
    const track = { stop() {} };
    const { submit, processors, sent, ui } = loadBar({
      getUserMedia: async () => ({
        getTracks: () => [track],
        getAudioTracks: () => [track],
      }),
    });
    await submit();
    if (reason === "ended") track.onended();
    else processors[0].port.onmessage({ data: new ArrayBuffer(640) });
    await ui("reset");
    assert.deepEqual(sent, [["stop", "microphone"]]);
  }
});

test("only the current voice startup error reaches the bar after reset", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  for (const [next, shown] of [
    ["none", true],
    ["retry", false],
    ["typed", false],
    ["working", false],
  ]) {
    let starts = 0;
    const { get, sent, submit, ui } = loadBar({
      invoke: async (name) => {
        if (name !== "voice") return {};
        if (++starts === 1) throw Error("Failed to start");
        return { rate: 24000, capture: false };
      },
    });
    await submit();
    assert.deepEqual(sent, [["stop"]]);
    await ui("reset");
    if (next === "retry") await submit();
    if (next === "typed") {
      get("prompt").value = "List workflows";
      await submit();
    }
    if (next === "working") await ui("status", "Thinking");
    t.mock.timers.tick(60);
    assert.equal(get("sheet").dataset.kind === "notice", shown, next);
    await ui("reset");
  }
});

test("voice keeps listening when the screen can't be shared yet, and asks again later", async () => {
  let asked = 0;
  const { get, sent, submit, ui } = loadBar({
    invoke: async (name) =>
      name === "voice" ? { rate: 24000, capture: true } : {},
    // Speech began while the screen was being found, so main said no.
    getDisplayMedia: async () => {
      asked++;
      throw Error("Invalid capture constraints");
    },
  });
  await submit();
  await new Promise((r) => setTimeout(r, 100));
  assert.deepEqual(sent, []);
  assert.notEqual(get("sheet").dataset.kind, "notice");
  // The request that needs the screen asks for it again.
  await ui("media", { id: 7, kind: "frame" });
  assert.equal(asked, 2);
  const [, id, , problem] = sent.find(([name]) => name === "result");
  assert.equal(id, 7);
  assert.match(problem, /couldn’t see your screen/);
});

test("a second press while voice connects opens no extra microphone", async () => {
  const connecting = Promise.withResolvers();
  let opened = 0;
  let stopped = 0;
  const { sent, ui, submit } = loadBar({
    invoke: (name) =>
      name === "voice" ? connecting.promise : Promise.resolve({}),
    getUserMedia: async () => {
      opened++;
      const track = { stop: () => stopped++ };
      return { getAudioTracks: () => [track], getTracks: () => [track] };
    },
  });
  const first = submit();
  const second = submit();
  connecting.resolve({ rate: 24000, capture: false });
  await Promise.all([first, second]);
  assert.equal(opened, 1);
  assert.deepEqual(sent, []);
  await ui("reset");
  assert.equal(stopped, 1);
});

test("an answer can be closed, and the bar goes away with it", async () => {
  const { get, sent, ui } = loadBar();
  await ui("end", { kind: "reply", text: "Here it is" });
  assert.equal(get("shut").hidden, false);
  get("shut").onclick();
  assert.equal(get("sheet").hidden, true);
  assert.deepEqual(sent, [["hide"]]);
});
test("closing an answer leaves the microphone on", async () => {
  const { get, sent, ui, submit } = loadBar();
  await submit();
  await ui("end", { kind: "reply", text: "Here it is" });
  assert.equal(get("shut").hidden, false);
  get("shut").onclick();
  assert.equal(get("sheet").hidden, true);
  assert.equal(get("shut").hidden, true, "Stop is there instead");
  assert.deepEqual(sent, []);
});

test("what Ishara starts on is said aloud, so a spoken request is answered at once", async () => {
  const { ui, voice } = loadBar();
  await ui("prefs", { language: "auto" });
  await ui("say", "Opening Facebook");
  assert.deepEqual(
    voice.spoken.map((u) => u.text),
    ["Opening Facebook"],
  );
});

test("a finished request is said aloud, and the bar says when it talks", async () => {
  const { ui, sent, voice } = loadBar();
  await ui("prefs", { language: "auto" });
  await ui("end", { kind: "done", text: "Opened Calculator" });
  assert.deepEqual(
    voice.spoken.map((u) => [u.text, u.voice.lang]),
    [["Opened Calculator", "en-US"]],
  );
  voice.spoken[0].onstart();
  voice.spoken[0].onend();
  assert.deepEqual(
    sent.filter(([name]) => name === "speaking"),
    [
      ["speaking", true, "Opened Calculator"],
      ["speaking", false],
    ],
  );
  await ui("end", { kind: "reply", text: "ক্যালকুলেটর খুলেছি" });
  assert.equal(voice.spoken[1].voice.lang, "bn-BD");
  // Notes and problems stay quiet.
  await ui("end", { kind: "note", text: "Press Esc again" });
  await ui("end", { kind: "paused", text: "Paused" });
  assert.equal(voice.spoken.length, 2);
});

test("the look follows the setting", async () => {
  const { ui, get } = loadBar();
  await ui("prefs", { language: "auto", theme: "ocean" });
  assert.equal(get("html").dataset.theme, "ocean");
  await ui("prefs", { language: "auto", theme: "" });
  assert.equal(get("html").dataset.theme, "");
});

test("speaking can be turned off", async () => {
  const { ui, voice } = loadBar();
  await ui("prefs", { language: "auto", speak: false });
  await ui("end", { kind: "done", text: "Opened Calculator" });
  assert.equal(voice.spoken.length, 0);
});

test("Bangla with no voice here is asked of main only when chosen, and plays what comes back", async () => {
  const asked = [];
  const played = [];
  const invoke = async (name, ...args) => {
    asked.push([name, ...args]);
    return name === "bengaliVoice" ? "UklGRg==" : {};
  };
  const { ui, voice, sent } = loadBar({ invoke, played });
  voice.voices = [{ lang: "en-US", localService: true, name: "David" }];
  await ui("prefs", { language: "auto" });
  await ui("end", { kind: "done", text: "ফেসবুক খুলেছি" });
  assert.deepEqual(asked, [], "off by default: nothing is asked");
  await ui("prefs", { language: "auto", googleVoice: true });
  await ui("end", { kind: "done", text: "Opened Facebook" });
  assert.deepEqual(asked, [], "English keeps the voices on this computer");
  await ui("end", { kind: "done", text: "ফেসবুক খুলেছি" });
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(asked, [["bengaliVoice", "ফেসবুক খুলেছি"]]);
  assert.equal(played.length, 1);
  assert.deepEqual(
    sent.filter(([name]) => name === "speaking"),
    [["speaking", true, "ফেসবুক খুলেছি"]],
  );
  played[0].onended();
  assert.deepEqual(sent.filter(([name]) => name === "speaking").at(-1), [
    "speaking",
    false,
  ]);
  assert.deepEqual(
    voice.spoken.map((u) => u.text),
    ["Opened Facebook"],
  );
});
test("a Bangla confirmation with no Bangla voice is said in English, not left silent", async () => {
  const asked = [];
  const { ui, voice } = loadBar({
    invoke: async (name, ...args) => (asked.push([name, ...args]), {}),
  });
  voice.voices = [{ lang: "en-US", localService: true, name: "David" }];
  await ui("prefs", { language: "auto" });
  await ui("end", {
    kind: "done",
    text: "Facebook খুলেছি",
    spoken: "Opened Facebook",
  });
  assert.deepEqual(
    voice.spoken.map((u) => [u.text, u.voice.name]),
    [["Opened Facebook", "David"]],
  );
  assert.deepEqual(asked, [], "nothing leaves this computer");
  // Also when the person chose Bangla for every answer.
  await ui("prefs", { language: "bn-BD" });
  await ui("end", {
    kind: "done",
    text: "Facebook বন্ধ করেছি",
    spoken: "Closed Facebook",
  });
  assert.equal(voice.spoken.at(-1).text, "Closed Facebook");
  // An AI's Bangla answer has no English twin: it stays quiet.
  await ui("end", { kind: "reply", text: "টোকিও।" });
  assert.equal(voice.spoken.length, 2);
});

test("a Bangla reply with no Bangla voice says its English twin", async () => {
  const { ui, voice } = loadBar({ invoke: async () => ({}) });
  voice.voices = [{ lang: "en-US", localService: true, name: "David" }];
  await ui("prefs", { language: "auto" });
  await ui("end", {
    kind: "reply",
    text: "Facebook ও YouTube ট্যাব বন্ধ করেছি। আর কিছু?",
    spoken: "Done. The details are on screen.",
  });
  assert.deepEqual(
    voice.spoken.map((u) => u.text),
    ["Done. The details are on screen."],
  );
});

test("the hello at launch is said, in English when Bangla has no voice", async () => {
  const { ui, voice } = loadBar({ invoke: async () => ({}) });
  voice.voices = [{ lang: "en-US", localService: true, name: "David" }];
  await ui("prefs", { language: "auto" });
  await ui("say", {
    text: "হাই, আমি ইশারা।",
    spoken: "Hi, I’m Ishara.",
  });
  assert.deepEqual(
    voice.spoken.map((u) => u.text),
    ["Hi, I’m Ishara."],
  );
  // A plain string still works for what the work starts on.
  await ui("say", "Opening Notepad");
  assert.equal(voice.spoken.at(-1).text, "Opening Notepad");
});

test("the hello waits for voices that load late, and keeps its English twin", async () => {
  const { ui, voice } = loadBar({ invoke: async () => ({}) });
  voice.voices = [];
  await ui("prefs", { language: "auto" });
  await ui("say", { text: "হাই, আমি ইশারা।", spoken: "Hi, I’m Ishara." });
  assert.equal(voice.spoken.length, 0);
  voice.voices = [{ lang: "en-US", localService: true, name: "David" }];
  for (const fn of voice.changed) fn();
  assert.deepEqual(
    voice.spoken.map((u) => u.text),
    ["Hi, I’m Ishara."],
  );
});

test("a silent failure from Google stays silent", async () => {
  const played = [];
  const { ui, voice } = loadBar({
    played,
    invoke: async (name) => (name === "bengaliVoice" ? "" : {}),
  });
  voice.voices = [{ lang: "en-US", localService: true }];
  await ui("prefs", { language: "auto", googleVoice: true });
  await ui("end", { kind: "done", text: "ফেসবুক খুলেছি" });
  await new Promise((r) => setImmediate(r));
  assert.equal(played.length, 0);
});

// Ishara always speaks with a man's voice. Windows lists Zira, a woman's
// voice, beside David and Mark, and the order isn't fixed.
test("Ishara speaks with a man's voice, never a woman's", async () => {
  const { ui, voice } = loadBar();
  voice.voices = [
    {
      name: "Microsoft Zira - English (United States)",
      lang: "en-US",
      localService: true,
    },
    {
      name: "Microsoft Aria Online (Natural)",
      lang: "en-US",
      localService: false,
    },
    {
      name: "Microsoft Mark - English (United States)",
      lang: "en-US",
      localService: true,
    },
    {
      name: "Microsoft David - English (United States)",
      lang: "en-US",
      localService: true,
    },
  ];
  await ui("prefs", { language: "auto" });
  await ui("end", { kind: "done", text: "Opened Calculator" });
  assert.match(voice.spoken.at(-1).voice.name, /David|Mark/);
  // Only a woman's voice for the language: say nothing rather than use it.
  voice.voices = [
    {
      name: "Microsoft Zira - English (United States)",
      lang: "en-US",
      localService: true,
    },
  ];
  const before = voice.spoken.length;
  await ui("end", { kind: "done", text: "Opened Notepad" });
  assert.equal(voice.spoken.length, before);
});

// Right after Ishara starts, Chromium hasn't listed its voices yet. The first
// result used to be dropped silently; it is said as soon as the voices come.
test("the first answer after starting waits for the voices instead of being lost", async () => {
  const { ui, voice } = loadBar();
  voice.voices = [];
  await ui("prefs", { language: "auto" });
  await ui("end", { kind: "done", text: "Opened Facebook" });
  assert.equal(voice.spoken.length, 0);
  voice.voices = [
    {
      name: "Microsoft David - English (United States)",
      lang: "en-US",
      localService: true,
    },
  ];
  for (const fn of voice.changed) fn();
  assert.equal(voice.spoken.at(-1)?.text, "Opened Facebook");
});

test("the settings button asks main to open Settings in Ishara's window", () => {
  const { get, sent } = loadBar();
  get("gear").onclick();
  assert.deepEqual(sent, [["openSettings", "main"]]);
});
