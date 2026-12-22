// Claude as Ishara's AI, through the Claude Code program on this computer. The
// person installs it and signs in to it themselves. Ishara starts that program
// unchanged, never sees the sign-in, and offers one tool: the desktop.
//
// ChatGPT works through Codex the same way, so this class speaks the few
// messages that codex.js needs and everything else there is shared.
const { spawn, execFile } = require("node:child_process");
const { createServer } = require("node:http");
const { createInterface } = require("node:readline");
const { randomBytes, randomUUID, timingSafeEqual } = require("node:crypto");
const fs = require("node:fs");
const { homedir } = require("node:os");
const path = require("node:path");
const { takeProviderEnvironment } = require("./providers");
const { Subscription } = require("./codex");

const models = ["haiku", "sonnet", "opus"];
const missing =
  "Install Claude Code first. See “Use your Claude plan” in the guide.";
const signedOut = "Sign in to Claude Code first.";

function program(env = process.env, platform = process.platform) {
  const name = platform === "win32" ? "claude.exe" : "claude";
  return [
    path.join(homedir(), ".local", "bin"),
    "/opt/homebrew/bin",
    "/usr/local/bin",
    ...(env.PATH || env.Path || "").split(path.delimiter),
  ]
    .filter(Boolean)
    .map((folder) => path.join(folder, name))
    .find((file) => fs.existsSync(file));
}
// Its own settings and sign-in stay as they are. Only what belongs to a Claude
// Code that happens to have started Ishara is left out, and keys of others.
function environment(source = process.env) {
  const env = { ...source };
  takeProviderEnvironment(env);
  for (const name of Object.keys(env))
    if (/^CLAUDE/i.test(name) && name.toUpperCase() !== "CLAUDE_CONFIG_DIR")
      delete env[name];
  return env;
}
// Whether someone is signed in. Claude Code answers that itself.
function status(file = program(), run = execFile) {
  if (!file) return Promise.resolve({ installed: false, signedIn: false });
  return new Promise((resolve) =>
    run(
      file,
      ["auth", "status", "--json"],
      { env: environment(), timeout: 20000, windowsHide: true },
      (error, out) => {
        let signedIn = !error;
        try {
          signedIn = JSON.parse(out).loggedIn === true;
        } catch {}
        resolve({ installed: true, signedIn });
      },
    ),
  );
}

// What Codex calls an item is a block or an image here, and the other way round.
const picture = (url) => {
  const [, media_type, data] =
    /^data:(image\/\w+);base64,(.+)$/s.exec(url || "") || [];
  return data && { media_type, data };
};
function toBlocks(input) {
  return input.flatMap((part) => {
    if (part.type === "text") return [{ type: "text", text: part.text }];
    const source = picture(part.url);
    return source
      ? [{ type: "image", source: { type: "base64", ...source } }]
      : [];
  });
}
function toResult({ success, contentItems = [] }) {
  return {
    isError: success === false,
    content: contentItems.flatMap((item) => {
      if (item.type === "inputText") return [{ type: "text", text: item.text }];
      const source = picture(item.imageUrl);
      return source
        ? [{ type: "image", mimeType: source.media_type, data: source.data }]
        : [];
    }),
  };
}

