// First-run setup, six steps in one frame: a picture on top, where you are,
// one thing to decide, and Back, Skip and Next. Choosing a way to connect an AI
// opens its own screens inside step 2. Every “no” and every failure has a way
// back, and no step turns anything on by itself: Skip leaves a setting off.
const $ = (id) => document.getElementById(id);
const view = $("view");
$("close").append(draw("close"));

let prefs,
  step = "welcome",
  // Opened from Settings to connect another AI, then closed again.
  single = false,
  // What stopped the current screen, if something did.
  trouble = "",
  token = 0,
  // Where Back and “done” lead when a screen was opened from another step.
  returnTo = "",
  // The AI picked on step 2, not yet connected.
  way = "",
  // Google was picked for hearing, and still needs its key.
  wantsGoogle = false,
  // Access the person pressed Turn on for, where the system can't say.
  pressedOn = {},
  // A press on “Turn on access” is waiting for a drag in System Settings.
  resume = "",
  recording = false,
  // Redraws the voice step when the talk key is being chosen.
  again,
  task = 0,
  taskDone = false,
  start,
  download,
  heading,
  subline;
const mac = () => prefs.platform === "darwin";
const here = () =>
  tr(
    mac()
      ? "this Mac"
      : prefs.platform === "win32"
        ? "this PC"
        : "this computer",
  );
const announce = (text) => ($("live").textContent = text);

/* The picture on top climbs with each step. */
const mark = (cx, cy, size) => {
  const s = size / 108;
  return `<g transform="translate(${cx - 64 * s} ${cy - 64 * s}) scale(${s})"><rect x="10" y="10" width="108" height="108" rx="32" fill="url(#obt)"/><rect x="11" y="11" width="106" height="106" rx="31" fill="none" stroke="url(#obr)" stroke-width="2"/><g class="w" opacity=".95"><rect x="26" y="56" width="7" height="18" rx="3.500"/><rect x="37" y="46" width="7" height="38" rx="3.500"/><rect x="48" y="36" width="7" height="58" rx="3.500"/></g><path class="ar" d="M62 38l40 33-16 2 10 20-8 4-10-20-13 12z"/></g>`;
};
const arrow = (x, y, s) =>
  `<path class="ar" transform="translate(${x} ${y}) scale(${s})" d="M0 0l40 33-16 2 10 20-8 4-10-20-13 12z"/>`;
// Voice bars along the bottom. They are the peaks of the climb.
const bars = (top, gap = 60, cls = "") => {
  let out = "";
  for (let i = 0, x = 14; x < 712; i++, x += 12) {
    if (Math.abs(x - 360) < gap) continue;
    const wave = 0.4 + 0.6 * Math.abs(Math.sin(i * 0.47) * Math.cos(i * 0.13));
    const edge = Math.max(0.25, 1 - Math.abs(x - 360) / 420);
    const tall = Math.round(top * wave * edge);
    out += `<rect x="${x}" y="${120 - tall}" width="6" height="${tall}" rx="3" opacity="${(0.1 + 0.3 * edge).toFixed(2)}"/>`;
  }
  return `<g class="w ${cls}">${out}</g>`;
};
const pictures = {
  1: () => `${bars(70)}${mark(360, 54, 76)}`,
  2: () =>
    `${bars(40, 220)}<g class="s" stroke-width="1.5" opacity=".4"><path d="M190 40 322 54M280 86 322 62M398 62 440 86M398 54 530 40"/></g>${[
      [150, 24, 1],
      [240, 70, 0],
      [440, 70, 0],
      [530, 24, 0],
    ]
      .map(
        ([x, y, on]) =>
          `<rect x="${x}" y="${y}" width="56" height="38" rx="10" class="${on ? "w" : "s"}" opacity="${on ? 0.9 : 0.55}" stroke-width="1.8"/><path class="s" stroke="${on ? "var(--color-accent)" : "var(--color-text)"}" stroke-width="2" opacity="${on ? 1 : 0.55}" d="M${x + 14} ${y + 15}h28M${x + 14} ${y + 24}h16"/>`,
      )
      .join("")}${mark(360, 56, 70)}`,
  3: () => `${bars(112, 56, "lv")}${mark(360, 54, 66)}`,
  4: () =>
    `${bars(34, 150)}<path class="s" stroke-width="3.5" d="M284 30v-14h24M436 16h24v14M460 82v14h-24M308 96h-24V82" opacity=".9"/>${mark(360, 56, 60)}${arrow(446, 62, 0.5)}`,
  5: () =>
    `${bars(34, 0)}${mark(150, 56, 64)}<path class="s" stroke-width="2.5" stroke-dasharray="2 9" opacity=".7" d="M206 60C290 20 380 96 500 60"/><rect x="520" y="38" width="96" height="40" rx="20" class="w" opacity=".92"/><g class="glide">${arrow(574, 56, 0.5)}</g>`,
  6: () =>
    `<g class="s" opacity=".3" stroke-width="1.5"><circle cx="360" cy="56" r="64"/><circle cx="360" cy="56" r="104"/><circle cx="360" cy="56" r="150"/></g>${bars(30, 70)}${mark(360, 56, 80)}`,
};
function art(n) {
  const drawing = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  drawing.setAttribute("viewBox", "0 0 720 120");
  drawing.setAttribute("preserveAspectRatio", "xMidYMid slice");
  drawing.setAttribute("aria-hidden", "true");
  drawing.innerHTML = `<defs><linearGradient id="obt" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" style="stop-color:color-mix(in srgb,var(--color-sky) 55%,var(--color-text))"/><stop offset=".5" style="stop-color:var(--color-sky)"/><stop offset="1" style="stop-color:var(--color-indigo)"/></linearGradient><linearGradient id="obr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--color-text)"/><stop offset=".6" style="stop-color:var(--color-text);stop-opacity:0"/></linearGradient></defs>${pictures[n]()}`;
  return h(".ob-art", { style: `--up:${((n - 1) / 5).toFixed(2)}` }, drawing);
}

