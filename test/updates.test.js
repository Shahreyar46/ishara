const test = require("node:test");
const assert = require("node:assert/strict");
const { Updates, readRelease, feedUrl } = require("../app/updates");
const { translate } = require("../app/i18n");

const repo = "sample/app";
const page = "https://github.com/sample/app/releases/tag/v0.10.1";
const list = "https://github.com/sample/app/releases";
const feed = (tag, url = list + "/tag/" + tag) => ({ ok: true, url });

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

test("only a newer release of this repository counts", () => {
  const read = (address) => readRelease(address, "0.6.2", repo);
  assert.deepEqual(read(page), { version: "0.10.1", page });
  assert.equal(read(list + "/tag/v0.6.2"), undefined);
  assert.equal(read(list + "/tag/0.5.9"), undefined);
  assert.equal(read(list), undefined, "Nothing is published yet");
  for (const bad of [
    undefined,
    "",
    "not a link",
    list + "/tag/v1.0",
    list + "/tag/vv1.0.0",
    list + "/tag/v1.0.0-beta",
    list + "/tag/v1.0.0/../../evil",
    list.replace("https", "http") + "/tag/v1.0.0",
    "https://github.com/evil/app/releases/tag/v1.0.0",
    "https://github.com.evil.example/sample/app/releases/tag/v1.0.0",
    "https://evil.example/?" + list + "/tag/v1.0.0",
  ])
    assert.throws(() => read(bad), String(bad));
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