// For finding out where the time goes. Only when ISHARA_TIMING names a file,
// and only what kind of thing happened, never its words.
const timing = process.env.ISHARA_TIMING;
const mark = (what) => {
  if (timing)
    fs.appendFile(timing, `${Date.now()} ${process.pid} ${what}\n`, () => {});
};
class ClaudeServer {
  constructor(folder, start = spawn, file = program()) {
    Object.assign(this, { folder, start, file });
    this.calls = new Map();
    this.seq = 0;
    this.turns = [];
    this.idle = Promise.resolve();
  }
  async account() {
    if (!this.file) throw Error(missing);
    return true;
  }
  async request(method, params = {}) {
    if (this.closed) throw Error("Claude Code stopped. Try again.");
    if (method === "model/list")
      return {
        data: models.map((model) => ({ model, inputModalities: ["image"] })),
      };
    if (method === "config/read") return { config: {} };
    if (method === "thread/start") return this.open(params);
    if (method === "turn/start") return this.turn(params);
    if (method === "turn/interrupt") return this.interrupt(params.turnId);
    // A picture may come back with a tool's result, so nothing has to be added
    // to a running turn.
    throw Error("Unsupported request");
  }
  // One process for the whole conversation. Starting one for every request
  // would cost seconds each time.
  async open(params) {
    this.end();
    this.tool = params.dynamicTools[0];
    this.threadId = randomUUID();
    const { port, token } = await this.listen();
    fs.mkdirSync(this.folder, { recursive: true });
    const write = (name, text) => {
      const file = path.join(this.folder, name);
      fs.writeFileSync(file, text, { mode: 0o600 });
      return file;
    };
    const servers = write(
      "brain.json",
      JSON.stringify({
        mcpServers: {
          ishara: {
            type: "http",
            url: `http://127.0.0.1:${port}/mcp`,
            // Read from the environment, so it is in no file.
            headers: { Authorization: "Bearer ${ISHARA_BRAIN}" },
          },
        },
      }),
    );
    const prompt = write(
      "brain.md",
      [params.baseInstructions, params.developerInstructions]
        .filter(Boolean)
        .join("\n\n"),
    );
    const child = (this.child = this.start(
      this.file,
      [
        "-p",
        "--input-format=stream-json",
        "--output-format=stream-json",
        "--verbose",
        "--include-partial-messages",
        "--model=" + params.model,
        "--effort=low",
        "--mcp-config=" + servers,
        "--strict-mcp-config",
        "--allowedTools=mcp__ishara__desktop",
        // None of its own tools, and none of the person's rules for coding.
        "--tools=",
        "--setting-sources=",
        "--disable-slash-commands",
        "--no-session-persistence",
        "--system-prompt-file=" + prompt,
      ],
      {
        cwd: this.folder,
        windowsHide: true,
        stdio: ["pipe", "pipe", "ignore"],
        env: {
          ...environment(),
          ISHARA_BRAIN: token,
          ENABLE_TOOL_SEARCH: "false",
          // No thinking before a step: it took 10 to 20 s a round, and the
          // steps are checked on the screen anyway.
          MAX_THINKING_TOKENS: "0",
          // The person may take a while to answer a question of Ishara's.
          MCP_TOOL_TIMEOUT: String(40 * 60000),
        },
      },
    ));
    const gone = () => {
      if (this.child === child && !this.closed)
        this.stop("Claude Code stopped. Try again.");
    };
    child.once("error", gone);
    child.once("exit", gone);
    child.stdin.on("error", gone);
    createInterface({ input: child.stdout }).on("line", (line) => {
      if (this.child !== child) return;
      let message;
      try {
        message = JSON.parse(line);
      } catch {
        return;
      }
      if (message.type === "control_response" && this.switching) {
        const { request_id: id, subtype } = message.response || {};
        const done = this.switching.get(id);
        if (done) return done(subtype === "success");
      }
      this.hear(message);
    });
    return { thread: { id: this.threadId } };
  }
  write(message) {
    this.child.stdin.write(JSON.stringify(message) + "\n");
  }
  // Change the model of the running program, with the conversation kept.
  // False when it is not one of the models, nothing runs or it does not answer.
  setModel(model) {
    const child = this.child;
    if (!child || this.closed || !models.includes(model))
      return Promise.resolve(false);
    const id = randomUUID();
    this.switching ||= new Map();
    return new Promise((resolve) => {
      const finish = (ok) => {
        clearTimeout(timer);
        this.switching.delete(id);
        resolve(ok);
      };
      const timer = setTimeout(() => finish(false), 2000);
      timer.unref?.();
      this.switching.set(id, finish);
      try {
        this.write({
          type: "control_request",
          request_id: id,
          request: { subtype: "set_model", model },
        });
      } catch {
        finish(false);
      }
    });
  }
  async turn({ input }) {
    // A message sent while the last answer is still being stopped would join it.
    await this.idle;
    if (this.closed) throw Error("Claude Code stopped. Try again.");
    const turn = { id: randomUUID(), reply: "" };
    this.idle = new Promise((done) => (turn.done = done));
    this.current = turn;
    mark("turn " + JSON.stringify(input).length);
    this.write({
      type: "user",
      message: { role: "user", content: toBlocks(input) },
    });
    return { turn: { id: turn.id } };
  }
  async interrupt(id) {
    const turn = this.current;
    if (turn?.id !== id) return {};
    turn.stopped = true;
    for (const [, call] of this.calls)
      call({ success: false, contentItems: [] });
    this.write({
      type: "control_request",
      request_id: randomUUID(),
      request: { subtype: "interrupt" },
    });
    // Should it never answer, the next request goes on without that.
    setTimeout(() => {
      if (this.current === turn) this.current = null;
      turn.done();
    }, 4000).unref?.();
    return {};
  }
  tell(method, params) {
    this.onEvent?.({
      method,
      params: { threadId: this.threadId, turnId: this.current?.id, ...params },
    });
  }
  hear(message) {
    const turn = this.current;
    if (!turn) return;
    const delta = message.event?.delta;
    if (message.type === "stream_event") {
      // Words before a tool call are no answer. Each message starts anew.
      if (message.event?.type === "message_start") {
        turn.reply = "";
        mark("model");
      }
      if (message.event?.content_block?.type === "tool_use") mark("tool-use");
      else if (message.event?.type === "content_block_start")
        mark("block " + message.event.content_block?.type);
      if (message.event?.type === "message_delta")
        mark("tokens " + (message.event.usage?.output_tokens ?? ""));
      if (delta?.type === "text_delta" && !turn.stopped) {
        turn.reply += delta.text;
        this.tell("item/agentMessage/delta", { delta: delta.text });
      }
      return;
    }
    if (message.type !== "result") return;
    mark("result");
    const text = String(message.result || turn.reply || "").trim();
    if (!turn.stopped && !message.is_error && text)
      this.tell("item/completed", { item: { type: "agentMessage", text } });
    if (!turn.stopped)
      this.tell("turn/completed", {
        turn: {
          id: turn.id,
          status: message.is_error ? "failed" : "completed",
          error: message.is_error ? { message: trouble(text) } : null,
        },
      });
    this.current = null;
    turn.done();
  }
  // The answer to a tool call, from codex.js.
  send({ id, result }) {
    this.calls.get(id)?.(result || { success: false });
  }
  call(args) {
    const turn = this.current;
    if (!turn || turn.stopped)
      return Promise.resolve(toResult({ success: false }));
    const id = ++this.seq;
    mark("call " + (args?.steps || []).map((s) => s.action).join(","));
    return new Promise((resolve) => {
      this.calls.set(id, (result) => {
        mark("back");
        this.calls.delete(id);
        resolve(toResult(result));
      });
      this.onEvent?.({
        id,
        method: "item/tool/call",
        params: {
          threadId: this.threadId,
          turnId: turn.id,
          tool: "desktop",
          arguments: args,
        },
      });
    });
  }
  // The desktop tool, for this one process. Only this computer can connect, and
  // only with the secret that process was given.
  async listen() {
    const token = randomBytes(32).toString("hex");
    const secret = Buffer.from("Bearer " + token);
    const server = (this.http = createServer(async (req, res) => {
      const reply = (code, body) => {
        res.writeHead(code, { "content-type": "application/json" });
        res.end(body ? JSON.stringify(body) : "");
      };
      const given = Buffer.from(req.headers.authorization || "");
      if (
        req.headers.origin ||
        given.length !== secret.length ||
        !timingSafeEqual(given, secret)
      )
        return reply(403);
      if (req.method !== "POST") return reply(405);
      let text = "";
      for await (const part of req.setEncoding("utf8"))
        if ((text += part).length > 512 * 1024) return reply(413);
      let message;
      try {
        message = JSON.parse(text);
      } catch {
        return reply(400);
      }
      if (message?.id === undefined || !message.method) return reply(202);
      const result = await this.answer(message);
      reply(200, {
        jsonrpc: "2.0",
        id: message.id,
        ...(result
          ? { result }
          : { error: { code: -32601, message: "Unknown method." } }),
      });
    }));
    // A question to the person can stay open for a long time.
    server.requestTimeout = 0;
    await new Promise((done, failed) =>
      server.once("error", failed).listen(0, "127.0.0.1", done),
    );
    return { port: server.address().port, token };
  }
  answer({ method, params }) {
    if (method === "initialize")
      return {
        protocolVersion: params?.protocolVersion || "2025-06-18",
        capabilities: { tools: {} },
        serverInfo: {
          name: "ishara",
          version: require("../package.json").version,
        },
      };
    if (method === "ping") return {};
    if (method === "tools/list")
      return {
        tools: [
          {
            name: this.tool.name,
            description: this.tool.description,
            inputSchema: this.tool.inputSchema,
          },
        ],
      };
    if (method === "tools/call" && params?.name === this.tool.name)
      return this.call(params.arguments || {});
  }
  end() {
    const { child, http } = this;
    this.child = this.http = null;
    for (const [, call] of this.calls) call({ success: false });
    this.current?.done();
    this.current = null;
    child?.stdin.end();
    child?.kill();
    http?.close();
    http?.closeAllConnections?.();
  }
  stop(message) {
    this.close();
    this.onError?.(message);
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    this.end();
  }
}
function trouble(text) {
  if (/log ?in|logged out|authenticat|OAuth|credential/i.test(text))
    return signedOut;
  return text || "Claude Code stopped. Try again.";
}
// The same as with ChatGPT, with another program behind it.
class ClaudeCode extends Subscription {
  connecting = "Connecting to Claude…";
  signIn = missing;
  constructor(_, callbacks, Transport) {
    super(
      _,
      callbacks,
      Transport ||
        class extends ClaudeServer {
          constructor() {
            super(callbacks.folder);
          }
        },
    );
  }
  // A simple request goes to a quicker model. Before the session starts it
  // only picks the model; after, the running session switches without a
  // restart, so nothing said so far is lost.
  async useModel(model) {
    if (!models.includes(model)) return false;
    if (!this.using) {
      this.model = model;
      return true;
    }
    if (this.using === model) return true;
    const switched = await this.server?.setModel?.(model);
    if (switched) this.using = model;
    return !!switched;
  }
}
// One question and a text answer, with no tools at all, such as to translate
// the team. The text goes in on stdin, never onto a command line.
function askOnce(
  text,
  { signal, folder, model = "haiku", start = spawn } = {},
) {
  const file = program();
  if (!file) return Promise.reject(Error(missing));
  return new Promise((resolve, reject) => {
    const child = start(
      file,
      [
        "-p",
        "--tools",
        "",
        "--model",
        model,
        "--no-session-persistence",
        "--output-format",
        "text",
      ],
      {
        cwd: folder,
        env: environment(),
        stdio: ["pipe", "pipe", "pipe"],
        windowsHide: true,
      },
    );
    let out = "";
    const timer = setTimeout(() => child.kill(), 300000);
    const stop = () => child.kill();
    signal?.addEventListener("abort", stop, { once: true });
    child.stdout.on("data", (d) => (out += d));
    child.on("error", reject);
    child.on("close", (code) => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", stop);
      if (code === 0 && out.trim()) resolve(out);
      else
        reject(
          Error(
            /not logged in|login/i.test(out)
              ? signedOut
              : "Claude Code didn't answer.",
          ),
        );
    });
    child.stdin.end(text);
  });
}
module.exports = {
  askOnce,
  ClaudeServer,
  ClaudeCode,
  program,
  status,
  environment,
  toBlocks,
  toResult,
  models,
};