/* One frame for every screen. */
const link = (text, onclick) => h("button.link", { onclick }, text);
const primary = (text, onclick, props) =>
  btn("pri", text, onclick, { id: "next", ...props });
// Back is there on every step but the first, and on the ways to connect an AI.
const foot = (...right) =>
  h(
    ".foot.in.d3",
    null,
    !(step === "welcome" || (single && step === start)) &&
      round("back", tr("Back"), "back", goBack),
    h("span.gap"),
    ...right,
  );
const ctl = (...nodes) => h(".ob-ctl.in.d3", null, ...nodes);
function frame(title, text, body, bottom) {
  const n = Steps.frame(step);
  const order = tr("Step {now} of {total}", {
    now: n,
    total: Steps.order.length,
  });
  announce(title + ". " + text + (single ? "" : " " + order));
  heading = h("h1.in.d1", { tabindex: "-1" }, title);
  subline = h("p.sub.in.d2", { id: "sub" }, text);
  return h(
    ".ob",
    null,
    art(single ? 2 : n),
    h(
      ".ob-body",
      null,
      !single &&
        h(
          ".ob-prog.in",
          {
            role: "progressbar",
            "aria-valuemin": 1,
            "aria-valuemax": Steps.order.length,
            "aria-valuenow": n,
            "aria-label": tr("Setup progress"),
          },
          ...Steps.order.map((_, i) =>
            h("i" + (i + 1 < n ? ".done" : i + 1 === n ? ".now" : "")),
          ),
        ),
      !single && h("p.ob-cap.in", null, order),
      h(".ob-head", null, heading, subline),
      body,
    ),
    bottom,
  );
}
// The screens for connecting an AI say copy(...), then what goes in the middle,
// then their buttons. This puts them in the frame.
const copy = (title, text) => ({ title, text });
function show(first, ...nodes) {
  const parts = nodes.filter(Boolean);
  const bottom = parts.pop();
  view.replaceChildren(frame(first.title, first.text, ctl(...parts), bottom));
}

const line = (state, title, detail, right) => {
  const node = h(
    ".ln",
    null,
    h("span.st" + (state ? "." + state : "")),
    words(title, detail),
    h("span.r", null, right),
  );
  node.state = (next, text) => {
    node.firstChild.className = "st" + (next ? " " + next : "");
    if (text !== undefined) node.lastChild.textContent = text;
  };
  return node;
};
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
// A choice with its words: a radio button, or an icon where the list is long.
const option = (head, body, { big, icon } = {}) =>
  h(
    "button.ob-opt" + (big ? ".big" : ""),
    null,
    !icon && h("span.rd"),
    icon,
    h("span.tx", null, h("span.hd2", null, ...head), ...body),
    icon && h("span.rd"),
  );
const ready = (state, text, solo) =>
  h(
    "span.rdy",
    solo ? { style: "margin-left:auto" } : null,
    h("span.st" + (state ? "." + state : ""), { "aria-hidden": "true" }),
    text,
  );
const tile = (name, title, text) =>
  h(".ob-tile", null, draw(name), h("strong", null, title), h("p", null, text));
const numbered = (n, text) =>
  h(
    ".ln",
    null,
    h("span.ob-n", null, String(n)),
    h("div", null, h("strong", null, text)),
  );

function go(next, problem = "") {
  token++;
  trouble = problem;
  step = next;
  cancelRecording(false);
  sky.send("step", next);
  screens[next]();
  // Keyboard and screen reader start at the heading, then the main button.
  (view.querySelector("input") || heading)?.focus();
}
function after() {
  if (single) return sky.send("close");
  if (returnTo) return back();
  go(Steps.order[Steps.frame(step)]);
}
// Done with a screen that was opened from another step.
async function back() {
  const to = returnTo;
  returnTo = "";
  // A Google key was just added for hearing, so the choice made before it counts.
  if (wantsGoogle && prefs.hearingKey) {
    wantsGoogle = false;
    prefs = await sky.invoke("set", "hearing", "google");
  }
  go(to);
}
function goBack() {
  if (returnTo) return back();
  if (Steps.inside[step] === "ai") return go("ai");
  if (step === "practice") return go("try");
  go(Steps.order[Steps.frame(step) - 2]);
}
// The keys as they are printed, and as people say them.
const signs = { "⌃": "control", "⌥": "option", "⌘": "command", "⇧": "shift" };
const spelled = (keys) =>
  keys
    .map((key) => (signs[key] || key).replace(/^./, (c) => c.toUpperCase()))
    .join(" + ");
const say = (text) => "“" + text + "”";
const spoken = () => prefs.voice;
// The way each AI is called in step 2, and which of them is connected now.
const ways = {
  chatgpt: "chatgpt",
  claudecode: "claude",
  here: "local",
  custom: "server",
};
const connected = () => (prefs.configured ? ways[prefs.provider] || "key" : "");

