const test = require("node:test");
const assert = require("node:assert/strict");
const { Updates, readFeed, feedUrl } = require("../app/updates");
const { translate } = require("../app/i18n");

const repo = "sample/app";
const page = "https://github.com/sample/app/releases/tag/v0.10.1";
const feed = (tag_name, url = feedUrl(repo)) => {
  const response = new Response(JSON.stringify({ tag_name }), { status: 200 });
  Object.defineProperty(response, "url", { value: url });
  return response;
};

function fixture(answers, overrides = {}) {
  const events = [];
  const requested = [];
  const client = new Updates({
    app: { getVersion: () => "0.6.2", isPackaged: true },
    repo,
    request: async (url) => {
      requested.push(url);
      return feed("v0.10.1");
    },
    ask: async ({ action }) => {
      if (action) events.push(action);
      return answers.shift();
    },
    shell: { openExternal: async (url) => events.push(url) },
    Notification: { isSupported: () => false },
    ...overrides,
  });
  return { client, events, requested };
}

test("only the tag of a newer release counts, and it decides the page", () => {
  const read = (data) => readFeed(data, "0.6.2", repo);
  assert.deepEqual(
    read({ tag_name: "v0.10.1", html_url: "https://evil.example" }),
    { version: "0.10.1", page },
  );
  assert.equal(read({ tag_name: "v0.6.2" }), undefined);
  assert.equal(read({ tag_name: "0.5.9" }), undefined);
  for (const bad of [
    null,
    [],
    {},
    { tag_name: 1 },
    { tag_name: "v1.0" },
    { tag_name: "vv1.0.0" },
    { tag_name: "v1.0.0-beta" },
    { tag_name: "v1.0.0/../../evil" },
  ])
    assert.throws(() => read(bad), JSON.stringify(bad));
});

test("an update opens its release page only after the person agrees", async () => {
  const { client, events, requested } = fixture([false]);
  await client.check();
  assert.deepEqual(events, ["View release"]);
  assert.deepEqual(requested, [feedUrl(repo)]);
  const agreed = fixture([true]);
  await agreed.client.check();
  assert.deepEqual(agreed.events, ["View release", page]);
});

test("a reply that ended up off GitHub is refused", async () => {
  const { client, events } = fixture([true, true], {
    request: async () => feed("v0.10.1", "https://evil.example/x"),
  });
  await client.check();
  assert.ok(!events.includes(page));
});

test("up to date says so and opens nothing", async () => {
  let said;
  const { client, events } = fixture([], {
    request: async () => feed("v0.6.2"),
    ask: async (o) => {
      said = o.title;
    },
  });
  await client.check();
  assert.equal(said, "Ishara is up to date");
  assert.deepEqual(events, []);
});

test("Chinese update prompts keep version numbers", async () => {
  for (const locale of ["zh-Hans", "zh-Hant"]) {
    let prompt;
    const { client } = fixture([], {
      tr: (text, values) => translate(locale, text, values),
      ask: async (o) => {
        prompt = o;
        return false;
      },
    });
    await client.check();
    assert.match(prompt.title, /Ishara 0\.10\.1/);
    assert.match(prompt.text, /0\.6\.2/);
  }
});

test("without a repository nothing is checked or offered", async () => {
  const { client, requested } = fixture([], { repo: "" });
  assert.equal(client.published, false);
  await client.check();
  assert.deepEqual(requested, []);
});

test("daily checks notify once and never open anything", async () => {
  let shown = 0;
  class Notification {
    static isSupported() {
      return true;
    }
    on() {}
    show() {
      shown++;
    }
  }
  const { client, events } = fixture([], { Notification });
  client.schedule(true);
  try {
    await client.check(false);
    await client.check(false);
  } finally {
    client.schedule(false);
  }
  assert.equal(shown, 1);
  assert.deepEqual(events, []);
});

test("GitHub hears nothing until someone has chosen daily checks", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  for (const [choice, first, tell] of [
    [undefined, 0, true],
    ["true", 0, true],
    [false, 0, false],
    [true, 1, false],
  ]) {
    let requests = 0;
    const { client } = fixture([], {
      request: async () => {
        requests++;
        return feed("v0.6.2");
      },
    });
    client.schedule(choice);
    t.mock.timers.tick(30000);
    await new Promise(setImmediate);
    assert.equal(requests, first, String(choice));
    t.mock.timers.tick(24 * 60 * 60 * 1000);
    await new Promise(setImmediate);
    assert.equal(requests, first * 2, String(choice));
    assert.equal(client.shouldTell(choice), tell, String(choice));
    client.schedule(false);
  }
  let requests = 0;
  const { client } = fixture([], {
    app: { getVersion: () => "0.8.0", isPackaged: false },
    request: async () => {
      requests++;
    },
  });
  client.schedule(true);
  t.mock.timers.tick(30000);
  assert.equal(requests, 0);
  assert.equal(client.shouldTell(undefined), false);
});
