const assert = require("node:assert/strict");
const test = require("node:test");
const { bringApp, bringTitled } = require("../app/front-window");
const { OwnBrowser } = require("../app/own-browser");

test("a window is brought forward by its title, unless it is in front", async () => {
  const list = [
    { id: 1, title: "Notes", front: true },
    { id: 2, title: "Inbox - Chrome", front: false },
  ];
  const asked = [];
  const bring = async (id) => asked.push(id) > 0;
  const open = () => list;
  assert.equal(await bringTitled("Inbox", open, bring), true);
  assert.equal(await bringTitled("Notes", open, bring), true);
  assert.equal(await bringTitled("Gone", open, bring), false);
  assert.equal(await bringTitled("", open, bring), false);
  assert.deepEqual(asked, [2]);
});
test("the page comes to the front once, and only for someone who watches", async () => {
  let shown = 0;
  let watch = false;
  const web = new OwnBrowser({ create() {}, watched: () => watch });
  web.window = { isDestroyed: () => false };
  web.bring = () => shown++;
  await web.reveal();
  assert.equal(shown, 0);
  watch = true;
  await web.reveal();
  await web.reveal();
  assert.equal(shown, 1, "someone who went elsewhere isn't pulled back");
  web.revealed = null;
  await web.reveal();
  assert.equal(shown, 2);
});
test("targets after a scroll or a key are not held on to", async () => {
  const web = new OwnBrowser({ create() {} });
  const asked = [];
  web.ask = async (code) => asked.push(code);
  const click = { action: "click", x: 10, y: 10 };
  await web.aim([click, { action: "scroll", dy: 5 }, click]);
  assert.equal(web.aimed, false);
  await web.aim([click, click]);
  assert.equal(web.aimed, true);
  assert.equal(asked.length, 1);
});
test("an app that was open behind another window comes to the front", async () => {
  const list = [
    { id: 1, title: "Settings", front: true },
    { id: 2, title: "Clock", front: false },
  ];
  const asked = [];
  const options = {
    tries: 8,
    pause: async () => {},
    bring: async (id) => asked.push(id) > 0,
  };
  const named = (title) => (w) => w.title === title;
  assert.equal(await bringApp(named("Clock"), () => list, options), true);
  assert.equal(await bringApp(named("Settings"), () => list, options), true);
  assert.equal(await bringApp(named("Paint"), () => list, options), false);
  assert.deepEqual(asked, [2]);
});

// "Open wikipedia.org": Chrome got the page, but VS Code, where the person
// was typing, stayed in front, and every look after it showed VS Code.
test("the browser that opened a site comes to the front", async () => {
  const { bringSite } = require("../app/front-window");
  const asked = [];
  const options = {
    tries: 20,
    pause: async () => {},
    bring: async (id) => asked.push(id) > 0,
  };
  const list = [
    {
      id: 1,
      title: "main.js - ishara - Visual Studio Code",
      program: "code",
      front: true,
    },
    {
      id: 2,
      title: "Inbox - Gmail - Google Chrome",
      program: "chrome",
      front: false,
    },
    {
      id: 3,
      title: "Wikipedia, the free encyclopedia - Google Chrome",
      program: "chrome",
      front: false,
    },
  ];
  assert.equal(
    await bringSite("https://en.wikipedia.org/", () => list, options),
    true,
  );
  assert.deepEqual(asked, [3], "the window that shows the site");
  // The page has no title yet: the browser window on top is the one used.
  asked.length = 0;
  const loading = [list[0], { ...list[1], title: "New Tab - Google Chrome" }];
  assert.equal(
    await bringSite("https://bdnews24.com/", () => loading, options),
    true,
  );
  assert.deepEqual(asked, [2]);
  // Already in front: nothing to do.
  asked.length = 0;
  const front = [{ ...list[2], front: true }, list[0]];
  assert.equal(
    await bringSite("https://en.wikipedia.org/", () => front, options),
    true,
  );
  assert.deepEqual(asked, []);
  // No browser window at all: say so, never bring another app.
  assert.equal(
    await bringSite("https://a.example/", () => [list[0]], options),
    false,
  );
  assert.deepEqual(asked, []);
});

test("the browser window whose tab in front shows the site is found, nothing else", () => {
  const { siteWindow } = require("../app/front-window");
  const list = [
    { id: 1, program: "Code", title: "facebook notes - Visual Studio Code" },
    { id: 2, program: "chrome", title: "YouTube - Google Chrome" },
    { id: 3, program: "chrome", title: "(3) Facebook - Google Chrome" },
  ];
  assert.equal(siteWindow("https://facebook.com/", list)?.id, 3);
  assert.equal(siteWindow("https://youtube.com/", list)?.id, 2);
  // A window that only mentions the name but isn't a browser never counts.
  assert.equal(siteWindow("https://facebook.com/", list.slice(0, 2)), null);
});