const screens = {
  welcome() {
    view.replaceChildren(
      frame(
        tr("Welcome to Ishara"),
        tr(
          "Say what you want, or type it. Ishara sees your screen and does the clicking.",
        ),
        ctl(
          h(
            ".ob-tiles",
            null,
            tile(
              "mic",
              tr("Say it"),
              tr("Press a key and talk, or type in the bar."),
            ),
            tile(
              "screen",
              tr("It sees"),
              tr("Ishara looks at your screen to find the right button."),
            ),
            tile(
              "pointer",
              tr("It clicks"),
              tr(
                "It clicks and types for you, and asks before anything costly.",
              ),
            ),
          ),
          h(
            "p.ob-note",
            null,
            draw("lock"),
            tr("Nothing is installed or sent until you choose."),
          ),
        ),
        foot(primary(tr("Set up Ishara"), after)),
      ),
    );
  },
  ai() {
    const now = connected();
    way = way || now || (prefs.configured ? "" : "chatgpt");
    const done = (name) => now === name && ready("ok", tr("Connected"), true);
    const chatgpt = option(
      [
        "ChatGPT",
        h("em", null, tr("Suggested")),
        now === "chatgpt" && ready("ok", tr("Connected")),
      ],
      [
        h(
          "p",
          null,
          tr(
            "Sign in with the account you have. Requests count toward your plan.",
          ),
        ),
        h("p.go", null, tr("Your screen and requests go to OpenAI.")),
      ],
      { big: true },
    );
    const claude = option(
      ["Claude", done("claude")],
      [h("p", null, tr("Uses your Claude plan, through Claude Code"))],
      { icon: draw("chat") },
    );
    const local = option(
      [
        tr("Keep it on {computer}", { computer: here() }),
        done("local") || ready("no", tr("1.9 GB download"), true),
      ],
      [
        h(
          "p",
          null,
          tr("Private and free. Nothing leaves {computer}.", {
            computer: here(),
          }),
        ),
      ],
      { icon: draw("here") },
    );
    const key = option(
      [
        tr("Use an API key"),
        done("key") || ready("no", tr("Needs a key"), true),
      ],
      [
        h(
          "p",
          null,
          tr(
            "OpenAI, Google and more. Goes to the company that issued the key.",
          ),
        ),
      ],
      { icon: draw("key") },
    );
    const server = option(
      [tr("Connect your own server"), done("server")],
      [
        h(
          "p",
          null,
          tr("Ollama, LM Studio or vLLM. Goes to the address you enter."),
        ),
      ],
      { icon: draw("server") },
    );
    const group = choose(
      h(".ob-ctl.in.d3", { "aria-label": tr("Your AI") }),
      [
        { value: "chatgpt", node: chatgpt },
        { value: "claude", node: claude },
        { value: "local", node: local },
        { value: "key", node: key },
        { value: "server", node: server },
      ],
      way,
      (value) => {
        way = value;
      },
    );
    group.replaceChildren(
      chatgpt,
      h(".ob-list", null, claude, local, key, server),
    );
    // A copy built without the model's program can't offer it.
    sky.invoke("onDevice", "check").then(
      (state) => {
        if (state?.supported !== false) return;
        local.disabled = true;
        local.remove();
        if (way === "local") way = "chatgpt";
      },
      () => {},
    );
    view.replaceChildren(
      frame(
        tr("Choose your AI"),
        tr(
          "It reads your screen and works out the steps. You can switch any time.",
        ),
        group,
        foot(
          link(tr("Skip"), after),
          // Choosing nothing new, or the one already connected, just goes on.
          primary(tr("Next"), () =>
            !way || way === connected() ? after() : go(way),
          ),
        ),
      ),
    );
  },
  voice() {
    if (prefs.platform === "linux" && !prefs.packagedVoice) {
      view.replaceChildren(
        frame(
          tr("Set up your voice"),
          tr(
            "Talk to Ishara, and hear it answer. You can change all of this later.",
          ),
          ctl(
            h(
              ".ob-card",
              null,
              row(
                tr("Voice needs one more step"),
                tr(
                  "The built-in voice isn’t in the Linux app yet. You can add it with a short guide, or type for now.",
                ),
                btn("sec.sm", tr("Open the guide"), () =>
                  sky.invoke("getKey", "voiceGuide"),
                ),
              ),
            ),
          ),
          foot(primary(tr("Type for now"), withoutVoice)),
        ),
      );
      return;
    }
    const keys = prefs.shortcutKeys;
    const card = h(".ob-card");
    const slot = h("div");
    let main;
    const sync = () => {
      const needsKey = prefs.voice && wantsGoogle && !prefs.hearingKey;
      main.textContent = tr(needsKey ? "Add a Google key" : "Next");
      main.onclick = needsKey
        ? () => {
            returnTo = "voice";
            go("key");
          }
        : after;
    };
    const talk = () =>
      row(tr("Talk key"), tr("Press, then talk"), [
        recording
          ? h("span.ob-rec", null, tr("Press the keys you want"))
          : keys.length > 0 &&
            h("span.ob-keys", null, ...keys.map((k) => h("kbd", null, k))),
        !prefs.shortcutFixed &&
          btn("sec.sm", tr(recording ? "Cancel" : "Change"), () =>
            recording ? cancelRecording() : record(),
          ),
      ]);
    const speak = toggles(
      tr("Speak replies"),
      tr("Ishara answers out loud"),
      prefs.speak,
      async (on) => {
        prefs = await sky.invoke("set", "speak", on);
      },
    );
    const how = row(tr("Voice"), tr("How replies sound"), tr("A man’s voice"));
    const fill = () =>
      card.replaceChildren(
        control,
        ...(prefs.voice ? [talk(), speak, how] : []),
      );
    const control = toggles(
      tr("Voice control"),
      tr("Talk instead of typing"),
      prefs.voice,
      async (on) => {
        prefs = await sky.invoke("set", "voice", on);
        fill();
        sync();
      },
    );
    again = (problem) => {
      slot.replaceChildren(problem && tip(problem, "warn"));
      fill();
    };
    const hearing = choose(
      h(".ob-stack", { "aria-label": tr("Who turns your speech into text") }),
      [
        {
          value: "here",
          node: option(
            [
              tr("On {computer}", { computer: here() }),
              h("em", null, tr("Suggested")),
            ],
            [
              h(
                "p",
                null,
                tr(
                  "Your speech becomes text here. Sound never leaves {computer}.",
                  {
                    computer: here(),
                  },
                ),
              ),
            ],
          ),
        },
        {
          value: "google",
          node: option(
            ["Google"],
            [
              h(
                "p",
                null,
                tr("Sound goes to Google to become text. Needs a Google key."),
              ),
            ],
          ),
        },
      ],
      wantsGoogle || (prefs.hearing === "google" && prefs.hearingKey)
        ? "google"
        : "here",
      async (value) => {
        wantsGoogle = value === "google" && !prefs.hearingKey;
        // Google hears nothing until its key is here. Nothing is saved before.
        if (!wantsGoogle) prefs = await sky.invoke("set", "hearing", value);
        sync();
      },
    );
    fill();
    main = primary(tr("Next"), after);
    view.replaceChildren(
      frame(
        tr("Set up your voice"),
        tr(
          "Talk to Ishara, and hear it answer. You can change all of this later.",
        ),
        h(".ob-cols.ob-ctl.in.d3", null, h("div", null, card, slot), hearing),
        foot(link(tr("Skip"), withoutVoice), main),
      ),
    );
    sync();
  },
  async chatgpt() {
    if (trouble) {
      show(
        copy(
          tr("ChatGPT isn’t connected yet"),
          tr("Nothing has changed. You can try again or choose another way."),
          true,
        ),
        h(".card.in.d2", null, line("no", tr("Sign in"), tr(trouble))),
        foot(
          link(tr("Choose another way"), () => go("ai")),
          primary(tr("Try again"), () => go("chatgpt")),
        ),
      );
      return;
    }
    const add = line(
      "go",
      tr("Add the ChatGPT connector"),
      tr("A small helper from OpenAI"),
    );
    const sign = line("", tr("Sign in"), tr("Opens in your browser"));
    const pick = line(
      "",
      tr("Pick the best model on your plan"),
      tr("Needs to see the screen and answer quickly"),
    );
    const bar = h("i");
    const progress = h(".prog", { hidden: true }, bar);
    const next = primary(tr("Continue"), after, { disabled: true });
    show(
      copy(
        tr("Connecting ChatGPT"),
        tr("Ishara handles each of these for you."),
        true,
      ),
      h(".card.in.d2", null, add, progress, sign, pick),
      foot(next),
    );
    const mine = token;
    const current = () => mine === token;
    onConnector = ({ done, total }) => {
      if (!current()) return;
      progress.hidden = false;
      bar.style.width = (100 * done) / total + "%";
      add.lastChild.textContent = tr("{done} of {total} MB", {
        done: Math.round(done / 1e6),
        total: Math.round(total / 1e6),
      });
    };
    try {
      await sky.invoke("connector");
      if (!current()) return;
      progress.hidden = true;
      add.state("ok", tr("Added"));
      sign.state("go", tr("Waiting for you"));
      const models = await sky.invoke("account", true);
      if (!current()) return;
      sign.state("ok", tr("Signed in"));
      pick.state("go");
      const best =
        chatModels
          .map((m) => models.find((x) => x.id === m.id))
          .find(Boolean) || models[0];
      if (!best)
        throw Error("Your plan has no model that can see the screen yet.");
      prefs = await sky.invoke("connect", {
        connection: "chatgpt",
        model: best.id,
      });
      if (!current()) return;
      pick.state("ok", modelName(best.id));
      view.querySelector("h1").textContent = tr("ChatGPT is connected");
      $("sub").textContent = tr(
        "Ishara picked {model}. You can change it in Settings.",
        { model: modelName(best.id) },
      );
      next.disabled = false;
      next.focus();
    } catch (error) {
      if (current()) go("chatgpt", reason(error));
    }
  },
  async claude() {
    const find = line("go", "Claude Code", tr("The program from Anthropic"));
    const sign = line("", tr("Sign in"), tr("You do this in Claude Code"));
    const next = primary(tr("Continue"), after, { disabled: true });
    const buttons = h(".row");
    show(
      copy(
        tr("Connecting Claude"),
        tr(
          "Ishara uses the Claude Code you signed in to. It never sees your password.",
        ),
        true,
      ),
      h(".card.in.d2", null, find, sign),
      buttons,
      foot(
        link(tr("Choose another way"), () => go("ai")),
        next,
      ),
    );
    const mine = token;
    const current = () => mine === token;
    const again = primary(tr("Try again"), () => go("claude"));
    try {
      const { installed, signedIn } = await sky.invoke("claudeStatus");
      if (!current()) return;
      find.state(installed ? "ok" : "no");
      if (!installed) {
        sign.lastChild.textContent = "";
        $("sub").textContent = tr(
          "Install Claude Code from Anthropic’s page, sign in there once, then come back and try again.",
        );
        return buttons.replaceChildren(
          link(tr("Open the page"), () => sky.invoke("getKey", "claudecode")),
          again,
        );
      }
      sign.state(signedIn ? "ok" : "no");
      if (!signedIn) {
        $("sub").textContent = tr(
          "Open a terminal, type claude, sign in there, then come back and try again.",
        );
        return buttons.replaceChildren(again);
      }
      prefs = await sky.invoke("connect", {
        connection: "claudecode",
        model: claudeModels[0].id,
      });
      if (!current()) return;
      view.querySelector("h1").textContent = tr("Claude is connected");
      $("sub").textContent = tr(
        "Ishara picked {model}. You can change it in Settings.",
        { model: claudeModels[0].name },
      );
      next.disabled = false;
      next.focus();
    } catch (error) {
      if (!current()) return;
      sign.state("no");
      $("sub").textContent = tr(reason(error));
      buttons.replaceChildren(again);
    }
  },
  async local() {
    const memory = line("", tr("Enough memory"), " ");
    const storage = line("", tr("Enough storage"), " ");
    const model = line(
      "",
      "Qwen3-VL 2B",
      tr(
        "Good at questions and simple steps. ChatGPT does better at longer tasks.",
      ),
      "1.9 GB",
    );
    const bar = h("i");
    const next = primary(tr("Download"), null, { disabled: true });
    show(
      copy(
        tr("Private on {computer}", { computer: here() }),
        tr("Your screen and voice stay here. Works offline once downloaded."),
        true,
      ),
      h(".card.in.d2", null, memory, storage, model, h(".prog", null, bar)),
      foot(next),
    );
    const mine = token;
    const gb = (bytes) => (bytes / 1e9).toFixed(1);
    const update = (state) => {
      if (mine !== token) return;
      const { memory: ram, storage: free, needs } = state;
      memory.querySelector("small").textContent = tr("Needs {size} GB", {
        size: needs.memory,
      });
      memory.state(ram >= needs.memory ? "ok" : "no", Math.round(ram) + " GB");
      const room = state.have ? true : free >= needs.storage;
      storage.querySelector("small").textContent = room
        ? tr("Needs {size} GB free", { size: needs.storage })
        : tr("Free {size} GB, then check again", {
            size: Math.ceil((needs.storage - free) * 10) / 10,
          });
      storage.state(
        room ? "ok" : "no",
        tr("{size} GB free", { size: Math.floor(free) }),
      );
      bar.style.width = (100 * state.done) / (state.total || 1) + "%";
      next.disabled = false;
      const amount = tr("{done} of {total} GB", {
        done: gb(state.done),
        total: gb(state.total),
      });
      if (state.state === "ready") {
        model.state("ok", tr("Ready"));
        bar.style.width = "100%";
        next.textContent = tr("Continue");
        next.onclick = async () => {
          next.disabled = true;
          await use();
          after();
        };
      } else if (state.state === "getting") {
        model.state("go", amount);
        next.textContent = tr("Continue while it downloads");
        next.onclick = async () => {
          await use();
          after();
        };
      } else if (state.state === "checking") {
        model.state("go", tr("Checking"));
        next.textContent = tr("Continue while it downloads");
      } else {
        const stopped = ["stopped", "failed", "changed"].includes(state.state);
        model.state(
          stopped ? "no" : "",
          stopped ? amount : gb(state.total) + " GB",
        );
        if (stopped)
          $("sub").textContent = tr(
            "The download stopped. What’s here is kept. Check your internet connection, then carry on.",
          );
        next.textContent = tr(
          !room ? "Check again" : stopped ? "Resume" : "Download",
        );
        if (!state.supported) {
          $("sub").textContent = tr(
            "This needs the Ishara app for macOS or Windows. Connect Ollama or another server instead.",
          );
          next.textContent = tr("Choose another way");
          next.onclick = () => go("ai");
        } else if (ram < needs.memory) {
          $("sub").textContent = tr(
            "This model needs more memory than {computer} has. ChatGPT or an API key works well here.",
            { computer: here() },
          );
          next.textContent = tr("Choose another way");
          next.onclick = () => go("ai");
        } else
          next.onclick = () =>
            sky.invoke("onDevice", room ? "download" : "check").then(update);
      }
    };
    const use = async () => {
      prefs = await sky.invoke("connect", {
        connection: "here",
        model: "qwen3-vl-2b",
      });
    };
    download = update;
    update(await sky.invoke("onDevice", "check"));
  },
  key() {
    let service,
      choice,
      mine = token;
    const field = h("input.field", {
      type: "text",
      "aria-label": tr("API key"),
      placeholder: tr("Paste a key"),
      autocomplete: "off",
      spellcheck: "false",
    });
    const tag = h("span.tag");
    const note = h("div");
    const below = h("div");
    const next = primary(
      tr("Continue"),
      async () => {
        next.disabled = true;
        next.textContent = tr("Checking…");
        try {
          prefs = await sky.invoke("connect", {
            connection: choice.connection,
            model: choice.id,
            key: field.value.trim(),
          });
          field.value = "";
          if (mine === token) after();
        } catch (error) {
          if (mine !== token) return;
          tag.replaceChildren(h("i.st.no"), tr("Not accepted"));
          note.replaceChildren(
            h("p.tip.warn", { role: "alert" }, tr(reason(error))),
          );
          next.textContent = tr("Try again");
          next.disabled = false;
        }
      },
      { disabled: true },
    );
    function pick(found) {
      service = found;
      tag.replaceChildren(h("i.st.ok"), service.name);
      privacy();
      choice = service.models[0];
      below.replaceChildren(
        choices(
          tr("Model"),
          service.models.map((m, i) => ({
            value: m.connection + " " + m.id,
            title: m.name,
            detail: tr(m.detail),
            badge: !i && service.models.length > 1 && tr("Suggested"),
          })),
          choice.connection + " " + choice.id,
          (value) => {
            choice = service.models.find(
              (m) => m.connection + " " + m.id === value,
            );
          },
        ),
      );
      next.disabled = false;
    }
    function privacy() {
      note.replaceChildren(
        safe(
          service?.name === "Google"
            ? tr(
                "Encrypted on {computer}. Only ever sent to Google. On its free plan, Google may use what you send to improve its products.",
                { computer: here() },
              )
            : service
              ? tr(
                  "Encrypted on {computer}. Only ever sent to {service}, never to Ishara.",
                  { computer: here(), service: service.name },
                )
              : tr(
                  "Encrypted on {computer}. Only ever sent to the service it belongs to.",
                  { computer: here() },
                ),
        ),
      );
    }
    function read() {
      const value = field.value.trim();
      // Keys stay hidden once something is there.
      field.type = value ? "password" : "text";
      service = choice = null;
      tag.replaceChildren();
      next.disabled = true;
      next.textContent = tr("Continue");
      privacy();
      const known = recognize(value);
      if (known.service)
        return pick(services.find((s) => s.name === known.service));
      if (known.ask)
        return below.replaceChildren(
          h(
            ".from",
            null,
            tr("A few services use keys like this. Which one is yours from?"),
            h(
              ".chips",
              null,
              ...known.ask.map((name) =>
                h(
                  "button",
                  {
                    onclick: () => pick(services.find((s) => s.name === name)),
                  },
                  name,
                ),
              ),
            ),
          ),
        );
      below.replaceChildren(
        h(
          ".from",
          null,
          known.unknown
            ? tr("Ishara doesn’t recognize this key. It works with keys from")
            : tr("Works with keys from these. Choose one to get a key."),
          h(
            ".chips",
            null,
            ...services.map((s) =>
              h(
                "button",
                { onclick: () => sky.invoke("getKey", s.keyPage) },
                s.name,
              ),
            ),
          ),
        ),
      );
    }
    field.oninput = read;
    field.onkeydown = (event) => {
      if (event.key === "Enter" && !next.disabled) next.click();
    };
    show(
      copy(
        tr("Paste your API key"),
        tr(
          "Ishara works out who it’s from and suggests a model. You’ll find more in Settings.",
        ),
        true,
      ),
      h(".card.in.d2", null, h(".keyw", null, field, tag), note, below),
      returnTo === "voice" &&
        tip(
          tr(
            "A Google key also connects Google as your AI. You can switch back any time in Settings.",
          ),
        ),
      foot(next),
    );
    read();
  },
  server() {
    const mine = token;
    const address = h("input.field", {
      "aria-label": tr("Server address"),
      placeholder: "http://192.168.1.20:11434/v1",
      autocomplete: "off",
      spellcheck: "false",
    });
    const key = h("input.field.short", {
      type: "password",
      "aria-label": tr("Key, only if your server needs one"),
      placeholder: tr("Key, only if your server needs one"),
      autocomplete: "off",
    });
    const tag = h("span.tag");
    const note = h("div");
    const below = h("div");
    const next = primary(tr("Connect"), connect, { disabled: true });
    let chosen;
    function read() {
      chosen = null;
      const value = address.value.trim();
      const local = /^http:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::|\/|$)/i;
      const open = /^http:/i.test(value) && !local.test(value);
      tag.replaceChildren();
      below.replaceChildren();
      key.hidden = false;
      next.disabled = !/^https?:\/\/[^/\s]+/i.test(value);
      next.textContent = tr("Connect");
      next.onclick = connect;
      note.replaceChildren(
        safe(
          open
            ? tr(
                "This address isn’t encrypted. Fine at home, but others on a shared network could see what’s sent.",
              )
            : tr(
                "Your screen and requests go only to this address. Voice stays on {computer}.",
                { computer: here() },
              ),
          open,
        ),
      );
    }
    async function connect() {
      next.disabled = true;
      tag.replaceChildren(h("i.st.go"), tr("Testing"));
      below.replaceChildren();
      const tested = address.value.trim();
      try {
        const { models, root } = await sky.invoke(
          "inspectServer",
          tested,
          key.value,
        );
        if (mine !== token || tested !== address.value.trim()) return;
        const usable = models.filter((m) => m.sees !== false);
        if (!usable.length)
          throw Error(
            "None of its models can see pictures. Load one that can.",
          );
        tag.replaceChildren(h("i.st.ok"), tr("Connected"));
        key.hidden = true;
        chosen = usable[0].id;
        below.replaceChildren(
          choices(
            tr("Model"),
            models.slice(0, 40).map((m, i) => ({
              value: m.id,
              title: m.id,
              detail: tr(
                m.sees
                  ? "Can see your screen. Passed a quick test."
                  : m.sees === false
                    ? "Can’t see pictures, so it can’t help on screen."
                    : "Not tested yet.",
              ),
              badge: !i && m.sees && tr("Suggested"),
              disabled: m.sees === false,
            })),
            chosen,
            (id) => {
              chosen = id;
            },
          ),
        );
        next.textContent = tr("Continue");
        next.onclick = async () => {
          next.disabled = true;
          try {
            prefs = await sky.invoke("connect", {
              connection: "custom",
              model: chosen,
              key: key.value,
              address: root,
            });
            key.value = "";
            if (mine === token) after();
          } catch (error) {
            problem(error);
          }
        };
      } catch (error) {
        if (mine === token && tested === address.value.trim()) problem(error);
        return;
      }
      next.disabled = false;
    }
    function problem(error) {
      const text = reason(error);
      const silent = text === tr("No answer from this address.");
      tag.replaceChildren(
        h("i.st.no"),
        tr(silent ? "No answer" : "Not connected"),
      );
      below.replaceChildren(
        h(
          ".from",
          { role: "alert" },
          silent
            ? tr(
                "Nothing answered there. Check that the server is on, allows connections from other computers, and is on the same network.",
              )
            : tr(text),
        ),
      );
      next.disabled = false;
      next.textContent = tr("Try again");
      next.onclick = connect;
    }
    address.oninput = read;
    for (const field of [address, key])
      field.onkeydown = (event) => {
        if (event.key === "Enter" && !next.disabled) next.click();
      };
    show(
      copy(
        tr("Connect your own server"),
        tr(
          "Anything that speaks the OpenAI API works, like Ollama, LM Studio or vLLM.",
        ),
        true,
      ),
      h(".card.in.d2", null, h(".keyw", null, address, tag), key, note, below),
      foot(next),
    );
    if (prefs.customBaseUrl) address.value = prefs.customBaseUrl;
    read();
  },
  access() {
    const rows = [
      [
        "ctl",
        tr("Click and type"),
        tr("Only when you ask for something"),
        tr("Off. Ishara can explain and point, but can’t click."),
      ],
      [
        "scr",
        tr("See your screen"),
        tr("To find the right button, and to check its work"),
        tr("Off. Ishara can’t find things on your screen."),
      ],
      ...(prefs.voice
        ? [
            [
              "mic",
              tr("Hear you"),
              tr("While voice is on. Speech turns into text on {computer}", {
                computer: here(),
              }),
              tr("Off. Ishara can’t hear you, so type instead."),
            ],
          ]
        : []),
    ];
    const missing = lacking();
    const off = trouble === "off" && missing.length > 0;
    const list = rows.map(([kind, title, detail, none]) => {
      if (allowed(kind))
        return h(
          ".ln",
          null,
          h("span.st.ok"),
          words(title, detail),
          h("span.r", null, tr("On")),
        );
      return h(
        "button.ln",
        { onclick: () => turnOn(kind) },
        h("span.st" + (off ? ".no" : "")),
        words(title, off ? none : detail),
        h("span.r", null, h("span.btn.sec.sm", null, tr("Turn on"))),
      );
    });
    const service = serviceName(prefs.provider);
    view.replaceChildren(
      frame(
        tr(off ? "Some access is still off" : "Allow what Ishara needs"),
        tr(
          off
            ? "Turn them on now, or carry on and do it later."
            : "Ishara asks first, so nothing happens without your say-so.",
        ),
        ctl(
          h(".ob-card", null, ...list),
          off
            ? h(
                "p.ob-warn",
                null,
                h("span.st.no", { "aria-hidden": "true" }),
                tr(
                  "Without these, Ishara can explain and point. It can’t click or find things. Turn them on in Settings any time.",
                ),
              )
            : h(
                "p.ob-note",
                null,
                draw("lock"),
                (mac() ? tr("Your Mac asks for each one.") + " " : "") +
                  (!prefs.configured
                    ? tr(
                        "Your screen goes to your AI only while Ishara works on a request.",
                      )
                    : prefs.provider === "here"
                      ? tr(
                          "Your screen stays on {computer}, and is only looked at while Ishara works on a request.",
                          { computer: here() },
                        )
                      : tr(
                          "Your screen goes to {service} only while Ishara works on a request.",
                          { service: tr(service) },
                        )),
              ),
        ),
        foot(
          !off &&
            missing.length > 0 &&
            link(tr("Not now"), () => go("access", "off")),
          missing.length > 0 && !off
            ? primary(tr("Turn on access"), () => turnOn())
            : primary(tr("Next"), after),
        ),
      ),
    );
  },
  try() {
    const undo = spoken()
      ? tr("Say “Switch it back” to undo")
      : tr("Type “Switch it back” to undo");
    const level = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    level.setAttribute("viewBox", "0 0 40 24");
    level.setAttribute("aria-hidden", "true");
    level.style.cssText = "height:24px;width:40px";
    level.innerHTML =
      '<g class="w" fill="var(--color-text)" opacity=".7"><rect x="2" y="9" width="5" height="6" rx="2.500"/><rect x="11" y="4" width="5" height="16" rx="2.500"/><rect x="20" y="1" width="5" height="22" rx="2.500"/><rect x="29" y="7" width="5" height="10" rx="2.500"/></g>';
    view.replaceChildren(
      frame(
        tr("Try your first request"),
        tr(
          spoken()
            ? "Say it or type it. It happens on your real desktop and is easy to undo."
            : "Type it. It happens on your real desktop and is easy to undo.",
        ),
        ctl(
          h(
            ".ob-bar",
            null,
            h(
              ".ob-mini",
              null,
              h("img", { src: "../assets/icon.svg", alt: "" }),
              tr("Turn on dark mode"),
              spoken() && level,
            ),
          ),
          h(
            ".ob-card",
            null,
            numbered(1, tr("Ishara looks at your screen")),
            numbered(2, tr("It switches the look to dark")),
            numbered(3, undo),
          ),
        ),
        foot(
          link(tr("Skip"), () => go("ready")),
          primary(tr("Try it"), () => go("practice")),
        ),
      ),
    );
  },
  practice() {
    view.replaceChildren(
      frame(
        tr("Try your first request"),
        tr("Follow the panel on your desktop."),
        null,
        foot(primary(tr("Continue"), () => go("ready"))),
      ),
    );
    task = 0;
    coach(false);
  },
  ready() {
    const { input, screen, mic } = prefs.permissions;
    const seen =
      prefs.platform !== "darwin" || (input === "ready" && screen === "ready");
    const hears = !prefs.voice || !mac() || mic === "ready";
    const fix = (text, to) =>
      h(
        "button.ob-fix",
        { onclick: () => go(to) },
        h("i.st.no"),
        text,
        " ",
        h("u", null, tr("Turn on")),
      );
    const fixes = [
      prefs.voice ? null : fix(tr("Voice is off."), "voice"),
      prefs.configured ? null : fix(tr("No AI yet."), "ai"),
      seen && hears ? null : fix(tr("Screen access is off."), "access"),
    ].filter(Boolean);
    const keys = prefs.shortcutKeys;
    const tray = mac();
    view.replaceChildren(
      frame(
        tr("Ishara is ready"),
        keys.length
          ? tr("Press {keys} whenever you need it.", { keys: spelled(keys) })
          : tr("Open it from the tray whenever you need it."),
        ctl(
          h(
            ".ob-tiles",
            null,
            tile(
              "bar",
              tr("Ask bar"),
              keys.length
                ? tr("Press {keys} anywhere, then say or type.", {
                    keys: spelled(keys),
                  })
                : tr("Open it from the tray, then say or type."),
            ),
            tile(
              "window",
              tr(tray ? "Menu bar" : "Tray"),
              tr(
                tray
                  ? "Pause, change settings or quit from the top of your screen."
                  : "Pause, change settings or quit from the corner of your screen.",
              ),
            ),
            tile(
              "home",
              tr("Home"),
              tr("Your team, past requests and settings in one window."),
            ),
          ),
          fixes.length > 0 && h(".ob-fixes", null, ...fixes),
          prefs.startAtLoginAvailable &&
            h(
              ".ob-card",
              null,
              toggles(
                tr("Open at login"),
                tr("So Ishara is ready when you are"),
                prefs.startAtLogin,
                async (on) => {
                  prefs = await sky.invoke("startAtLogin", on);
                },
              ),
            ),
        ),
        foot(
          primary(tr("Start using Ishara"), () =>
            sky.invoke("setup", "finish"),
          ),
        ),
      ),
    );
  },
};

