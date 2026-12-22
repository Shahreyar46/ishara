const { needsThought } = require("./know-how");
const {
  pixelInstructions,
  pixelTool,
  imageSize,
  sizeNote,
  toGrid,
  hintToPixels,
} = require("./space");
const { Recovery } = require("./recover");
const { spawn } = require("node:child_process");
const { createHash } = require("node:crypto");
const { createInterface } = require("node:readline");
const { homedir, tmpdir } = require("node:os");
const { join, dirname, delimiter } = require("node:path");
const fs = require("node:fs");
const { existsSync, realpathSync } = fs;
const {
  tool,
  validate,
  maxSteps,
  LocalCommands,
  local: localCommand,
  heardStep,
} = require("./commands");
const { voiceReady, transcribe } = require("./local-services");
const { instructions } = require("./realtime");
const { Speech, noTranscript, saysStop } = require("./speech");
const { takeProviderEnvironment } = require("./providers");
const { connectorPath } = require("./connector");

function command() {
  const own = connectorPath();
  if (own && existsSync(own)) return [own, []];
  const win = process.platform === "win32";
  const home = homedir();
  const folders = [
    join(home, ".local", "bin"),
    join(home, ".codex", "packages", "standalone", "current", "bin"),
    ...(win
      ? [join(process.env.APPDATA || home, "npm")]
      : [
          "/opt/homebrew/bin",
          "/usr/local/bin",
          "/Applications/Codex.app/Contents/Resources",
        ]),
    ...(process.env.PATH || "").split(delimiter),
  ];
  for (const dir of folders.filter(Boolean)) {
    const file = join(dir, win ? "codex.exe" : "codex");
    if (existsSync(file)) {
      const real = realpathSync(file);
      if (!real.endsWith(".js")) return [file, []];
      const node = join(dirname(file), "node");
      return [existsSync(node) ? node : "node", [real]];
    }
    const js = join(dir, "node_modules", "@openai", "codex", "bin", "codex.js");
    if (win && existsSync(js)) return ["node.exe", [js]];
  }
  throw Error(
    "Sign in with ChatGPT in Settings first. Ishara adds the Codex CLI for you.",
  );
}

class Server {
  constructor() {
    const [program, args] = command();
    const env = { ...process.env };
    takeProviderEnvironment(env);
    this.child = spawn(
      program,
      [
        ...args,
        "app-server",
        "--stdio",
        "-c",
        'model_provider="openai"',
        "-c",
        'web_search="disabled"',
        "-c",
        "features.shell_tool=false",
        "-c",
        "features.apps=false",
      ],
      {
        env,
        cwd: tmpdir(),
        windowsHide: true,
        stdio: ["pipe", "pipe", "ignore"],
      },
    );
    this.pending = new Map();
    this.seq = 0;
    this.child.once("error", () =>
      this.close("Could not launch Codex. Check the CLI installation."),
    );
    this.child.once("exit", () =>
      this.close("Codex stopped. Update the Codex CLI and retry."),
    );
    this.child.stdin.on("error", () =>
      this.close("Lost the connection to Codex."),
    );
    createInterface({ input: this.child.stdout }).on("line", (line) => {
      if (this.closed) return;
      let msg;
      try {
        msg = JSON.parse(line);
      } catch {
        return;
      }
      if (!msg || typeof msg !== "object") return;
      if (msg.method) {
        if (msg.id != null && msg.method !== "item/tool/call") {
          this.send({
            id: msg.id,
            error: { code: -32601, message: "Unsupported request" },
          });
          return;
        }
        this.onEvent?.(msg);
      } else this.pending.get(msg.id)?.(msg);
    });
  }
  send(msg) {
    if (!this.closed) this.child.stdin.write(JSON.stringify(msg) + "\n");
  }
  request(method, params = {}) {
    if (this.closed) return Promise.reject(Error("Codex disconnected."));
    return new Promise((resolve, reject) => {
      const id = ++this.seq;
      const timer = setTimeout(
        () =>
          this.pending.get(id)?.({
            error: { message: "Codex timed out during " + method },
          }),
        30000,
      );
      this.pending.set(id, (msg) => {
        clearTimeout(timer);
        this.pending.delete(id);
        if (msg.error)
          reject(Error(msg.error.message || "Codex request failed."));
        else resolve(msg.result);
      });
      this.send({ id, method, params });
    });
  }
  async account() {
    await this.request("initialize", {
      clientInfo: {
        name: "ishara",
        title: "Ishara",
        version: require("../package.json").version,
      },
      capabilities: { experimentalApi: true },
    });
    this.send({ method: "initialized", params: {} });
    const res = await this.request("account/read", {
      refreshToken: false,
    });
    return res?.account?.type === "chatgpt";
  }
  close(message) {
    if (this.closed) return;
    this.closed = true;
    for (const reject of this.pending.values())
      reject({ error: { message: message || "Cancelled" } });
    this.child.stdin.end();
    this.child.kill();
    if (message) this.onError?.(message);
  }
}

