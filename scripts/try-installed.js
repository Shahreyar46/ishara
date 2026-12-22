// Uses an installed copy the way a new person does, on a computer that has
// never seen Ishara: quick commands, a request that needs an AI before one is
// connected, a whole task with a stand-in AI, and the ChatGPT helper.
//   node scripts/try-installed.js <path to the program> [--hands-off]
// It opens apps and types. --hands-off leaves out everything that does that.
// No real AI is asked and no account is used.
const assert = require("node:assert/strict");
const { spawn, execFileSync } = require("node:child_process");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { setTimeout: wait } = require("node:timers/promises");

const [program, option] = process.argv.slice(2);
const granted = process.env.GRANTED === "true";
const handsOff = option === "--hands-off";
const win = process.platform === "win32";
const mac = process.platform === "darwin";
const port = 9333;
const folder = fs.mkdtempSync(path.join(os.tmpdir(), "ishara-try-"));
const words = "ishara typed this";
const say = (text) => console.log(text);

// A stand-in for an AI. It types, copies what it typed and says it is done.
const seen = { requests: 0, pictures: 0, results: [] };
const server = http.createServer((request, response) => {
  let body = "";
  request.on("data", (part) => (body += part));
  request.on("end", () => {
    const { messages = [] } = body ? JSON.parse(body) : {};
    seen.requests++;
    if (body.includes("data:image/")) seen.pictures++;
    const result = messages.findLast((m) => m.role === "tool");
    if (result) seen.results.push(JSON.stringify(result.content));
    const steps = [
      { action: "type", text: words, effect: "none" },
      { action: "press", text: "primary+a", effect: "none" },
      { action: "press", text: "primary+c", effect: "none" },
    ];
    const message = result
      ? { role: "assistant", content: "It is typed." }
      : {
          role: "assistant",
          tool_calls: [
            {
              id: "call-1",
              type: "function",
              function: {
                name: "desktop",
                arguments: JSON.stringify({ steps }),
              },
            },
          ],
        };
    response.setHeader("Content-Type", "application/json");
    response.end(
      JSON.stringify({
        choices: [{ finish_reason: result ? "stop" : "tool_calls", message }],
      }),
    );
  });
});

async function until(what, test, limit = 30000) {
  const end = Date.now() + limit;
  let last;
  while (Date.now() < end) {
    last = await test();
    if (last) return last;
    await wait(300);
  }
  throw Error("Waited too long for " + what + ".");
}
const pages = () =>
  fetch(`http://127.0.0.1:${port}/json`).then(
    (r) => r.json(),
    () => [],
  );
const page = (name) =>
  until(name, async () =>
    (await pages()).find((p) => p.url.endsWith(`/${name}.html`)),
  );
// Runs code in one of the app's windows.
async function connect(name) {
  const socket = new WebSocket((await page(name)).webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = () => reject(Error("Couldn't reach " + name + "."));
  });
  const waiting = new Map();
  let id = 0;
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    waiting.get(message.id)?.(message.result);
  };
  return async (expression) => {
    const answer = await new Promise((resolve) => {
      waiting.set(++id, resolve);
      socket.send(
        JSON.stringify({
          id,
          method: "Runtime.evaluate",
          params: { expression, awaitPromise: true, returnByValue: true },
        }),
      );
    });
    if (answer.exceptionDetails)
      throw Error(answer.exceptionDetails.exception?.description);
    return answer.result.value;
  };
}
const running = (name) =>
  win
    ? execFileSync("tasklist", { encoding: "utf8" }).includes(name)
    : execFileSync("ps", ["-axo", "comm"], { encoding: "utf8" }).includes(name);
const clipboard = () =>
  mac ? execFileSync("pbpaste", { encoding: "utf8" }) :
  execFileSync(
    "powershell.exe",
    ["-NoProfile", "-Command", "Get-Clipboard -Raw"],
    { encoding: "utf8" },
  );