/* Voice */
// Skipping the voice leaves it off, and every later step says type.
async function withoutVoice() {
  prefs = await sky.invoke("set", "voice", false);
  after();
}
// The talk key is chosen here as it is in Settings: press the keys you want.
async function record() {
  await sky.invoke("shortcut", "record");
  recording = true;
  window.addEventListener("keydown", onShortcutKey, true);
  again();
}
function cancelRecording(redraw = true) {
  if (!recording) return;
  recording = false;
  window.removeEventListener("keydown", onShortcutKey, true);
  sky.invoke("shortcut", "cancel");
  if (redraw) again();
}
async function onShortcutKey(event) {
  event.preventDefault();
  event.stopPropagation();
  if (event.code === "Escape") return cancelRecording();
  const keys = combo(event, prefs.platform);
  if (!keys) return;
  recording = false;
  window.removeEventListener("keydown", onShortcutKey, true);
  const result = await sky
    .invoke("shortcut", "change", keys)
    .catch(() => ({ error: "unsuitable" }));
  if (!result?.error) {
    prefs = await sky.invoke("settings");
    return go("voice");
  }
  const owner =
    result.owner === "input"
      ? tr("switching keyboards")
      : result.owner === "system" || !result.owner
        ? ""
        : result.owner;
  again(
    result.error === "unsuitable"
      ? tr("Hold Control, Option or Command and press another key with it.")
      : owner
        ? tr("{app} already uses this one. Pick another.", { app: owner })
        : tr("Another app already uses this one. Pick another."),
  );
}

