// Claude Code as the AI, with a stand-in for the program. Nothing is sent.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { EventEmitter } = require("node:events");
const { PassThrough } = require("node:stream");
const { setTimeout: wait } = require("node:timers/promises");
const {
  ClaudeCode,
  ClaudeServer,
  environment,
  status,
  toResult,
} = require("../app/claude-code");

const picture = "data:image/jpeg;base64,/9j/4AAQ";
function setup(t, callbacks = {}) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "ishara-claude-"));
  const seen = { done: [], errors: [], acts: [], written: [], starts: 0 };
  const start = (file, args, options) => {
    const child = new EventEmitter();
    seen.starts++;
    Object.assign(child, {
      stdin: new PassThrough(),
      stdout: new PassThrough(),
      kill() {},
    });
    child.stdin.on("data", (data) =>
      seen.written.push(...String(data).trim().split("\n").map(JSON.parse)),
    );
    Object.assign(seen, { child, args, env: options.env });
    return child;
  };
  const bot = new ClaudeCode(
    null,
    {
      folder,
      model: "sonnet",
      tr: (text) => text,
      arm() {},
      cancel() {},
      status() {},
      preferences: "Answer in Bangla.",
      frame: async () => picture,
      act: async (steps) => {
        seen.acts.push(steps);
        return "The screen changed. Check the result in the new image before continuing.";
      },
      done: (text) => seen.done.push(text),
      error: (text) => seen.errors.push(text),
      ...callbacks,
    },
    class extends ClaudeServer {
      constructor() {
        super(folder, start, "claude");
      }
    },
  );
  t.after(() => {
    bot.close();
    fs.rmSync(folder, { recursive: true, force: true });
  });
  const say = (message) =>
    seen.child.stdout.write(JSON.stringify(message) + "\n");
  const call = async (method, params, headers = {}) => {
    const { url } = JSON.parse(
      fs.readFileSync(path.join(folder, "brain.json"), "utf8"),
    ).mcpServers.ishara;
    return fetch(url, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + seen.env.ISHARA_BRAIN,
        ...headers,
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    });
  };
  return { bot, seen, say, call, folder };
}

test("Claude gets the screen, uses only the desktop and answers", async (t) => {
  const { bot, seen, say, call } = setup(t);
  await bot.ask("what is open?");
  await wait(20);
  const [{ message }] = seen.written;
  assert.deepEqual(message.content[0].source, {
    type: "base64",
    media_type: "image/jpeg",
    data: "/9j/4AAQ",
  });
  assert.equal(message.content.at(-1).text, "what is open?");
  // None of its own tools, and nothing of the person's setup for coding.
  for (const flag of ["--tools=", "--setting-sources=", "--strict-mcp-config"])
    assert(seen.args.includes(flag), flag);
  const { tools } = (await (await call("tools/list")).json()).result;
  assert.deepEqual(
    tools.map((tool) => tool.name),
    ["desktop"],
  );
  const reply = await call("tools/call", {
    name: "desktop",
    arguments: { steps: [{ action: "press", text: "enter", effect: "none" }] },
  });
  const { content } = (await reply.json()).result;
  assert.equal(seen.acts.length, 1);
  assert.match(content[0].text, /The screen changed/);
  say({ type: "stream_event", event: { type: "message_start" } });
  say({ type: "result", result: "Notepad.", is_error: false });
  await wait(20);
  assert.deepEqual(seen.done, ["Notepad."]);
  // The next request goes to the same, still warm program.
  await bot.ask("and now?");
  assert.equal(seen.starts, 1);
});

test("it acts without thinking first, as each round costs seconds", async (t) => {
  const { bot, seen } = setup(t);
  await bot.ask("pause the video");
  await wait(20);
  // Haiku wrote up to 8000 words of thinking before each click.
  assert.equal(seen.env.MAX_THINKING_TOKENS, "0");
});
test("only the program that was started can use the desktop", async (t) => {
  const { bot, seen, call, folder } = setup(t);
  await bot.ask("hello");
  const args = { name: "desktop", arguments: { steps: [] } };
  for (const headers of [
    { Authorization: "Bearer wrong" },
    { Origin: "https://example.com" },
  ])
    assert.equal((await call("tools/call", args, headers)).status, 403);
  assert.equal(seen.acts.length, 0);
  // The secret is in no file.
  for (const name of fs.readdirSync(folder))
    assert(
      !fs
        .readFileSync(path.join(folder, name), "utf8")
        .includes(seen.env.ISHARA_BRAIN),
    );
});

test("after Stop nothing more is done, and the next request waits its turn", async (t) => {
  const { bot, seen, say, call } = setup(t);
  await bot.ask("open the first one");
  bot.interrupt();
  const late = await call("tools/call", {
    name: "desktop",
    arguments: { steps: [{ action: "press", text: "enter", effect: "none" }] },
  });
  assert.equal((await late.json()).result.isError, true);
  assert.equal(seen.acts.length, 0);
  const next = bot.ask("open the second one");
  await wait(20);
  assert.equal(seen.written.at(-1).request.subtype, "interrupt");
  say({ type: "result", result: "", is_error: true });
  await next;
  await wait(20);
  assert.equal(
    seen.written.at(-1).message.content.at(-1).text,
    "open the second one",
  );
  assert.deepEqual([seen.done, seen.errors], [[], []]);
});

