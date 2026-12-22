// What Settings is made of, for every window that shows it: the pages, their
// titles and the rows on them. The window around it (the bar's dropdown, Home's
// panel) supplies prefs, call, go, draw1, applyPrefs and fail.
// Changes apply at once. If one can't be saved, the control goes back and the
// page says why.
const here = () =>
  tr(
    prefs.platform === "darwin"
      ? "this Mac"
      : prefs.platform === "win32"
        ? "this PC"
        : "this computer",
  );
const set = async (name, value) => applyPrefs(await call("set", name, value));
// Run something from a page and show its problem there, not over it.
const attempt = (fn) => async (value) => {
  $("settings").querySelector(".problem")?.remove();
  try {
    await fn(value);
  } catch (error) {
    const text = tr(reason(error));
    $("settings").append(h("p.problem", { role: "alert" }, text));
    throw error;
  }
};
// Writes one entry into the Claude app's own list of local servers.
function claudeRow() {
  const button = btn(
    "sec",
    tr("Connect"),
    quietly(async () => {
      await call("claudeApp");
      line.replaceWith(
        row(
          tr("Claude app"),
          tr("Connected. Quit the Claude app completely and open it again."),
          "",
        ),
      );
    }),
  );
  const line = row(
    tr("Claude app"),
    tr("Works with your Claude plan, without an API key"),
    button,
  );
  return line;
}
const quietly = (fn) => (value) => attempt(fn)(value).catch(() => {});
const languageName = (id) => {
  const entry = prefs.languages.find((l) => l.id === id);
  return entry?.native || entry?.label || tr("Automatic");
};
const askNames = {
  matters: "Moving, sending, buying, deleting",
  all: "Every click and keystroke",
  clicks: "Clicks and typing",
  never: "Never asks",
};
function accessRows() {
  const { input, screen, mic } = prefs.permissions;
  const fix = (action) => () =>
    prefs.platform === "darwin" && action !== "mic"
      ? call("openSetup", "access").catch(fail)
      : call("permissions", action).then(watchAccess, fail);
  const rows = [];
  const add = (title, detail, state, action) => {
    const off = ["allow", "settings", "help", "restricted"].includes(state);
    rows.push({
      off,
      node: off
        ? h(
            "button.ln",
            { onclick: fix(action), disabled: state === "restricted" },
            h("span.st.no"),
            words(
              title,
              state === "restricted"
                ? tr("Turned off by whoever manages this computer")
                : detail,
            ),
            h(
              "span.r",
              null,
              h(
                "span.btn.sec.sm",
                null,
                tr(state === "help" ? "Help" : "Turn on"),
              ),
            ),
          )
        : row(title, detail, tr("On"), "ok"),
    });
  };
  if (prefs.voice) add(tr("Microphone"), tr("To hear you"), mic, "mic");
  if (prefs.platform === "win32") return rows;
  const action = prefs.platform === "linux" ? "help" : "input";
  add(
    tr("Click and type"),
    tr("Only when you ask for something"),
    input,
    action,
  );
  add(
    tr("See your screen"),
    tr("To find the right button"),
    screen,
    prefs.platform === "linux" ? "help" : "screen",
  );
  return rows;
}
// Access changes in System Settings. Notice when people come back.
async function watchAccess() {
  applyPrefs(await call("settings"));
}

function aiLine() {
  if (!prefs.configured) return tr("Not set up yet");
  const name = modelName(prefs.model);
  return tr(serviceName(prefs.provider)) + (name ? ", " + name : "");
}
function aiStatus() {
  const id = prefs.provider;
  if (id === "chatgpt" || id === "claudecode") return tr("Signed in");
  if (["here", "ollama", "studio", "minicpm"].includes(id))
    return tr("On {computer}", { computer: here() });
  const saved = prefs.credentials[id];
  if (id === "custom") return prefs.customBaseUrl;
  return saved?.env
    ? tr("Key from {variable}", { variable: saved.env })
    : tr("Key saved on {computer}", { computer: here() });
}
const connect = (connection, model) =>
  call("connect", { connection, model }).then(applyPrefs);

// Identify the destination even when a model or permission changes the rows.
const section = (name, title, detail, props) =>
  opens(title, detail, () => go(name), { ...props, "data-page": name });

