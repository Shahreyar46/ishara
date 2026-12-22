// Uses the real mouse and keyboard in a practice window, through MCP, the same
// way Claude Code does. No AI is involved and nothing leaves this computer.
//   node scripts/start.js scripts/e2e.js
// Keep your hands off the mouse. It waits until nobody has touched it.
const { app, BrowserWindow, powerMonitor } = require("electron");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { createInterface } = require("node:readline");
const { setTimeout: wait } = require("node:timers/promises");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const title = "Ishara practice list";
const page = `<title>${title}</title><style>body{font:20px sans-serif;padding:24px}
input,button{font:inherit;display:block;width:520px;height:64px;margin:0 0 24px}</style>
<input id=i placeholder=Item spellcheck=false><button id=b>Add to list</button><input id=r type=range value=0 min=0 max=100 style="height:30px"><p id=o>Empty</p><script>
r.oninput=()=>console.log("MOVING "+r.value);r.onpointerdown=()=>console.log("SLIDER PRESSED");
r.onchange=()=>console.log("SLID "+r.value);
b.onclick=()=>{o.textContent="Added: "+i.value;console.log("ADDED "+i.value)}</script>`;

// The same file is also the practice window, in a process of its own. Ishara
// never shows or uses its own windows.
if (process.argv.includes("--practice")) {
  app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "practice-")));
  app.whenReady().then(async () => {
    const win = new BrowserWindow({ width: 640, height: 480, title });
    // A menu bar would shift the page after its place was read.
    win.setMenu(null);
    win.webContents.on("console-message", (e) => console.log(e.message));
    await win.loadURL("data:text/html," + encodeURIComponent(page));
    console.log(
      "LAYOUT " +
        JSON.stringify(
          await win.webContents.executeJavaScript(
            `[i,b,r].map(e=>{const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})`,
          ),
        ) +
        JSON.stringify(win.getContentBounds()),
    );
  });
} else test();

async function test() {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "ishara-e2e-"));
  app.setPath("userData", folder);
  fs.writeFileSync(
    path.join(folder, "preferences.json"),
    JSON.stringify({
      provider: "ollama",
      onboarded: true,
      voice: false,
      reviewMode: "matters",
      agents: true,
    }),
  );
  require("../app/main.js");
  await app.whenReady();
  const { screen } = require("electron");
  await wait(4000);
  const practice = spawn(process.execPath, [__filename, "--practice"]);
  let added, layout, slid;
  createInterface({ input: practice.stdout }).on("line", (line) => {
    if (line.startsWith("ADDED ")) added = line.slice(6);
    if (/^(?:MOVING|SLIDER)/.test(line) && process.env.VERBOSE)
      console.log(line);
    if (line.startsWith("SLID ")) slid = +line.slice(5);
    const found = /^LAYOUT (\[.*\])(\{.*\})$/.exec(line);
    if (found) layout = found.slice(1).map((part) => JSON.parse(part));
  });
  const server = spawn(
    process.execPath,
    [path.join(__dirname, "../app/mcp.js")],
    { env: { ...process.env, ELECTRON_RUN_AS_NODE: "1", ISHARA_DATA: folder } },
  );
  const waiting = new Map();
  createInterface({ input: server.stdout }).on("line", (line) => {
    const { id, result } = JSON.parse(line);
    waiting.get(id)?.(result);
  });
  let id = 0;
  const use = async (name, args = {}) => {
    const result = await new Promise((resolve) => {
      waiting.set(++id, resolve);
      server.stdin.write(
        JSON.stringify({
          jsonrpc: "2.0",
          id,
          method: "tools/call",
          params: { name, arguments: args },
        }) + "\n",
      );
    });
    const text = result.content[0]?.text;
    console.log(name, args.steps?.[0]?.action || "", "→", text.split("\n")[0]);
    if (result.isError) throw Error(text);
    return text;
  };
  const quiet = async (limit) => {
    const end = Date.now() + limit;
    while (powerMonitor.getSystemIdleTime() < 6)
      if (Date.now() > end) throw Error("The mouse was never free.");
      else await wait(250);
  };
  let passed = false;
  try {
    while (!layout) await wait(100);
    for (let attempt = 1; attempt <= 6 && !passed; attempt++) {
      if (!process.env.CI) await quiet(420000);
      added = undefined;
      try {
        assert.match(await use("windows"), new RegExp(title));
        if (process.platform === "win32") await use("focus", { title });
        else await use("look");
        const { bounds } = screen.getPrimaryDisplay();
        // Agents use the pixels of the picture they were given.
        const scale =
          Math.min(
            1,
            1440 /
              (Math.max(bounds.width, bounds.height) *
                screen.getPrimaryDisplay().scaleFactor),
          ) * screen.getPrimaryDisplay().scaleFactor;
        const [box, button, slider] = layout[0].map(([x, y]) => ({
          x: Math.round((layout[1].x + x - bounds.x) * scale),
          y: Math.round((layout[1].y + y - bounds.y) * scale),
        }));
        const act = (step) =>
          use("act", { steps: [{ ...step, effect: "none" }] });
        await act({ action: "click", ...box });
        await act({ action: "type", text: "plums" });
        const before = screen.getCursorScreenPoint();
        await act({ action: "click", x: button.x + 8, y: button.y });
        const after = screen.getCursorScreenPoint();
        console.log(
          before.x === after.x && before.y === after.y
            ? "The button was pressed without moving the mouse"
            : "The mouse went to the button",
        );
        await wait(500);
        assert.match(String(added), /plums$/);
        // The slider starts at its left end. Its middle is 260 px away.
        await act({
          action: "drag",
          x: Math.round(slider.x - 251 * scale),
          y: slider.y,
          to_x: Math.round(slider.x),
          to_y: slider.y,
        });
        await wait(500);
        console.log("Slider at", slid);
        assert.ok(slid > 40 && slid < 60, "The slider didn’t follow the drag.");
        passed = true;
      } catch (error) {
        console.log("Attempt", attempt, "·", error.message.split("\n")[0]);
        await wait(1500);
      }
    }
  } catch (error) {
    console.log(error.message);
  }
  console.log(passed ? "Real click, typing and drag passed" : "FAILED");
  practice.kill();
  server.kill();
  app.exit(passed ? 0 : 1);
}
