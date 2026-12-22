const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { EventEmitter } = require("node:events");
const { setImmediate: tick } = require("node:timers/promises");

// Load the real command handler with a fake connection and no desktop. Every
// finished task lands in `recorded`, as it would in the times file.
function loadCommand(t, Client, key = "chatgpt", recorded = []) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "warm-"));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  const ipcMain = new EventEmitter();
  ipcMain.handle = () => {};
  function stub(name, exports) {
    const id = require.resolve(name);
    const original = require.cache[id];
    require.cache[id] = { loaded: true, exports };
    t.after(() => {
      if (original) require.cache[id] = original;
      else delete require.cache[id];
    });
  }
  stub("electron", {
    ipcMain,
    app: {
      commandLine: { appendSwitch() {} },
      relaunch() {},
      exit() {},
      requestSingleInstanceLock: () => false,
      getPath: () => folder,
      quit() {},
      on() {},
    },
    globalShortcut: { isRegistered: () => true, unregister() {} },
    screen: { getCursorScreenPoint: () => ({ x: 0, y: 0 }) },
  });
  stub("../app/updates", { Updates: class {} });
  stub("../app/native", {});
  stub("../app/linux", { linux: () => ({}) });
  stub("../app/controls/platform", { platformAccess: () => ({ close() {} }) });
  stub("../app/providers", {
    takeProviderEnvironment: () => ({}),
    availableKey: () => key,
    readKey: () => "",
    modelSettings: () => ({}),
    slots: {},
    sharesNames: () => false,
  });
  stub("../app/times", {
    Times: class {
      record(item) {
        recorded.push(item);
      }
      rows() {
        return [];
      }
    },
  });
  stub("../app/codex", { Subscription: Client });
  // Claude Code inherits the fake connection, so it is loaded afresh too.
  for (const name of ["../app/main", "../app/claude-code"]) {
    const id = require.resolve(name);
    delete require.cache[id];
    t.after(() => delete require.cache[id]);
  }
  require("../app/main");
  const [command] = ipcMain.listeners("command");
  return command;
}

// A connection that answers at once and counts how often it is made and closed.
function connections() {
  const made = [];
  class Client {
    constructor(_, callbacks) {
      this.callbacks = callbacks;
      this.closed = 0;
      made.push(this);
    }
    async ask() {
      this.callbacks.done("Done");
    }
    close() {
      this.closed++;
    }
    interrupt() {}
    fail() {}
  }
  return { made, Client };
}

// Short waits on the way to the request run on the mocked clock.
async function settle(t, sent, recorded) {
  for (let i = 0; i < 50 && !recorded.length; i++) {
    t.mock.timers.tick(100);
    await tick();
  }
  await sent;
}

test("Claude Code stays open after a task and a fresh one is readied after half an hour of quiet", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { made, Client } = connections();
  const recorded = [];
  const command = loadCommand(t, Client, "chatgpt", recorded);
  await settle(t, command({}, "Describe this picture"), recorded);
  assert.equal(made.length, 1);
  assert.equal(recorded.length, 1, "the task finished");
  // The old rule let it go after 90 seconds, so every request started cold.
  t.mock.timers.tick(90000);
  assert.equal(made[0].closed, 0);
  t.mock.timers.tick(30 * 60000 - 90000);
  assert.equal(made[0].closed, 1);
  assert.equal(made.length, 2, "a fresh connection waits for the next request");
  assert.equal(made[1].closed, 0);
});

test("the times file names the model that did the work", async (t) => {
  // The rest after the task runs on the mocked clock, not past the test.
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { Client } = connections();
  const recorded = [];
  const command = loadCommand(t, Client, "claudecode", recorded);
  await settle(t, command({}, "Describe this picture"), recorded);
  // A simple request goes to Haiku, and the file says so, not the setting.
  assert.equal(recorded[0]?.brain, "claudecode haiku");
});

test("the bar is told what Ishara starts on, from the request's own words", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { Client } = connections();
  const recorded = [];
  const command = loadCommand(t, Client, "chatgpt", recorded);
  await settle(
    t,
    command({}, "Play the first video on YouTube and pause it"),
    recorded,
  );
  assert.equal(
    recorded[0]?.steps[0]?.text,
    "Playing the first video on YouTube",
  );
});

test("two misses in one request don't send the next requests to the slower model", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { Client } = connections();
  let misses = 2;
  Client.prototype.ask = async function () {
    for (; misses > 0; misses--)
      await this.callbacks.act([{ action: "fly" }]).catch(() => {});
    this.callbacks.done("Done");
  };
  const recorded = [];
  const command = loadCommand(t, Client, "claudecode", recorded);
  await settle(t, command({}, "Describe this picture"), recorded);
  const second = command({}, "Describe this picture");
  for (let i = 0; i < 50 && recorded.length < 2; i++) {
    t.mock.timers.tick(100);
    await tick();
  }
  await second;
  assert.equal(recorded[1]?.brain, "claudecode haiku");
});
