// Drives Ishara's own browser on a local page while it is out of sight. It
// never touches the mouse, the keyboard or the network.
const { app, BrowserWindow, screen } = require("electron");
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { OwnBrowser } = require("../app/own-browser");
app.setPath(
  "userData",
  fs.mkdtempSync(path.join(os.tmpdir(), "ishara-browser-")),
);
app.on("window-all-closed", () => {});
setTimeout(() => {
  console.error("Timed out");
  app.exit(1);
}, 60000);
const page = (title, body) =>
  `<!doctype html><meta charset=utf-8><title>${title}</title><body style="margin:0;height:3000px;font:20px sans-serif">${body}`;
const pages = {
  "/": page(
    "প্রথম",
    `<form action="/found"><input name="q" type="search" style="position:absolute;left:100px;top:100px;width:300px;height:40px"></form>
<button style="position:absolute;left:100px;top:200px;width:200px;height:60px" onclick="this.textContent='চাপা হয়েছে '+document.hasFocus()">Go</button>
<a href="/second" target="_blank" style="position:absolute;left:100px;top:300px;width:200px;height:40px;display:block">নতুন ট্যাব</a>
<input type="password" value="hunter2" style="position:absolute;left:100px;top:400px;width:200px;height:40px">
<p style="position:absolute;top:500px">বাংকার খনন, গ্রেপ্তার ৪</p><p style="display:none">hidden words</p><p style="position:absolute;top:2500px">অনেক নিচে</p>`,
  ),
  "/second": page("Second", "<p>Second page</p>"),
  "/found": page("Found", "<p>Results</p>"),
};
app
  .whenReady()
  .then(async () => {
    const server = http.createServer((req, res) => {
      res.setHeader("content-type", "text/html");
      res.end(pages[req.url.split("?")[0]] || "");
    });
    await new Promise((done) => server.listen(0, "127.0.0.1", done));
    const base = `http://127.0.0.1:${server.address().port}`;
    const web = new OwnBrowser({ create: (o) => new BrowserWindow(o) });
    const before = screen.getCursorScreenPoint();
    assert.equal(await web.open(base + "/"), "");
    const inner = await web.ask("({ w: innerWidth, h: innerHeight })");
    const at = (x, y) => ({ x: (x * 1000) / inner.w, y: (y * 1000) / inner.h });
    const first = await web.frame();
    assert.ok(first.length > 4000);
    const note = await web.note();
    assert.match(note, /বাংকার খনন, গ্রেপ্তার ৪/);
    assert.match(note, /Further down:\nঅনেক নিচে/);
    assert.doesNotMatch(note, /hunter2|hidden words/);
    await web.step({ action: "click", ...at(200, 230) });
    assert.match(await web.note(), /চাপা হয়েছে true/);
    assert.notEqual(await web.frame(), first);
    const button = await web.control({ action: "click", ...at(200, 230) });
    assert.match(button.name, /চাপা/);
    await web.step({ action: "click", ...at(200, 420) });
    assert.equal((await web.focused()).password, true);
    await web.step({ action: "scroll", dy: 600 });
    await web.delay(400);
    assert.ok((await web.ask("scrollY")) > 300);
    await web.step({ action: "scroll", dy: -2000 });
    await web.delay(400);
    await web.step({ action: "click", ...at(200, 120) });
    assert.equal((await web.focused()).search, true);
    await web.step({ action: "type", text: "আজকের খবর" });
    await web.step({ action: "press", text: "enter" });
    assert.match(web.url, /\/found\?q=/);
    assert.equal(new URL(web.url).searchParams.get("q"), "আজকের খবর");
    // A picture right after a new page, while nobody can see the window.
    assert.ok((await web.frame()).length > 2000);
    await web.step({ action: "press", text: "alt+left" });
    assert.equal(new URL(web.url).pathname, "/");
    await web.step({ action: "click", ...at(200, 320) });
    assert.equal(new URL(web.url).pathname, "/second");
    assert.equal(BrowserWindow.getAllWindows().length, 1);
    await web.step({ action: "press", text: "primary+l" });
    await web.step({ action: "type", text: base + "/" });
    assert.equal(new URL(web.url).pathname, "/");
    assert.equal(web.window.isVisible(), false);
    assert.equal(BrowserWindow.getFocusedWindow(), null);
    web.show(false);
    await web.delay(300);
    assert.equal(web.window.isVisible(), true);
    web.window.close();
    await web.delay(200);
    assert.equal(web.window.isVisible(), false);
    assert.ok((await web.frame()).length > 2000);
    await web
      .open("localhost:1")
      .then((said) => assert.match(said, /didn't open/));
    const after = screen.getCursorScreenPoint();
    console.log("Ishara's browser works out of sight.");
    if (before.x !== after.x || before.y !== after.y)
      console.log("(The mouse was used meanwhile, and that changed nothing.)");
    web.destroy();
    app.exit(0);
  })
  .catch((error) => {
    console.error(error);
    app.exit(1);
  });