// Work in the person's own Chrome, once they added Ishara's extension there.
function chromeRows() {
  const rows = [
    toggles(
      tr("Work in my own Chrome"),
      tr(
        "Optional: Ishara works without it. With this, it uses your sign-ins in a tab of its own and your mouse stays free.",
      ),
      prefs.chrome,
      attempt((on) => set("chrome", on)),
      { "data-chrome": true },
    ),
  ];
  if (prefs.chrome && prefs.chromeConnected)
    rows.push(row(tr("Chrome is connected"), "", "", "ok"));
  if (prefs.chrome && !prefs.chromeConnected) {
    const area = h("textarea.area", {
      "aria-label": tr("Folder of the extension"),
      readonly: "",
      dir: "ltr",
    });
    area.value = prefs.chromeFolder;
    area.onfocus = () => area.select();
    rows.push(
      row(
        tr("Add it to Chrome once"),
        tr(
          "Open chrome://extensions and turn on Developer mode. Press Load unpacked, paste the address below as the folder and choose Select Folder.",
        ),
        "",
        "no",
      ),
      area,
    );
  }
  return rows;
}
const voiceLine = () =>
  !prefs.voice
    ? tr("Off")
    : prefs.hears === "ai"
      ? tr("Heard by {service}", { service: tr(serviceName(prefs.provider)) })
      : prefs.hears === "google"
        ? tr("Heard by {service}", { service: "Google" })
        : tr("Turned into text on {computer}", { computer: here() });
const accessOff = () => accessRows().some((r) => r.off);
const askLine = () => tr(askNames[prefs.reviewMode]);
const themeLine = () =>
  tr(prefs.themes.find((t) => t.id === (prefs.theme || "")).name);
const shortcutLine = () => prefs.shortcutKeys.join(" ") || tr("Not set");
const shortcutWarn = () => !prefs.shortcutKeys.length && !prefs.shortcutFixed;
const moreLine = () => tr("Version {version}", { version: prefs.version });
// Where Ishara shows, and the mode: the switches people reach for most.
function quickRows() {
  const places =
    prefs.platform === "darwin" ? ["Menu bar", "Dock"] : ["Tray", "Taskbar"];
  return [
    row(
      tr("Mode"),
      tr(
        {
          act: "Does what you ask",
          preview: "Shows the plan and does nothing",
          guide: "Explains and points. You do the clicking.",
        }[prefs.mode],
      ),
      segments(
        tr("Mode"),
        [
          ["act", tr("Do it")],
          ["preview", tr("Preview")],
          ["guide", tr("Guide")],
        ],
        prefs.mode,
        attempt((value) => set("mode", value)),
      ),
    ),
    prefs.platform !== "linux" &&
      row(
        tr("Show Ishara in"),
        "",
        segments(
          tr("Show Ishara in"),
          [
            ["bar", tr(places[0])],
            ["dock", tr(places[1])],
            ["both", tr("Both")],
          ],
          prefs.show,
          attempt((value) => set("show", value)),
        ),
      ),
    prefs.mark !== undefined &&
      toggles(
        tr("Show Ishara on the desktop"),
        "",
        prefs.mark,
        attempt((on) => set("mark", on)),
      ),
    prefs.startAtLoginAvailable &&
      toggles(
        tr("Open at login"),
        "",
        prefs.startAtLogin,
        attempt((on) => call("startAtLogin", on).then(applyPrefs)),
      ),
  ];
}
const skillsLine = () =>
  tr("{count} skills, {on} on", {
    count: (prefs.skills || []).length,
    on: (prefs.skills || []).filter((s) => s.on).length,
  });