/* Access */
const state = (kind) =>
  prefs.permissions[{ ctl: "input", scr: "screen", mic: "mic" }[kind]];
// Where the system can't say, pressing Turn on is as far as Ishara can know.
const allowed = (kind) =>
  state(kind) === "ready" ||
  (!mac() && state(kind) === "test" && !!pressedOn[kind]);
const lacking = () =>
  ["ctl", "scr", ...(prefs.voice ? ["mic"] : [])].filter((k) => !allowed(k));
// Asks for what is off, one at a time, only after the person pressed for it.
// Nothing is asked for by moving between steps.
async function turnOn(only) {
  resume = only ? "" : "all";
  try {
    for (const kind of only ? [only] : lacking()) {
      pressedOn[kind] = true;
      if (kind === "mic") {
        // macOS asks once. After a “no”, the switch is in System Settings.
        const closed = ["settings", "restricted"].includes(state(kind));
        prefs.permissions = await sky.invoke(
          "permissions",
          closed && mac() ? "mic" : "askMic",
        );
        continue;
      }
      prefs.permissions = await sky.invoke(
        "permissions",
        kind === "ctl" ? "input" : "screen",
      );
      // macOS wants Ishara dragged into a list. The window waits for that.
      if (mac() && !allowed(kind)) return sky.invoke("setup", "helper", kind);
    }
    prefs = await sky.invoke("settings");
  } catch {
    // Whatever failed, what is still off is shown, with a way to try again.
  }
  go("access", lacking().length ? "off" : "");
}