// Presses real keys, like a person: the shortcut, or a request and Enter.
const keys = (work) =>
  execFileSync("powershell.exe", [
    "-NoProfile",
    "-Command",
    `Add-Type -AssemblyName System.Windows.Forms
Add-Type -Name Keys -Namespace Try -MemberDefinition '[DllImport("user32.dll")] public static extern void keybd_event(byte key, byte scan, uint flags, UIntPtr extra);'
function Key($code, $up) { [Try.Keys]::keybd_event($code, 0, $up, [UIntPtr]::Zero) }
${work}`,
  ]);
const shortcut = "Key 17 0; Key 32 0; Start-Sleep -m 60; Key 32 2; Key 17 2";

async function main() {
  // Setup was finished without choosing an AI. It saves how often Ishara asks,
  // and a new person starts with questions only about steps that matter.
  fs.writeFileSync(
    path.join(folder, "preferences.json"),
    JSON.stringify({ onboarded: true, reviewMode: "matters", voice: false }),
  );
  const flags = ["--remote-debugging-port=" + port, "--user-data-dir=" + folder];
  const app = granted
    ? spawn("open", ["-n", "-W", "-a", "/Applications/Ishara.app", "--args", ...flags], { stdio: "ignore" })
    : spawn(program, flags, { stdio: "ignore" });
  app.on("error", (error) => say("Couldn't start: " + error.message));
  const failures = [];
  const step = async (name, work) => {
    try {
      await work();
      say("✔ " + name);
    } catch (error) {
      failures.push(name + ": " + error.message.split("\n")[0]);
      say("✖ " + failures.at(-1));
    }
  };
  try {
    const bar = await connect("bar");
    await until("the bar to be ready", () => bar('typeof mode === "string"'));
    const ask = async (text, send) => {
      if (send) await send(text);
      else await bar(`sky.send("command", ${JSON.stringify(text)})`);
      await wait(700);
      await until(
        "an answer to “" + text + "”",
        () => bar('mode !== "working" && !busy'),
        60000,
      );
      return bar('$("sheet").hidden ? said : $("sheet").innerText');
    };
    await step("A quick command works without an AI", async () => {
      const said = await ask("label Hello");
      assert.equal(await bar("mode"), "done", said);
    });
    await step("A sum is worked out without an AI", async () => {
      assert.match(await ask("18% of 2450"), /441/);
    });
    if (!handsOff && (win || mac))
      await step("“Open” really opens an app", async () => {
        const [name, process] = win
          ? ["Notepad", "otepad.exe"]
          : ["TextEdit", "TextEdit"];
        const said = await ask("open " + name);
        await until(name + " (it said: " + said + ")", () => running(process));
      });
    await step("Without an AI, a request leads to choosing one", async () => {
      await bar('sky.send("command", "write a short poem about rain")');
      const setup = await connect("setup");
      await until("the AI choice", () =>
        setup('typeof step === "string" && step === "ai"'),
      );
      // The window may be gone before it can answer.
      setup('sky.send("close")').catch(() => {});
      await until(
        "setup to close",
        async () => !(await pages()).some((p) => p.url.endsWith("/setup.html")),
      );
    });
    await step("An AI can be connected", async () => {
      await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
      const address = `http://127.0.0.1:${server.address().port}/v1`;
      await bar(
        `sky.invoke("connect", { connection: "custom", model: "stand-in", address: ${JSON.stringify(address)} })`,
      );
      await until("the connection", () =>
        bar('sky.invoke("settings").then((s) => s.provider === "custom")'),
      );
    });
    // macOS lets nobody but its owner allow typing, so this can't run there.
    if (granted)
      await step("Mac: an AI sees the screen, and Ishara types for it", async () => {
        const note = path.join(folder, "note.txt");
        fs.writeFileSync(note, "");
        execFileSync("open", ["-a", "TextEdit", note]);
        await wait(4000);
        const state = await bar('sky.invoke("settings").then((s) => JSON.stringify(s.permissions || null))');
        const said = await ask("write the words in the empty note please");
        const run = (cmd, args) => { try { return execFileSync(cmd, args, { encoding: "utf8", timeout: 15000 }).trim().slice(0, 200); } catch (e) { return "ERR " + String(e.stderr || e.message).trim().slice(0, 160); } };
        const front = () => run("sh", ["-c", "lsappinfo info -only name $(lsappinfo front)"]);
        const events = (script) => run("osascript", ["-e", 'tell application "System Events" to ' + script]);
        const facts = { front: front(), windows: events('get name of every window of process "TextEdit"') };
        facts.save = events('keystroke "s" using command down'); await wait(1500);
        facts.noteAfterIshara = fs.readFileSync(note, "utf8").slice(0, 60);
        execFileSync("open", ["-a", "TextEdit", note]); await wait(1500);
        facts.control = events('keystroke "control"'); await wait(500);
        events('keystroke "s" using command down'); await wait(1500);
        facts.noteAfterControl = fs.readFileSync(note, "utf8").slice(0, 60);
        const again = await ask("write the words in the empty note please");
        await wait(1000); events('keystroke "s" using command down'); await wait(1500);
        facts.again = { said: again, front: front(), note: fs.readFileSync(note, "utf8").slice(0, 80) };
        console.log("::notice title=Mac facts::" + JSON.stringify(facts));
        const about = JSON.stringify({ state, said, clip: clipboard().slice(0, 60), ...seen }).slice(0, 900);
        console.log("::notice title=Mac typing::" + about);
        assert.ok(seen.pictures > 0, "The AI got no picture. " + about);
        assert.ok(clipboard().includes(words), "Nothing was typed. " + about);
      });
    if (!handsOff && win)
      await step("An AI sees the screen, and Ishara types for it", async () => {
        await wait(1000);
        // Ishara goes back to the window in which the shortcut was pressed.
        const said = await ask(
          "write the words in the empty note please",
          async (text) => {
            keys(shortcut);
            await until("the bar to open", () => bar("document.hasFocus()"));
            keys(
              `[System.Windows.Forms.SendKeys]::SendWait('${text}'); Start-Sleep -m 300; [System.Windows.Forms.SendKeys]::SendWait('{ENTER}')`,
            );
          },
        );
        const about = JSON.stringify({ said, ...seen }).slice(0, 700);
        assert.ok(seen.pictures > 0, "The AI got no picture. " + about);
        assert.ok(clipboard().includes(words), "Nothing was typed. " + about);
      });
    await step("The ChatGPT helper downloads and starts", async () => {
      if (!win && !mac) return;
      const connector = require("../app/connector");
      connector.useConnectorFolder(path.join(folder, "connector"));
      const helper = await connector.installConnector();
      assert.ok(fs.statSync(helper).size > 1e6);
      // Neither a sign-in nor a Codex this computer already has may help.
      process.env.CODEX_HOME = path.join(folder, "codex");
      fs.mkdirSync(process.env.CODEX_HOME);
      process.env.PATH = "";
      const { Server } = require("../app/codex");
      const client = new Server();
      try {
        assert.equal(await client.account(), false);
        const { authUrl } = await client.request("account/login/start", {
          type: "chatgpt",
        });
        assert.equal(new URL(authUrl).origin, "https://auth.openai.com");
      } finally {
        client.close();
      }
    });
  } finally {
    app.kill();
    if (granted) try { execFileSync("pkill", ["-x", "Ishara"]); } catch {}
    server.close();
  }
  if (process.env.CI)
    console.log(
      failures.length
        ? "::error title=Commands::" + failures.join("%0A")
        : "::notice title=Commands work::Every step passed on " +
            (process.env.RUNNER_IMAGE || process.platform),
    );
  await wait(1500);
  fs.rmSync(folder, { recursive: true, force: true, maxRetries: 5 });
  process.exit(failures.length ? 1 : 0);
}
main().catch((error) => {
  console.error("::error title=Commands::" + error.message);
  process.exit(1);
});