// The sections of Settings in Ishara's window: name, what it is set to.
const sections = () => [
  ["ai", tr("Your AI"), aiLine()],
  ["voice", tr("Voice"), voiceLine()],
  ["ask", tr("Ask before"), askLine()],
  [
    "access",
    tr("Access"),
    tr(accessOff() ? "Something is off" : "Everything is on"),
    accessOff(),
  ],
  ["skills", tr("Skills"), skillsLine()],
  ["theme", tr("Look"), themeLine()],
  ["shortcut", tr("Shortcut"), shortcutLine(), shortcutWarn()],
  ["general", tr("General"), tr("Where Ishara shows, open at login")],
  ["more", tr("More"), moreLine()],
  ["how", tr("How it works"), tr("Stop, pause and each mode")],
];
const pages = {
  how() {
    return [
      [
        "It acts while you watch.",
        "Touch the mouse or keyboard and it pauses.",
      ],
      ["Esc stops it,", "at any moment, from anywhere."],
      [
        "It asks before it sends, buys or deletes.",
        "A timer or the AI can never say yes for you.",
      ],
      [
        "Show only and Guide.",
        "Show only points at what it would do. Guide points at each step and waits while you do it.",
      ],
      [
        "Say where things go.",
        "What it sees and hears goes only to the AI and voice service named in Settings.",
      ],
    ].map(([lead, rest]) =>
      h("p.how", null, h("b", null, tr(lead)), " ", tr(rest)),
    );
  },
  main() {
    const [mode, ...where] = quickRows();
    return [
      section("ai", tr("Your AI"), aiLine()),
      section("voice", tr("Voice"), voiceLine()),
      mode,
      section("theme", tr("Look"), themeLine()),
      section("ask", tr("Ask before"), askLine()),
      section(
        "access",
        tr("Access"),
        tr(accessOff() ? "Something is off" : "Everything is on"),
        { warn: accessOff() },
      ),
      section("skills", tr("Skills"), skillsLine()),
      section("shortcut", tr("Shortcut"), shortcutLine(), {
        warn: shortcutWarn(),
      }),
      ...where,
      section("more", tr("More"), "", { value: moreLine() }),
    ];
  },
  ai() {
    const service = serviceFor(prefs.provider);
    const chat = prefs.provider === "chatgpt";
    const claude = prefs.provider === "claudecode";
    const list = claude
      ? claudeModels.map((m) => ({ ...m, connection: "claudecode" }))
      : chat
        ? chatModels.map((m) => ({ ...m, connection: "chatgpt" }))
        : (service?.models || []).filter(
            (m) => !m.live || m.id === prefs.model,
          );
    const current = prefs.provider + " " + prefs.model;
    const key = (m) => m.connection + " " + m.id;
    if (prefs.model && !list.some((m) => key(m) === current))
      list.push({
        connection: prefs.provider,
        id: prefs.model,
        name: modelName(prefs.model),
        detail: tr("The one you chose"),
      });
    const pair = livePair(prefs.provider);
    const live = isLive(prefs.provider);
    const name = tr(serviceName(prefs.provider));
    return [
      section(
        "switch",
        name,
        prefs.configured ? aiStatus() : tr("Not set up yet"),
        { value: tr("Switch") },
      ),
      list.length > 0 && h(".lab", null, tr("Model")),
      list.length > 0 &&
        choices(
          tr("Model"),
          list.map((m, i) => ({
            value: key(m),
            title: m.name,
            detail: tr(m.detail),
            badge: !i && list.length > 1 && !live && tr("Suggested"),
          })),
          current,
          attempt((value) => {
            const at = value.indexOf(" ");
            return connect(value.slice(0, at), value.slice(at + 1));
          }),
        ),
      (chat ||
        browsable.includes(prefs.provider) ||
        ["custom", "ollama"].includes(prefs.provider)) &&
        section("models", tr("More models"), ""),
      chat &&
        row(
          tr("Speed"),
          tr("Fast uses more of your plan"),
          segments(
            tr("Speed"),
            [
              ["", tr("Normal")],
              ["priority", tr("Fast")],
            ],
            prefs.speed === "ultrafast" ? "priority" : prefs.speed,
            attempt((value) => set("speed", value)),
          ),
        ),
      pair &&
        toggles(
          tr("Live conversation"),
          live
            ? tr("Your voice and screen go to {service} while you talk", {
                service: name,
              })
            : tr("Follows along as you talk. Costs more."),
          live,
          attempt((on) => {
            const next = on ? pair.live : pair.quiet;
            return connect(next.connection, next.id);
          }),
        ),
      row(
        tr("Used today"),
        prefs.usage.turns
          ? tr("Last one: {seconds} s, {turns} looks at the screen", {
              seconds: prefs.usage.seconds,
              turns: prefs.usage.turns,
            })
          : "",
        tr("{count} requests", { count: prefs.usage.requests }),
      ),
      row(
        tr("Ask me after"),
        tr("Requests a day"),
        segments(
          tr("Ask me after"),
          [
            ["0", tr("Never")],
            ["25", "25"],
            ["50", "50"],
            ["100", "100"],
            ["200", "200"],
          ],
          String(prefs.dailyLimit),
          attempt((value) => set("dailyLimit", +value)),
        ),
      ),
      prefs.agentsAvailable &&
        section(
          "agents",
          tr("Have a Claude plan?"),
          tr("Use Ishara from Claude Code. No API key."),
        ),
    ];
  },
  models() {
    const list = h("div", null, tip(tr("Looking…")));
    const find = h("input.find", {
      placeholder: tr("Search models"),
      "aria-label": tr("Search models"),
    });
    call("models").then(
      (models) => {
        find.oninput = () => {
          const query = find.value.trim().toLowerCase();
          const shown = models
            .filter((m) => m.id.toLowerCase().includes(query))
            .slice(0, 60);
          list.replaceChildren(
            shown.length
              ? choices(
                  tr("Model"),
                  shown.map((m) => ({
                    value: m.id,
                    title: modelName(m.id),
                    detail: modelName(m.id) === m.id ? "" : m.id,
                  })),
                  prefs.model,
                  attempt(async (id) => {
                    await connect(prefs.provider, id);
                    go("ai");
                  }),
                )
              : tip(tr("Nothing found. Only models that can see are listed.")),
          );
        };
        find.oninput();
      },
      (error) => list.replaceChildren(tip(tr(reason(error)), "warn")),
    );
    return [find, list];
  },
  switch() {
    const setup = (step) => () => call("openSetup", step).catch(fail);
    const local = opens(
      tr("On {computer}", { computer: here() }),
      tr("Private and free. One 1.9 GB download."),
      setup("local"),
    );
    // A copy built without the model's program can't offer it.
    call("onDevice", "check").then(
      (state) => state?.supported === false && local.remove(),
      () => {},
    );
    return [
      opens("ChatGPT", tr("Uses the plan you already have"), setup("chatgpt")),
      opens(
        "Claude",
        tr("Uses your Claude plan, through Claude Code"),
        setup("claude"),
      ),
      local,
      opens(
        tr("API key"),
        tr("OpenAI, Google, OpenRouter, Vercel and more"),
        setup("key"),
      ),
      opens(
        tr("Your own server"),
        tr("On your network or online"),
        setup("server"),
      ),
      tip(tr("Your current AI stays connected until the new one works.")),
    ];
  },
  voice() {
    return [
      toggles(
        tr("Voice"),
        tr(prefs.voice ? "Say it instead of typing" : "You can still type"),
        prefs.voice,
        attempt((on) => set("voice", on)),
      ),
      section("language", tr("Language"), languageName(prefs.language)),
      prefs.voice &&
        toggles(
          tr("Start listening when Ishara opens"),
          prefs.hears === "ai" &&
            tr(
              "Your voice and screen go to {service} until you stop. This can cost money.",
              { service: tr(serviceName(prefs.provider)) },
            ),
          prefs.autoListen,
          attempt((on) => set("autoListen", on)),
        ),
      prefs.voice &&
        prefs.hears !== "ai" &&
        toggles(
          tr("Only when I say “Ishara”"),
          tr("Ignores everything that doesn’t start with its name"),
          prefs.wakeWord,
          attempt((on) => set("wakeWord", on)),
        ),
      prefs.speak !== false &&
        toggles(
          tr("Speak Bangla with Google"),
          tr(
            prefs.hearingKey
              ? "This computer has no Bangla voice. Only the words of each Bangla answer go to Google, never your screen."
              : "This computer has no Bangla voice. Needs a Google key: Your AI → Switch → API key.",
          ),
          prefs.googleVoice === true,
          attempt((on) => {
            if (on && !prefs.hearingKey) return go("switch");
            return set("googleVoice", on);
          }),
        ),
      ...(prefs.voice && prefs.hears !== "ai"
        ? [
            h(".lab", null, tr("Who turns your voice into text")),
            choices(
              tr("Who turns your voice into text"),
              [
                {
                  value: "here",
                  title: here().replace(/^./, (c) => c.toUpperCase()),
                  detail: tr(
                    "Good for English. Weak in Bangla and many other languages.",
                  ),
                },
                {
                  value: "google",
                  title: "Google",
                  detail: tr(
                    prefs.hearingKey
                      ? "Understands Bangla well. What you say goes to Google while the microphone is on."
                      : "Understands Bangla well. Add a free Google key first: Your AI → Switch → API key.",
                  ),
                },
              ],
              prefs.hearing,
              attempt((who) => {
                if (who === "google" && !prefs.hearingKey) return go("switch");
                return set("hearing", who);
              }),
            ),
          ]
        : []),
      tip(
        prefs.hears === "google"
          ? tr("Answers to Ishara’s own questions are still heard only here.")
          : prefs.hears === "ai"
            ? tr("{service} hears you directly while you talk.", {
                service: tr(serviceName(prefs.provider)),
              })
            : tr(
                "Speech is turned into text on {computer}. The sound is never saved or sent.",
                { computer: here() },
              ),
      ),
    ];
  },
  language() {
    const find = h("input.find", {
      placeholder: tr("Search {count} languages", {
        count: prefs.languages.length,
      }),
      "aria-label": tr("Search languages"),
    });
    const list = h("div");
    const all = [
      {
        value: "auto",
        title: tr("Automatic"),
        detail: tr("Switches as you do"),
        badge: tr("Suggested"),
      },
      ...prefs.languages.map((l) => ({
        value: l.id,
        title: l.native || l.label,
        detail:
          l.whisper === false && prefs.hears === "here"
            ? tr("Typing only")
            : l.native && l.native !== l.label
              ? l.label
              : "",
      })),
    ];
    find.oninput = () => {
      const query = find.value.trim().toLowerCase();
      const shown = all.filter(
        (l) =>
          // Some have no name on this computer. A search by code finds them.
          (query || l.title !== l.value) &&
          (l.value + " " + l.title + " " + l.detail)
            .toLowerCase()
            .includes(query),
      );
      list.replaceChildren(
        shown.length
          ? choices(
              tr("Language"),
              shown,
              prefs.language,
              attempt((id) => set("language", id)),
            )
          : tip(tr("No language with that name.")),
      );
    };
    find.oninput();
    return [find, list];
  },
  theme() {
    return [
      row(
        tr("Window"),
        tr("Home and Settings. The bar stays night blue."),
        segments(
          tr("Window"),
          [
            ["", tr("System")],
            ["light", tr("Light")],
            ["dark", tr("Dark")],
          ],
          prefs.appearance || "",
          attempt((value) => set("appearance", value)),
        ),
      ),
      choices(
        tr("Look"),
        prefs.themes.map((t, i) => ({
          value: t.id,
          title: tr(t.name),
          detail: tr(t.detail),
          badge: i === 0 ? tr("Suggested") : "",
          swatch: t.id,
        })),
        prefs.theme || "",
        attempt((id) => set("theme", id)),
      ),
      tip(
        tr(
          "Every window, the bar and the marks on your screen change with it.",
        ),
      ),
    ];
  },
  ask() {
    const never = prefs.reviewMode === "never";
    return [
      choices(
        tr("Ask before"),
        [
          {
            value: "matters",
            title: tr("Only when it matters"),
            detail: tr("Moving, sending, buying, deleting or recording."),
            badge: tr("Suggested"),
          },
          {
            value: "all",
            title: tr("Every click and keystroke"),
            detail: tr("Slower. You approve each step."),
          },
          {
            value: "never",
            title: tr("Never"),
            detail: tr("Ishara acts without checking with you."),
          },
        ],
        prefs.reviewMode,
        attempt((mode) => set("reviewMode", mode)),
      ),
      tip(
        tr(
          never
            ? "A wrong click could send, buy or delete something. Stop still works at any time."
            : "You can always say or press Stop.",
        ),
        never && "warn",
      ),
    ];
  },
  access() {
    const note = tip(tr("The test stays on {computer}.", { computer: here() }));
    const test = btn("sec", tr("Test everything"), async () => {
      test.disabled = true;
      test.textContent = tr("Testing…");
      try {
        prefs.permissions = await call("testAccess");
        note.textContent = tr("Tested just now. Everything works.");
        note.className = "tip ok";
      } catch (error) {
        note.textContent = tr(reason(error));
        note.className = "tip warn";
      } finally {
        test.disabled = false;
        test.textContent = tr("Test everything");
      }
    });
    return [...accessRows().map((r) => r.node), note, two(test)];
  },
  shortcut() {
    if (prefs.shortcutFixed)
      return [
        tip(
          tr(
            "Your desktop doesn’t let apps set this. Add a shortcut in its keyboard settings that opens Ishara.",
          ),
        ),
      ];
    return [
      caps(prefs.shortcutKeys),
      tip(tr("Opens and hides Ishara from any app.")),
      prefs.holdToTalk !== undefined &&
        toggles(
          tr("Hold it to talk"),
          tr("Keep the keys down, speak, then let go"),
          prefs.holdToTalk,
          attempt((on) => set("holdToTalk", on)),
        ),
      two(btn("sec", tr("Change"), () => recordShortcut())),
    ];
  },
  more() {
    return [
      section(
        "commands",
        tr("What you can say"),
        tr("Quick commands that skip your AI"),
      ),
      prefs.privacy &&
        section(
          "privacy",
          tr("What your AI sees"),
          tr(
            prefs.view === "screen"
              ? "Whole screen"
              : "Only the window in front",
          ),
        ),
      prefs.agentsAvailable &&
        section("agents", tr("Other agents"), tr("Claude Code and others")),
      toggles(
        tr("Speak replies"),
        tr("Says what it did, in a voice on this computer"),
        prefs.speak,
        attempt((on) => set("speak", on)),
      ),
      row(
        tr("This conversation"),
        tr("Remembered for an hour, never saved"),
        btn(
          "sec",
          tr("Forget"),
          quietly(() => call("forget")),
        ),
      ),
      prefs.privacy &&
        toggles(
          tr("Know this computer"),
          tr(
            "Finds files and learns your apps, browser accounts, extensions and the sites you use. Your AI gets only what fits a request.",
          ),
          prefs.knows,
          attempt((on) => set("knows", on)),
        ),
      section(
        "memory",
        tr("Memory"),
        tr("{count} things", { count: prefs.memories.length }),
      ),
      section(
        "instructions",
        tr("Instructions"),
        tr("How Ishara should work with you"),
      ),
      prefs.privacy && section("notes", tr("Notes for one app"), ""),
      row(
        tr("Pause when I move the mouse"),
        "",
        segments(
          tr("Pause when I move the mouse"),
          [
            ["sensitive", tr("Easily")],
            ["standard", tr("Normal")],
            ["controller", tr("Less")],
          ],
          prefs.pointerMode,
          attempt((mode) => set("pointerMode", mode)),
        ),
      ),
      row(
        tr("Action speed"),
        "",
        segments(
          tr("Action speed"),
          [
            ["careful", tr("Careful")],
            ["normal", tr("Normal")],
            ["fast", tr("Fast")],
          ],
          prefs.pace,
          attempt((value) => set("pace", value)),
        ),
      ),
      toggles(
        tr("Use its own browser for websites"),
        tr(
          "You keep your mouse and go on working. Off: Ishara uses your browser.",
        ),
        prefs.beside,
        attempt((on) => set("beside", on)),
      ),
      prefs.beside &&
        toggles(
          tr("Show me the page while it works"),
          tr("It comes to the front when the work in it starts"),
          prefs.watch,
          attempt((on) => set("watch", on)),
        ),
      ...(prefs.beside ? chromeRows() : []),
      prefs.beside &&
        !prefs.chromeConnected &&
        row(
          tr("Ishara’s browser"),
          tr("Keeps its own sign-ins"),
          btn("sec", tr("Sign out and clear"), () =>
            quietly(() => call("clearBrowser")),
          ),
        ),
      toggles(
        tr("Sign what it sends"),
        tr("Messages and mail end with “Sent from Ishara agent”"),
        prefs.sign,
        attempt((on) => set("sign", on)),
      ),
      toggles(
        tr("Carry on by itself"),
        tr("After you moved the mouse, when it has been still for 4 seconds"),
        prefs.resume,
        attempt((on) => set("resume", on)),
      ),
      prefs.controlNames &&
        toggles(
          tr("Leave my mouse alone"),
          tr("Presses buttons without moving it, when an app allows that"),
          prefs.stillMouse,
          attempt((on) => set("stillMouse", on)),
        ),
      prefs.controlNames &&
        prefs.provider !== "minicpm" &&
        toggles(
          tr("Share button names"),
          tr("Helps your AI find things. Names can include private text."),
          prefs.shareControls,
          attempt((on) => set("shareControls", on)),
        ),
      row(
        tr("Menus in"),
        "",
        segments(
          tr("Menus in"),
          [
            ["", tr("Automatic")],
            ["en", "English"],
            ["bn", "বাংলা"],
            ["ko", "한국어"],
            ["zh-Hans", "简体中文"],
            ["zh-Hant", "繁體中文"],
          ],
          prefs.uiLanguage,
          attempt((value) => set("uiLanguage", value)),
        ),
      ),
      prefs.packaged && section("updates", tr("Updates"), moreLine()),
      opens(tr("Set up again"), "", () =>
        call("openSetup", "welcome").catch(fail),
      ),
    ];
  },
  general() {
    return quickRows();
  },
  commands() {
    const own = prefs.languages.find((l) => l.id === prefs.language)?.examples;
    return [
      h(
        ".cmds",
        null,
        ...[
          ...(own && prefs.language !== "en"
            ? own.map((text) => ["“" + text + "”", ""])
            : []),
          ["“Scroll down”", "Any page"],
          ["“Open Calculator”", "Any app"],
          ["“Open example.com”", "Any website"],
          ["“Click Save”", "Any button with one name"],
          ["“Press Command A”", "Any keys"],
          ["“Type Hello”", "Where you’re typing"],
          ["“Show numbers”", "Then “Click 6”"],
          ["“Point to the Search button”", ""],
          ["“Take a screenshot”", "To the clipboard"],
          ["“Record 10”", "Seconds of video"],
        ].map(([say, what]) =>
          h("div", null, h("bdi", null, say), h("span", null, tr(what))),
        ),
      ),
      tip(tr("These happen right away, without your AI.")),
    ];
  },
  memory() {
    const forgetAll = btn(
      "sec",
      tr("Reset memory"),
      quietly(() => set("memories", [])),
    );
    return [
      tip(
        tr(
          "Say “Remember that I use Chrome”. It stays on this computer and goes to your AI with each request.",
        ),
      ),
      ...prefs.memories.map((note) =>
        row(
          note,
          "",
          btn(
            "sec",
            tr("Remove"),
            quietly(() =>
              set(
                "memories",
                prefs.memories.filter((m) => m !== note),
              ),
            ),
          ),
        ),
      ),
      prefs.memories.length
        ? two(forgetAll)
        : tip(tr("Nothing is remembered yet.")),
      tip(
        tr(
          "Learned while working: names, sites, products and how you like things done. It stays on this computer, and your AI gets the facts that fit each request.",
        ),
      ),
      ...(prefs.learned || []).map((fact) =>
        row(
          fact,
          "",
          btn(
            "sec",
            tr("Remove"),
            quietly(() =>
              set(
                "learned",
                prefs.learned.filter((f) => f !== fact),
              ),
            ),
          ),
        ),
      ),
      prefs.learned?.length
        ? two(
            btn(
              "sec",
              tr("Forget what Ishara learned"),
              quietly(() => set("learned", [])),
            ),
          )
        : tip(tr("Nothing learned yet.")),
    ];
  },
  notes() {
    const area = h("textarea.area", {
      "aria-label": tr("Notes for one app"),
      placeholder: tr("Chrome: always open links in a new tab"),
      maxlength: 9000,
      dir: "auto",
    });
    area.value = prefs.appNotes.map((n) => n.app + ": " + n.text).join("\n");
    return [
      area,
      tip(
        tr(
          "One per line: the app, a colon, then your note. It’s sent to your AI only while that app is in front.",
        ),
      ),
      two(
        btn(
          "pri",
          tr("Save"),
          quietly(async () => {
            await set("appNotes", parseNotes(area.value));
            go("more");
          }),
        ),
      ),
    ];
  },
  agents() {
    const field = (label, text) => {
      const area = h("textarea.area", {
        "aria-label": label,
        readonly: "",
        dir: "ltr",
      });
      area.value = text;
      area.onfocus = () => area.select();
      return [row(label, "", ""), area];
    };
    const { claude, codex, json } = prefs.agentsCommand;
    return [
      toggles(
        tr("Let other agents use Ishara"),
        tr("They see what your AI sees, and you approve the same steps."),
        prefs.agents,
        attempt((on) => set("agents", on)),
      ),
      ...(prefs.agents
        ? [
            claudeRow(),
            tip(
              tr(
                "Run one of these once in a terminal. Then ask that agent to use Ishara.",
              ),
            ),
            ...field("Claude Code", claude),
            ...field("Codex", codex),
            ...field(tr("Cursor and others (mcp.json)"), json),
          ]
        : []),
    ];
  },
  privacy() {
    const area = h("textarea.area", {
      "aria-label": tr("Also hide windows with these words"),
      placeholder: tr("One word or name per line"),
      maxlength: 3000,
      dir: "auto",
    });
    area.value = prefs.privateWords.join("\n");
    return [
      choices(
        tr("What your AI sees"),
        [
          {
            value: "front",
            title: tr("Only the window in front"),
            detail: tr("Everything else is black in the picture."),
            badge: tr("Suggested"),
          },
          {
            value: "screen",
            title: tr("Whole screen"),
            detail: tr("Private windows are still blacked out."),
          },
        ],
        prefs.view,
        attempt((view) => set("view", view)),
      ),
      tip(
        tr(
          "Password managers, banks and credentials are hidden by their window name. One can be missed.",
        ),
      ),
      row(tr("Also hide windows with these words"), "", ""),
      area,
      two(
        btn(
          "pri",
          tr("Save"),
          quietly(async () => {
            const list = area.value.split("\n").map((w) => w.trim());
            await set("privateWords", list.filter(Boolean));
            go("more");
          }),
        ),
      ),
    ];
  },
  skills() {
    const all = prefs.skills || [];
    const off = () => all.filter((s) => !s.on).map((s) => s.id);
    // A picture for each skill: its kind of work, or a book for one you wrote.
    const picture = (s) => {
      const about = (s.apps.join(" ") + " " + s.name).toLowerCase();
      if (/clipchamp|video|premiere|capcut|davinci/.test(about)) return "film";
      if (/photoshop|figma|canva|illustrator|photo/.test(about)) return "image";
      if (/paint|draw|sketch/.test(about)) return "brush";
      return s.source === "own" ? "book" : "spark";
    };
    const item = (s) => {
      const toggle = h(
        "button.skill-switch",
        {
          role: "switch",
          "aria-checked": String(s.on),
          "aria-label": s.name,
        },
        h("span.sw"),
      );
      toggle.onclick = quietly(async () => {
        const next = toggle.getAttribute("aria-checked") !== "true";
        toggle.setAttribute("aria-checked", String(next));
        s.on = next;
        try {
          await set("skillsOff", off());
        } catch (error) {
          toggle.setAttribute("aria-checked", String(!next));
          s.on = !next;
          throw error;
        }
      });
      return h(
        ".skill",
        null,
        h("span.skill-icon", { "aria-hidden": "true" }, draw(picture(s))),
        h(
          ".skill-words",
          null,
          h("b", { dir: "auto" }, s.name),
          h("small", { dir: "auto" }, s.description),
        ),
        s.source === "own" &&
          h(
            "button.skill-remove",
            {
              "aria-label": tr("Remove") + " " + s.name,
              title: tr("Remove"),
              onclick: quietly(async () =>
                applyPrefs(await call("skill", "remove", s.id)),
              ),
            },
            draw("trash"),
          ),
        toggle,
      );
    };
    const built = all.filter((s) => s.source !== "own");
    const mine = all.filter((s) => s.source === "own");
    return [
      h(
        ".skill-intro",
        null,
        h("span.skill-icon.lead", { "aria-hidden": "true" }, draw("spark")),
        h(
          "p",
          null,
          tr(
            "A skill teaches Ishara one app or one kind of work, so it does it the way an expert would. It is advice, never orders: sending, deleting and paying still wait for you.",
          ),
        ),
      ),
      h(
        ".skill-actions",
        null,
        btn("pri", [draw("plus"), tr("New skill")], () => go("newskill")),
        btn(
          "sec",
          [draw("folder"), tr("Upload a skill (.md or .zip)")],
          quietly(async () => applyPrefs(await call("skill", "add"))),
        ),
      ),
      h("h3.skill-group", null, tr("Your skills")),
      mine.length
        ? h(".skill-list", null, ...mine.map(item))
        : h("p.skill-empty", null, tr("Skills you write or add show here.")),
      built.length && h("h3.skill-group", null, tr("Comes with Ishara")),
      built.length && h(".skill-list", null, ...built.map(item)),
      h(
        "p.skill-note",
        null,
        draw("lock"),
        h(
          "span",
          null,
          tr(
            "When a skill is used, its text goes to {service} with your request. Scripts inside a skill never run.",
            { service: tr(serviceName(prefs.provider)) },
          ),
        ),
      ),
    ].filter(Boolean);
  },
  newskill() {
    const labelled = (label, hint, control) =>
      h(
        "label.skill-field",
        null,
        h("span", null, label),
        control,
        hint && h("small", null, hint),
      );
    const name = h("input.skill-input", {
      placeholder: tr("Shop banners"),
      maxlength: 60,
      dir: "auto",
    });
    const when = h("textarea.skill-input", {
      placeholder: tr("When I ask for a banner or poster for my shop"),
      maxlength: 300,
      rows: 2,
      dir: "auto",
    });
    const steps = h("textarea.skill-input.tall", {
      placeholder: tr("Brand colour #1E40AF, font Poppins, logo top left."),
      maxlength: 20000,
      dir: "auto",
    });
    return [
      labelled(tr("Name"), "", name),
      labelled(tr("When to use it"), "", when),
      labelled(tr("Instructions"), tr("Don’t put passwords here."), steps),
      two(
        btn(
          "pri",
          tr("Save"),
          quietly(async () => {
            applyPrefs(
              await call("skill", "new", {
                name: name.value,
                description: when.value,
                instructions: steps.value,
              }),
            );
            go("skills");
          }),
        ),
      ),
    ];
  },
  instructions() {
    const area = h("textarea.area", {
      "aria-label": tr("Instructions"),
      placeholder: tr("For example: use metric units, and keep emails short."),
      maxlength: 3000,
      dir: "auto",
    });
    area.value = prefs.preferences;
    return [
      area,
      tip(
        tr("Sent to {service} with your requests. Don’t put passwords here.", {
          service: tr(serviceName(prefs.provider)),
        }),
      ),
      two(
        btn(
          "pri",
          tr("Save"),
          quietly(async () => {
            await set("preferences", area.value);
            go("more");
          }),
        ),
      ),
    ];
  },
  updates() {
    return [
      row("Ishara " + prefs.version, prefs.updateProgress, ""),
      prefs.packaged &&
        toggles(
          tr("Check every day"),
          "",
          prefs.automaticUpdates,
          attempt((on) => set("automaticUpdates", on)),
        ),
      two(
        btn(
          "sec",
          tr("Check now"),
          quietly(() => call("checkUpdates")),
        ),
      ),
    ];
  },
};
const titles = {
  ai: ["Your AI", "main"],
  models: ["More models", "ai"],
  switch: ["Switch AI", "ai"],
  voice: ["Voice", "main"],
  language: ["Language", "voice"],
  theme: ["Look", "main"],
  ask: ["Ask before", "main"],
  access: ["Access", "main"],
  shortcut: ["Shortcut", "main"],
  general: ["General", "main"],
  more: ["More", "main"],
  how: ["How it works", "main"],
  commands: ["What you can say", "more"],
  memory: ["Memory", "more"],
  notes: ["Notes for one app", "more"],
  agents: ["Other agents", "more"],
  privacy: ["What your AI sees", "more"],
  instructions: ["Instructions", "more"],
  skills: ["Skills", "main"],
  newskill: ["New skill", "skills"],
  updates: ["Updates", "more"],
};