/* Practice */
const tasks = [
  {
    ask: "Turn on dark mode",
    text: "This one happens on your real computer, and it’s easy to undo.",
    done: ["Done", "Ask to switch it back whenever you like."],
  },
  {
    ask: "How do I make text bigger?",
    text: "Ask how, and it shows you where to click.",
    done: ["There it is", "Click it yourself, or ask Ishara to do it."],
  },
  {
    ask: "Put my screenshots in a folder",
    text: "Before it moves, sends or buys anything, it checks with you.",
    done: [
      "That’s all it takes",
      "Ishara always asks before a step like that.",
    ],
  },
];
function coach(done) {
  taskDone = done;
  const current = tasks[task];
  const phrase = say(tr(current.ask));
  sky.send("guide", {
    title: done
      ? tr(current.done[0])
      : tr(spoken() ? "Say {phrase}" : "Type {phrase}", { phrase }),
    text: tr(done ? current.done[1] : current.text),
    at: task,
    done,
    next: tr("Continue"),
    skip: tr("Skip"),
    back: tr("Back"),
  });
}
function coachButton(action) {
  if (step !== "practice") return;
  if (action === "back") {
    if (taskDone) return coach(false);
    if (!task) return go("try");
    task--;
    return coach(false);
  }
  if (++task >= tasks.length) return go("ready");
  coach(false);
}

