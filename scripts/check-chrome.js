// Drives a tab through Ishara's extension in a separate Chromium with an empty
// profile. It never touches the person's Chrome, mouse, keyboard or network.
//   npm run test:chrome -- <path to a Chromium or Chrome for Testing>
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { setTimeout: wait } = require("node:timers/promises");
const { WebSocket } = require("ws");
const { ChromeLink } = require("../app/chrome-link");
const { ChromeBrowser } = require("../app/chrome-browser");

const program = process.argv[2];
assert(fs.existsSync(program || ""), "Give the path of a Chromium.");
const page = (title, body) =>
  `<!doctype html><meta charset=utf-8><title>${title}</title><body style="margin:0;height:3000px;font:20px sans-serif">${body}`;
const at = "position:absolute;left:100px;width:200px;height:40px;top:";
const pages = {
  "/mine": page("The person's tab", "<p>reading</p>"),
  "/": page(
    "প্রথম",
    `<input id=q style="${at}100px"><button style="${at}200px" onclick="this.textContent='চাপা '+document.hasFocus()+' '+event.isTrusted">Go</button>
<a href="/second" target="_blank" style="${at}300px;display:block">link</a>
<button style="${at}400px" onclick="window.open('/third')">open</button>
<button style="${at}500px" onclick="this.textContent='answer '+confirm('Sure?')">ask</button>
<input type=password value=hunter2 style="${at}600px"><p style="position:absolute;top:2500px">অনেক নিচে</p>`,
  ),
  "/second": page("Second", "<p>Second page</p>"),
  "/third": page("Third", "<p>Third page</p>"),
  "/send": page(
    "Send",
    `<button style="width:400px;height:200px" onclick="note.textContent='Sending...';setTimeout(()=>{note.textContent='Message sent'},4500)">Send</button><div id=note role=alert></div>`,
  ),
  "/slow": page(
    "Slow",
    `<ul id=list aria-busy=true><li>Loading</li></ul><script>setTimeout(()=>{list.innerHTML="<li>first-repo</li>";list.ariaBusy="false"},1800)</script>`,
  ),
  "/moves": page(
    "Moves",
    `<button onclick="this.remove()">Suggestion</button><button style="display:block;width:200px;height:40px" onclick="this.textContent='right one'">Below</button><p style="margin:0;height:40px" onclick="this.textContent='wrong'">text</p>`,
  ),
  // A tick box and the arrow of a menu in one button, like in Gmail.
  "/mail": page(
    "Mail",
    `<div role=button aria-label=Select style="${at}100px;display:flex" onclick="log.textContent='menu'"><span role=checkbox aria-checked=false style="width:18px;height:18px" onclick="event.stopPropagation();this.ariaChecked='true';log.textContent='all'"></span><i style="width:60px"></i></div>
<table style="${at}200px"><tr><td><div role=checkbox aria-checked=false style="width:18px;height:18px"></div></td><td>Glassdoor jobs</td></tr></table>
<div role=button data-tooltip=Delete style="${at}300px"></div><button disabled style="${at}350px">Undo</button><button style="${at}400px">covered</button><div style="${at}400px;background:#fff"></div><p id=log></p>`,
  ),
  "/bank": page("My online banking", "<p>1,000,000</p>"),
};
async function main() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ishara-chrome-"));
  const server = http.createServer((req, res) => {
    res.setHeader("content-type", "text/html");
    // Only a browser that is signed in gets the name.
    if (req.url === "/mine")
      res.setHeader("set-cookie", "user=Rahim; SameSite=Strict");
    const me = /user=(\w+)/.exec(req.headers.cookie || "")?.[1];
    res.end(
      req.url === "/me" ? page("Me", "Hello " + me) : pages[req.url] || "",
    );
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const base = `http://127.0.0.1:${server.address().port}`;
  let web;
  const link = new ChromeLink({
    folder: path.join(dir, "extension"),
    icon: path.join(__dirname, "../assets/icon.png"),
    event: (message) => web.happened(message),
  });
  web = new ChromeBrowser({ link });
  link.start();
  const { port } = link.prepare();
  // A web page or a program without the secret gets nowhere.
  for (const origin of ["https://evil.example", "chrome-extension://abc"]) {
    const ws = new WebSocket("ws://127.0.0.1:" + port, { origin });
    ws.on("error", () => {});
    ws.on("open", () => ws.send(JSON.stringify({ nonce: "a".repeat(64) })));
    ws.on("message", () => ws.send(JSON.stringify({ proof: "b".repeat(64) })));
    await new Promise((done) => ws.on("close", done));
  }
  assert.equal(link.connected, false);
  const browser = spawn(
    program,
    [
      "--user-data-dir=" + path.join(dir, "profile"),
      "--load-extension=" + link.folder,
      "--no-first-run",
      "--no-default-browser-check",
      "--window-position=-4000,-4000",
      "--window-size=1200,900",
      ...(process.env.HEADLESS ? ["--headless=new"] : []),
      "--new-window",
      base + "/mine",
    ],
    { stdio: "ignore" },
  );
  try {
    for (let i = 0; i < 300 && !link.connected; i++) await wait(100);
    await wait(500);
    assert(link.connected, "The extension didn't connect");
    console.log("Connected");
    web.task = {};
    await web.open(base + "/mine");
    assert.equal(await web.open(base + "/me"), "");
    assert.match(await web.note(), /Hello Rahim/);
    console.log("Uses the sign-in of that browser");
    assert.match(
      await web.open("http://127.0.0.1:9/"),
      /didn't open \(ERR_[A-Z_]+\)/,
    );
    assert.equal(await web.open(base + "/"), "");
    let time = performance.now();
    const first = await web.frame();
    console.log("Picture in", Math.round(performance.now() - time), "ms");
    assert.ok(first.length > 4000);
    assert.match(await web.note(), /Links on this page[^]*link → \/second/);
    assert.match(await web.text(), /অনেক নিচে/);
    const { w, h } = await web.ask("({ w: innerWidth, h: innerHeight })");
    const spot = (y) => ({ x: (200 * 1000) / w, y: (y * 1000) / h });
    const click = (y) => web.step({ action: "click", ...spot(y) });
    const hidden = async () =>
      assert.equal((await link.ask("info", { tab: web.tab })).active, false);
    await click(220);
    assert.match(await web.note(), /চাপা true true/);
    assert.notEqual(await web.frame(), first);
    await click(120);
    await web.step({ action: "type", text: "নমস্কার hello" });
    assert.equal(await web.ask("q.value"), "নমস্কার hello");
    await web.step({ action: "press", text: "primary+a" });
    await web.step({ action: "press", text: "backspace" });
    assert.equal(await web.ask("q.value"), "");
    await click(620);
    assert.equal((await web.focused()).password, true);
    assert.doesNotMatch(await web.note(), /hunter2/);
    await click(520);
    assert.match(await web.note(), /answer false[\s\S]*“Sure\?”/);
    console.log("Clicks, types and answers messages");
    await click(320);
    assert.match(await web.note(), /Second page/);
    await web.step({ action: "press", text: "alt+left" });
    assert.match(web.url, /\/$/);
    await hidden();
    await click(420);
    await wait(600);
    assert.match(await web.note(), /Third page/);
    await web.frame();
    await hidden();
    console.log("New tabs open without taking the person's place");
    await web.open(base + "/send");
    await web.step({ action: "click", x: 10, y: 10 });
    assert.equal(await web.ask("note.innerText"), "Message sent");
    console.log("Waits until a message is sent");
    await web.open(base + "/slow");
    assert.match(await web.note(), /first-repo/);
    console.log("Waits for a list that comes later");
    await assert.rejects(web.open(base + "/bank"), /looks private/);
    await assert.rejects(
      link.ask("cdp", {
        tab: web.tab,
        method: "Network.getAllCookies",
        params: {},
      }),
      /Unknown request/,
    );
    await assert.rejects(link.ask("info", { tab: 1 }), /isn’t Ishara’s/);
    await assert.rejects(
      link.ask("open", { url: "file:///C:/" }),
      /only opens web pages/,
    );
    console.log("Private pages, other tabs and other commands stay closed");
    await web.open(base + "/second");
    const before = web.tab;
    web.rest();
    await web.show();
    await wait(1500);
    web.task = {};
    await web.open(base + "/third");
    assert.notEqual(web.tab, before, "a page the person saw was replaced");
    await link.ask("close", { tab: web.tab });
    await wait(300);
    assert.equal(web.exists, false);
    console.log("A new request leaves a page the person looked at");
    web.watched = () => true;
    web.task = {};
    web.revealed = null;
    await web.open(base + "/moves");
    assert.equal((await link.ask("info", { tab: web.tab })).active, true);
    const middle = (text) =>
      web.ask(
        `(() => { const b = [...document.querySelectorAll("button")].find((b) => b.textContent === "${text}").getBoundingClientRect(); return { x: ((b.x + b.width / 2) * 1000) / innerWidth, y: ((b.y + b.height / 2) * 1000) / innerHeight }; })()`,
      );
    const plan = [
      { action: "click", ...(await middle("Suggestion")) },
      { action: "click", ...(await middle("Below")) },
    ];
    await web.aim(plan);
    for (const [i, step] of plan.entries())
      await web.step(await web.follow(step, i));
    assert.match(await web.note(), /right one/);
    assert.equal(await web.ask("!!globalThis.isharaPointer"), true);
    console.log("Shows the page, and follows a button that moved");
    await web.open(base + "/mail");
    const list = await web.controls();
    const names = web.items.map(({ role, name }) => role + ": " + name);
    assert.deepEqual(names, [
      "button: Select",
      "checkbox: Select",
      "checkbox: Glassdoor jobs",
      "button: Delete",
      "button: Undo (off)",
    ]);
    const tick = web.items[1];
    assert.match(list, /\["checkbox","Select",\d+,\d+\]/);
    await web.step({ action: "click", x: tick.x, y: tick.y });
    assert.match(await web.note(), /\nall/);
    await web.controls();
    assert.equal(web.items[1].name, "Select (ticked)");
    console.log("Knows every control by name, also without a picture");
    link.stop();
    await wait(500);
    link.start();
    for (let i = 0; i < 400 && !link.connected; i++) await wait(100);
    assert(link.connected, "It didn't come back after Ishara restarted");
    console.log("Comes back after Ishara restarts");
  } finally {
    browser.kill();
    link.stop();
    server.close();
  }
}
main().then(
  () => process.exit(0),
  (error) => {
    console.error(error);
    process.exit(1);
  },
);