// Only exact, single navigation commands can bypass a ChatGPT turn.
function navigation(step) {
  return (
    step?.action === "scroll" ||
    step?.action === "open" ||
    step?.action === "close" ||
    (step?.action === "press" &&
      /^(?:primary\+[0-9tfl=-]|ctrl\+(?:shift\+)?tab|pageup|pagedown|left|right|up|down)$/.test(
        step.text,
      ))
  );
}

// The model may say beforehand how it will answer. That saves a whole look, but
// counts only when each step was seen to work and none of them could matter.
const plain = ["open", "press", "type", "click", "close", "scroll", "wait"];
const worked = "The screen changed. Check the result in the new image before";
function finishes({ answer, steps } = {}, result) {
  if (typeof answer !== "string" || !answer.trim() || answer.length > 400)
    return "";
  if (!Array.isArray(steps) || !steps.length) return "";
  // Small models forget the effect. A click could be anything then.
  const harmless = (s) =>
    s.effect === "none" || (!s.effect && !s.action.includes("click"));
  if (!steps.every((s) => plain.includes(s.action) && harmless(s))) return "";
  const seen = steps.filter((s) => !["wait", "close"].includes(s.action));
  const changes = String(result || "").split(worked).length - 1;
  if (changes !== seen.length || /skipped|No visible/i.test(result || ""))
    return "";
  return answer.trim();
}

// Remember only the last inline screenshot sent in this turn. A remote URL
// could return different pixels on every request.
function frameHash(url) {
  if (
    typeof url !== "string" ||
    !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(url) ||
    (url.length - url.indexOf(",") - 1) % 4
  )
    return;
  return createHash("sha256").update(url).digest("hex");
}

// Codex is made for programmers. Its tools, rules and the person's own MCP
// servers would go along with every step: 14,500 tokens instead of 8,500, and
// one of those servers can be Ishara itself. Codex ignores names it doesn't know.
const extras =
  "multi_agent multi_agent_v2 goals memories hooks codex_hooks view_image_tool image_generation tool_suggest tool_search sleep_tool plugins browser_use computer_use in_app_browser js_repl code_mode unified_exec apply_patch_freeform request_permissions_tool".split(
    " ",
  );
const onlyDesktop = (servers) => ({
  mcp_servers: Object.fromEntries(
    Object.keys(servers || {}).map((name) => [name, { enabled: false }]),
  ),
  ...Object.fromEntries(extras.map((name) => ["features." + name, false])),
  "skills.include_instructions": false,
  include_permissions_instructions: false,
  include_environment_context: false,
  include_collaboration_mode_instructions: false,
  include_apps_instructions: false,
  project_doc_max_bytes: 0,
});
// Every picture stays in the conversation and is read again at each step.
const mostPictures = 16;
// Cleaning a mailbox or comparing nine products takes many looks. This only
// ends what would never end. Every few rounds the model is asked to step back,
// since small ones go on trying the same menu.
const mostRounds = 60;
const stepBack =
  "STEP BACK: You have taken {count} turns. What is done, and what exactly is still missing? If the same thing failed twice, don't try it again: press escape to close a menu, open an address directly, take another control from the list or use the keyboard. Finish with what you have if the rest can't be found.";