let onConnector = () => {};
sky.on((name, data) => {
  if (name === "prefs") {
    prefs = data;
    document.documentElement.dataset.theme = data.theme || "";
  } else if (name === "go") {
    single = !!prefs?.onboarded && !["welcome", "mic", "voice"].includes(data);
    start = data;
    go(screens[data] ? data : Steps.stepFor(data));
  } else if (name === "connector") onConnector(data);
  else if (name === "onDevice" && step === "local") download?.(data);
  else if (name === "coach") coachButton(data);
  else if (name === "ended" && step === "practice") {
    if (["done", "reply"].includes(data) && !taskDone) coach(true);
  } else if (name === "granted" && step === "access") {
    sky.invoke("settings").then((next) => {
      prefs = next;
      // Pressing for everything carries on with the next one by itself.
      if (resume === "all") turnOn();
      else go("access", trouble);
    });
  }
});
$("close").onclick = () => sky.send("close");
document.onkeydown = (event) => {
  if (event.isComposing) return;
  if (event.key === "Enter" && event.target === heading)
    view.querySelector("#next")?.click();
};
// System Settings may have changed something while this window was away.
window.addEventListener("focus", async () => {
  if (!prefs) return;
  const before = JSON.stringify(prefs.permissions);
  prefs = await sky.invoke("settings");
  if (step === "access" && JSON.stringify(prefs.permissions) !== before)
    go("access", trouble);
});
Promise.all([sky.invoke("settings"), sky.invoke("setup", "begin")]).then(
  ([saved, wanted]) => {
    prefs = saved;
    setPlatform(prefs.platform);
    setUiLanguage(prefs.locale);
    single =
      prefs.onboarded &&
      !!wanted.step &&
      !["welcome", "mic", "voice"].includes(wanted.step);
    start = wanted.step;
    go(Steps.stepFor(wanted.step || "welcome"));
  },
);
