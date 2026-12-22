const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { ChromeBrowser } = require("../app/chrome-browser");
const { ChromeLink } = require("../app/chrome-link");

const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), "ishara-link-"));
function fake(answers = {}) {
  const asked = [];
  const link = {
    connected: true,
    ask: async (what, values) => {
      asked.push([what, values]);
      if (what === "open") return { tab: values.fresh ? 7 : values.tab };
      if (what === "info")
        return { url: "https://a.example/", title: "A", status: "complete" };
      return answers[values.method];
    },
  };
  const web = new ChromeBrowser({ link, delay: async () => {} });
  return { asked, link, web };
}

test("the extension's folder keeps its secret when Ishara updates it", () => {
  const folder = temp();
  const first = new ChromeLink({ folder }).prepare();
  assert.match(first.secret, /^[\da-f]{64}$/);
  fs.writeFileSync(path.join(folder, "worker.js"), "old");
  assert.deepEqual(new ChromeLink({ folder }).prepare(), first);
  assert.match(
    fs.readFileSync(path.join(folder, "worker.js"), "utf8"),
    /chrome\.debugger/,
  );
  const other = new ChromeLink({ folder: temp() }).prepare();
  assert.notEqual(other.secret, first.secret);
});
test("a new request gets a new tab, the same request keeps its own", async () => {
  const { asked, web } = fake();
  web.task = {};
  await web.open("a.example");
  await web.open("b.example");
  web.task = {};
  await web.open("c.example");
  const fresh = asked.filter(([a]) => a === "open").map(([, v]) => v.fresh);
  assert.deepEqual(fresh, [true, false, true]);
});
test("an AI never sees a private page in the person's Chrome", async () => {
  const { link, web } = fake();
  const { ask } = link;
  link.ask = (what, values) =>
    what === "info"
      ? { url: "https://x.example/", title: "My Bank", status: "complete" }
      : ask(what, values);
  await assert.rejects(web.open("x.example"), /looks private/);
  await assert.rejects(web.frame(), /looks private/);
});
test("a covered window is drawn from the page itself", async () => {
  const picture = "data:image/jpeg;base64," + "A".repeat(200);
  const { asked, web } = fake({
    "Page.getFrameTree": { frameTree: { frame: { id: "f" } } },
    "Page.createIsolatedWorld": { executionContextId: 3 },
    "Runtime.evaluate": { result: { value: picture } },
  });
  web.tab = 7;
  assert.equal(await web.frame(), picture);
  await web.frame();
  const shots = asked.filter(([, v]) => v.method === "Page.captureScreenshot");
  assert.equal(shots.length, 1, "it waits for Chrome's picture only once");
  assert.match(await web.note(), /simple drawing/);
});
test("closing the tab ends the work in it", () => {
  const { web } = fake();
  web.tab = 7;
  web.happened({ event: "gone", tab: 5 });
  assert.equal(web.exists, true);
  web.happened({ event: "gone", tab: 7 });
  assert.equal(web.exists, false);
  assert.throws(() => web.send("x"), /tab was closed/);
});

test("a slow page gets a second look before Ishara gives up", async () => {
  let shots = 0;
  const link = {
    connected: true,
    ask: async (what, values) => {
      if (what === "info")
        return { url: "https://a.example/", title: "A", status: "complete" };
      if (values.method === "Page.captureScreenshot")
        return ++shots === 2 ? { data: "x".repeat(200) } : null;
      if (values.method === "Page.getFrameTree")
        return { frameTree: { frame: { id: "f" } } };
      if (values.method === "Page.createIsolatedWorld")
        return { executionContextId: 1 };
      return { result: { value: "" } };
    },
  };
  const web = new ChromeBrowser({
    link,
    delay: (ms) => new Promise((done) => setTimeout(done, ms > 1000 ? 30 : 0)),
  });
  web.tab = 7;
  assert.equal(await web.frame(), "data:image/jpeg;base64," + "x".repeat(200));
  assert.equal(shots, 2);
  assert.equal(web.drawn, false);
});