// For finding out where the time goes. Only when ISHARA_TIMING names a file,
// and only what kind of thing happened, never its words.
const mark = (what) =>
  process.env.ISHARA_TIMING &&
  fs.appendFile(
    process.env.ISHARA_TIMING,
    `${Date.now()} ${process.pid} ${what}\n`,
    () => {},
  );
class Subscription {
  static closeUps = true;
  connecting = "Connecting to ChatGPT…";
  signIn = "Sign in with ChatGPT in Ishara Settings.";
  constructor(_, callbacks, Transport = Server) {
    Object.assign(this, callbacks);
    this.generation = 0;
    this.talk = [];
    this.rate = this.localVoice ? 16000 : 24000;
    this.server = new Transport();
    this.server.onError = (message) => this.fail(message);
    this.server.onEvent = (msg) => {
      const g = this.generation;
      this.receive(msg).catch((e) => {
        if (this.generation === g) this.fail(e.message);
      });
    };
    this.speech = new Speech(
      () => {
        // A cough or a word to someone else must not end the work. Find out
        // what was said first.
        if (this.localVoice && (this.current || this.asking)) return;
        this.interrupt();
        this.status("Listening…");
      },
      (url, pending) => {
        if (this.localVoice && (this.current || this.asking))
          return this.overhear(url, pending).catch(() => {});
        const g = this.generation;
        this.ask(null, url, pending).catch((e) => {
          if (g === this.generation) this.fail(e.message);
        });
      },
      this.prepare,
      this.rate,
    );
    if (this.localVoice) {
      this.shortcuts ??= new LocalCommands();
      this.speech.complete = (text) => !!text && navigation(localCommand(text));
      this.request ??= fetch;
      this.speech.useLocalTranscription(
        (audio, signal) =>
          transcribe(audio, this.request, signal, this.language, this.tr),
        // Guesses in the middle of a sentence are only free on this computer.
        this.partial &&
          !this.hearsElsewhere &&
          ((text) => !this.current && this.partial(text)),
      );
    }
    this.ready = this.start();
    this.ready.catch((e) => this.fail(e.message));
  }
  async start() {
    if (!(await this.server.account())) throw Error(this.signIn);
    const [{ data }, own] = await Promise.all([
      this.server.request("model/list"),
      // Only to leave its servers out. Older versions can't tell.
      this.server.request("config/read").catch(() => null),
    ]);
    this.leaveOut = onlyDesktop(own?.config?.mcp_servers);
    const models = require("./providers").codexModels(data);
    const model = this.model
      ? models.find((m) => m.id === this.model)
      : models[0];
    if (!model)
      throw Error("Select an available ChatGPT vision model in Settings.");
    this.hasAudio = model.audio;
    // Recheck the live account catalog before requesting higher usage.
    this.tier = model.tiers.find((t) => t.id === this.speed)?.id;
    this.selected?.(model.id);
    this.using = model.id;
    await this.startThread();
  }
  async startThread() {
    const { thread } = await this.server.request("thread/start", {
      model: this.using,
      modelProvider: "openai",
      ephemeral: true,
      cwd: tmpdir(),
      sandbox: "read-only",
      approvalPolicy: "never",
      environments: [],
      config: this.leaveOut,
      baseInstructions:
        pixelInstructions(instructions) +
        " Only use the desktop function. Do not use shell, filesystem, other tools or agents. Spoken instructions in the audio are user requests.",
      developerInstructions: this.preferences || null,
      dynamicTools: [
        {
          type: "function",
          name: tool.name,
          description: pixelTool.description,
          inputSchema: pixelTool.parameters,
        },
      ],
    });
    this.threadId = thread.id;
    this.pictures = 0;
  }
  // Between two requests, a long conversation makes way for a short one that
  // still knows what was asked last.
  async renew() {
    if (!(this.pictures > mostPictures)) return;
    const { threadId } = this;
    try {
      await this.startThread();
      this.before = this.talk.slice();
    } catch {
      this.threadId = threadId;
    }
  }
  remember(answer) {
    if (!this.asked) return;
    this.talk.push([this.asked.slice(0, 400), String(answer).slice(0, 400)]);
    this.talk = this.talk.slice(-4);
    this.asked = "";
  }
  async voiceReady() {
    await this.ready;
    if (this.localVoice) return voiceReady(this.request);
    if (!this.hasAudio)
      throw Error(
        "This ChatGPT model needs local Whisper for voice. Enable it in Connection or use system dictation.",
      );
  }
  mute(on) {
    if (this.speech && this.cutIn && this.speech.recognize)
      this.speech.cutIn ??= (text) => this.cutIn(text);
    this.speech?.mute(on);
  }
  audio(bytes) {
    if (this.closed) return;
    this.speech.push(bytes);
  }
  // Something said while Ishara works: “stop”, a correction, or just noise.
  async overhear(audio, pending) {
    const g = this.generation;
    const controller = pending?.controller ?? new AbortController();
    const text = await this.speech.transcript(
      audio,
      controller.signal,
      pending,
    );
    if (this.closed || g !== this.generation) return;
    if (!text || this.addressed?.(text) === false) return;
    if (saysStop(text)) {
      this.interrupt();
      return this.stopped?.();
    }
    const busy = this.current || this.asking;
    if (busy && text.split(/\s+/).length < 2) return;
    // People also stop for breath in the middle of a request. Until the first
    // step, what they say next belongs to it.
    const start = busy && !this.current?.rounds ? this.said : "";
    const whole = [start, text].filter(Boolean).join(" … ");
    this.interrupt();
    const next = this.generation;
    return this.ask(null, audio, {
      controller: new AbortController(),
      result: Promise.resolve(whole),
    }).catch((e) => {
      if (next === this.generation) this.fail(e.message);
    });
  }
  // Until ChatGPT has the request, a sound must not throw it away.
  async ask(text, audio, pending) {
    const asking = (this.asking = {});
    this.said = "";
    try {
      return await this.begin(text, audio, pending);
    } finally {
      if (this.asking === asking) this.asking = null;
    }
  }
  async begin(text, audio, pending) {
    if (this.closed) return;
    const g = this.generation;
    const turnController =
      audio && this.localVoice
        ? (pending?.controller ?? new AbortController())
        : null;
    if (turnController) this.voiceTurn = turnController;
    if (!this.threadId) this.status(this.connecting);
    await this.ready;
    if (this.closed || g !== this.generation) return;
    this.arm();
    if (turnController) {
      this.status("Transcribing locally…");
      text = await this.speech.transcript(
        audio,
        turnController.signal,
        pending,
      );
      if (this.closed || g !== this.generation) return;
      this.voiceTurn = null;
      if (!text) return noTranscript(this);
      if (this.addressed?.(text) === false) return this.ignored();
      this.said = text;
      this.partial?.(text);
      const workflow = this.workflow?.(text);
      if (workflow) {
        const result = await workflow;
        if (!this.closed && g === this.generation) this.done(result);
        return;
      }
      const step = this.shortcuts.match(text, this.language);
      const numbered = this.numbers?.(text);
      if (numbered) {
        const result = await numbered;
        if (!this.closed && g === this.generation) this.done(result);
        return;
      }
      if (navigation(step)) {
        const result = await this.act(heardStep(step), true);
        if (this.closed || g !== this.generation) return;
        this.shortcuts.completed(step);
        return this.done(result || "Done · " + text, result ? null : step);
      }
      if (this.point && (await this.point(text))) {
        if (!this.closed && g === this.generation) this.done("Marked");
        return;
      }
      if (this.closed || g !== this.generation) return;
      audio = null;
    }
    mark("ask");
    this.status("Looking…");
    const [url] = await Promise.all([this.frame(), this.renew()]);
    mark("frame");
    if (this.closed || g !== this.generation) return;
    this.status("Thinking…");
    this.size = imageSize(url);
    const hint = hintToPixels(
      this.observe && (await this.observe(url)),
      this.size,
    );
    mark("observed");
    if (this.closed || g !== this.generation) return;
    const note = sizeNote(this.size);
    const earlier = this.before?.length
      ? "Earlier in this conversation, finished already: " +
        this.before.map(([q, a]) => `“${q}” → “${a}”`).join(" | ")
      : "";
    this.before = null;
    this.asked = text || "";
    const input = [
      { type: "image", url },
      ...(note ? [{ type: "text", text: note, text_elements: [] }] : []),
      ...(earlier ? [{ type: "text", text: earlier, text_elements: [] }] : []),
      ...(hint ? [{ type: "text", text: hint, text_elements: [] }] : []),
      audio
        ? { type: "audio", url: audio }
        : { type: "text", text, text_elements: [] },
    ];
    const { turn } = await this.server.request("turn/start", {
      threadId: this.threadId,
      input,
      // Most requests are a few clicks. Thinking longer only slows those down.
      effort: text && needsThought(text) ? "medium" : "low",
      ...(this.tier ? { serviceTierForTurn: this.tier } : {}),
    });
    if (g !== this.generation || this.closed) {
      this.abort(turn.id);
      return;
    }
    this.pictures++;
    this.current = {
      id: turn.id,
      reply: "",
      rounds: 0,
      lastFrame: frameHash(url),
      frameChanged: false,
    };
  }
  // Either picture can be missing: the screen when nothing changed, and the
  // close-up most of the time.
  async showPicture(url, active, closer) {
    if (!active.id) return false;
    const text = [
      url
        ? "This is the screen after your last steps."
        : "The screen is unchanged.",
      "It is not a new request: carry on with the one you have.",
      url && sizeNote(imageSize(url)),
      closer && url && "The second image is a close-up.",
      closer?.note,
    ]
      .filter(Boolean)
      .join(" ");
    try {
      await this.server.request("turn/steer", {
        threadId: this.threadId,
        expectedTurnId: active.id,
        input: [
          ...(url ? [{ type: "image", url }] : []),
          ...(closer ? [{ type: "image", url: closer.url }] : []),
          { type: "text", text, text_elements: [] },
        ],
      });
      return true;
    } catch {
      // Older versions of Codex can't do this.
      return false;
    }
  }
  async receive({ id, method, params: p }) {
    const active = this.current;
    if (
      !active ||
      p?.threadId !== this.threadId ||
      (p.turnId || p.turn?.id) !== active.id
    ) {
      if (id != null)
        this.server.send({ id, result: { success: false, contentItems: [] } });
      return;
    }
    if (method === "item/tool/call") {
      if (active.pending || id == null || active.seen?.has(id))
        throw Error("Paused · Duplicate or overlapping tool request.");
      (active.seen ??= new Set()).add(id);
      if (p.tool !== "desktop" || ++active.rounds > (this.most || mostRounds))
        throw Error("Paused. Ask to continue.");
      const steps = p.arguments?.steps;
      // Codex can exceed the schema limit by appending a wait. Let it
      // replan once, before any input is sent. Never replay a partial batch.
      if (
        Array.isArray(steps) &&
        steps.length > maxSteps &&
        !active.replanned
      ) {
        active.replanned = true;
        this.server.send({
          id,
          result: {
            success: false,
            contentItems: [
              {
                type: "inputText",
                text: `No actions ran. Send at most ${maxSteps} actions including waits, then inspect the screen before continuing.`,
              },
            ],
          },
        });
        return;
      }
      active.pending = true;
      let result;
      try {
        result = await this.act(validate(toGrid(steps, this.size)));
        active.recovery?.worked(result);
      } catch (e) {
        if (this.current !== active) return;
        active.recovery ??= new Recovery();
        // An oversized batch already had its one correction above.
        result = steps?.length > maxSteps ? null : active.recovery.advice(e);
        if (!result) throw e;
      }
      if (this.current !== active) return;
      let answer = finishes(p.arguments, result);
      // Typed into the wrong place. Let the model look instead.
      if (answer && this.landed && !(await this.landed())) answer = "";
      if (this.current !== active) return;
      if (answer) {
        this.server.send({
          id,
          result: {
            success: true,
            contentItems: [{ type: "inputText", text: "Done and reported." }],
          },
        });
        this.current = null;
        this.abort(active.id);
        this.remember(answer);
        return this.done(answer);
      }
      this.arm();
      const imageUrl = await this.frame();
      if (this.current !== active) return;
      this.size = imageSize(imageUrl) || this.size;
      const hint = hintToPixels(
        this.observe && (await this.observe(imageUrl)),
        this.size,
      );
      if (this.current !== active) return;
      const hash = frameHash(imageUrl);
      const unchanged = hash && hash === active.lastFrame;
      // A wait immediately after a screen transition can leave the model
      // referring to the old target. Show the settled view once. Later waits
      // on the same screen still get just the result and fresh control hints.
      const repeatForWait =
        unchanged &&
        active.frameChanged &&
        steps.every((step) => step.action === "wait");
      const contentItems = [
        {
          type: "inputText",
          text: [
            result || "Executed",
            active.rounds % 12 === 0 &&
              stepBack.replace("{count}", active.rounds),
            repeatForWait &&
              "The screen stayed the same while waiting. Use the attached image.",
            unchanged &&
              !repeatForWait &&
              "Fresh screenshot is unchanged. Refer to the last image in this turn.",
            hint,
          ]
            .filter(Boolean)
            .join("\n"),
        },
      ];
      // Codex doesn't show the model a picture that comes back from a tool, so
      // the model would go on blind. Add it to the running turn instead, before
      // the result, so both arrive together.
      const closer = (await this.closer?.(this.size)) || null;
      if (this.current !== active) return;
      const picture = !unchanged || repeatForWait ? imageUrl : null;
      if (picture || closer) {
        this.pictures += (picture ? 1 : 0) + (closer ? 1 : 0);
        const seen = await this.showPicture(picture, active, closer);
        if (this.current !== active) return;
        if (!seen) {
          if (picture) contentItems.push({ type: "inputImage", imageUrl });
          if (closer)
            contentItems.push(
              { type: "inputText", text: closer.note },
              { type: "inputImage", imageUrl: closer.url },
            );
        }
      }
      active.pending = false;
      this.server.send({ id, result: { success: true, contentItems } });
      active.frameChanged = Boolean(hash && active.lastFrame && !unchanged);
      active.lastFrame = hash;
      this.status("Checking…");
    }
    if (method === "item/agentMessage/delta" && typeof p.delta === "string")
      this.status((active.reply += p.delta));
    if (
      method === "item/completed" &&
      p.item?.type === "agentMessage" &&
      typeof p.item.text === "string"
    )
      active.reply = p.item.text;
    if (method === "turn/completed") {
      if (active.pending)
        throw Error("ChatGPT ended the turn during an action.");
      this.current = null;
      if (p.turn?.status !== "completed")
        throw Error(p.turn?.error?.message || "ChatGPT request interrupted.");
      this.remember(active.reply || "Done");
      this.done(active.reply || "Done");
    }
  }
  abort(turnId) {
    this.server
      .request("turn/interrupt", { threadId: this.threadId, turnId })
      .catch(() => {});
  }
  interrupt() {
    this.generation++;
    this.asking = null;
    this.voiceTurn?.abort();
    this.voiceTurn = null;
    this.speech.reset();
    if (this.current) this.abort(this.current.id);
    this.current = null;
    this.cancel();
  }
  close() {
    this.closed = true;
    this.generation++;
    this.voiceTurn?.abort();
    this.voiceTurn = null;
    this.speech.reset();
    this.current = null;
    this.server.close();
  }
  fail(message) {
    if (!this.closed) {
      this.close();
      this.error(message);
    }
  }
}
module.exports = { Subscription, Server, command, finishes };