test("a missing sign-in is told in words that help", async (t) => {
  const { bot, seen, say } = setup(t);
  await bot.ask("hello");
  say({
    type: "result",
    result: "Not logged in · Please run /login",
    is_error: true,
  });
  await wait(20);
  assert.deepEqual(seen.errors, ["Sign in to Claude Code first."]);
  const answer = (out, error) => (file, args, options, done) =>
    done(error, out);
  assert.deepEqual(await status("claude", answer('{"loggedIn":true}')), {
    installed: true,
    signedIn: true,
  });
  assert.equal(
    (await status("claude", answer('{"loggedIn":false}', Error("1")))).signedIn,
    false,
  );
  assert.equal((await status("")).installed, false);
});

test("keys and the traces of another Claude Code stay out", () => {
  const env = environment({
    PATH: "x",
    ANTHROPIC_API_KEY: "sk",
    CLAUDECODE: "1",
    CLAUDE_CODE_SESSION_ID: "a",
    CLAUDE_CONFIG_DIR: "own",
  });
  assert.deepEqual(env, { PATH: "x", CLAUDE_CONFIG_DIR: "own" });
  assert.deepEqual(
    toResult({
      success: true,
      contentItems: [{ type: "inputImage", imageUrl: picture }],
    }).content,
    [{ type: "image", mimeType: "image/jpeg", data: "/9j/4AAQ" }],
  );
});

function warm(t, answer) {
  const written = [];
  const start = () => {
    const child = new EventEmitter();
    Object.assign(child, {
      stdin: new PassThrough(),
      stdout: new PassThrough(),
      kill() {},
    });
    child.stdin.on("data", (data) =>
      written.push(...String(data).trim().split("\n").map(JSON.parse)),
    );
    child.stdin.on("data", () => answer?.(child, written.at(-1)));
    return child;
  };
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "ishara-model-"));
  const server = new ClaudeServer(folder, start, "claude");
  t.after(() => {
    server.close();
    fs.rmSync(folder, { recursive: true, force: true });
  });
  return { server, written, folder };
}
const open = (server, folder) =>
  server.request("thread/start", {
    model: "sonnet",
    dynamicTools: [{ name: "desktop", description: "", inputSchema: {} }],
  });

test("the model can be switched in the running program", async (t) => {
  const { server, written, folder } = warm(t, (child, line) =>
    child.stdout.write(
      JSON.stringify({
        type: "control_response",
        response: {
          subtype: "success",
          request_id: line.request_id,
          response: {},
        },
      }) + "\n",
    ),
  );
  assert.equal(await server.setModel("haiku"), false, "nothing running");
  await open(server, folder);
  assert.equal(await server.setModel("haiku"), true);
  const [ask] = written;
  assert.equal(ask.type, "control_request");
  assert.equal(ask.request.subtype, "set_model");
  assert.equal(ask.request.model, "haiku");
  assert.match(ask.request_id, /\S/);
  // Only the models of the list, and nothing is written for others.
  assert.equal(await server.setModel("gpt-9"), false);
  assert.equal(written.length, 1);
});

test("a refused or unanswered model switch is false", async (t) => {
  const refused = warm(t, (child, line) =>
    child.stdout.write(
      JSON.stringify({
        type: "control_response",
        response: {
          subtype: "error",
          request_id: line.request_id,
          error: "no",
        },
      }) + "\n",
    ),
  );
  await open(refused.server, refused.folder);
  assert.equal(await refused.server.setModel("opus"), false);
  const silent = warm(t);
  await open(silent.server, silent.folder);
  const started = Date.now();
  assert.equal(await silent.server.setModel("haiku"), false);
  assert(Date.now() - started >= 1900);
});

test("a quick model is picked before start, and switched in the same session after", async () => {
  const switched = [];
  class Fake {
    close() {}
    async setModel(model) {
      switched.push(model);
      return true;
    }
  }
  const bot = new ClaudeCode(
    null,
    { model: "sonnet", tr: (t) => t, error() {}, status() {} },
    Fake,
  );
  assert.equal(await bot.useModel("haiku"), true);
  assert.equal(bot.model, "haiku");
  assert.deepEqual(switched, []);
  bot.using = "haiku";
  assert.equal(await bot.useModel("haiku"), true);
  assert.deepEqual(switched, []);
  assert.equal(await bot.useModel("sonnet"), true);
  assert.deepEqual(switched, ["sonnet"]);
  assert.equal(bot.using, "sonnet");
  assert.equal(await bot.useModel("gpt-5"), false);
});