let recording = false;
function stopRecording() {
  if (!recording) return;
  recording = false;
  window.removeEventListener("keydown", onShortcutKey, true);
}
async function onShortcutKey(event) {
  event.preventDefault();
  event.stopPropagation();
  if (event.code === "Escape") return cancelRecording();
  const keys = combo(event, prefs.platform);
  if (!keys) return;
  stopRecording();
  const result = await call("shortcut", "change", keys).catch(() => ({
    error: "unsuitable",
  }));
  if (!result?.error) return go("shortcut");
  const owner =
    result.owner === "input"
      ? tr("switching keyboards")
      : result.owner === "system" || !result.owner
        ? ""
        : result.owner;
  draw1(
    "Shortcut",
    "shortcut",
    result.keys?.length ? caps(result.keys) : caps([]),
    tip(
      result.error === "unsuitable"
        ? tr("Hold Control, Option or Command and press another key with it.")
        : owner
          ? tr("{app} already uses this one. Pick another.", { app: owner })
          : tr("Another app already uses this one. Pick another."),
      "warn",
    ),
    two(
      btn(
        "sec",
        tr("Keep {keys}", { keys: prefs.shortcutKeys.join(" ") }),
        () => go("shortcut"),
      ),
      btn("pri", tr("Try again"), () => recordShortcut()),
    ),
  );
}
function cancelRecording() {
  stopRecording();
  call("shortcut", "cancel");
  go("shortcut");
}
async function recordShortcut() {
  await call("shortcut", "record");
  recording = true;
  const box = caps([], "rec");
  box.append(tr("Press the keys you want"));
  draw1(
    "Shortcut",
    "shortcut",
    box,
    tip(
      tr(
        prefs.platform === "darwin"
          ? "Use Control, Option or Command with another key."
          : "Use Ctrl or Alt with another key.",
      ),
    ),
    two(btn("sec", tr("Cancel"), cancelRecording)),
  );
  window.addEventListener("keydown", onShortcutKey, true);
}
