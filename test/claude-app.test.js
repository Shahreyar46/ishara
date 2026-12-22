const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { connectClaudeApp, settingsFile } = require("../app/claude-app");

const server = { command: "ishara.exe", args: ["mcp.js"], env: {} };
function place(t) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "ishara-claude-"));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  return path.join(folder, "claude_desktop_config.json");
}
const read = (file) => JSON.parse(fs.readFileSync(file, "utf8"));

test("connecting the Claude app keeps its other settings and servers", (t) => {
  const file = place(t);
  const before = {
    preferences: { theme: "dark" },
    mcpServers: { other: { command: "other" } },
  };
  fs.writeFileSync(file, JSON.stringify(before));
  assert.equal(connectClaudeApp(server, file), "connected");
  assert.deepEqual(read(file), {
    preferences: { theme: "dark" },
    mcpServers: { other: { command: "other" }, ishara: server },
  });
  assert.deepEqual(read(file + ".before-ishara"), before);
  // A second click doesn't replace the copy from before.
  connectClaudeApp(server, file);
  assert.deepEqual(read(file + ".before-ishara"), before);
});
test("a settings file of Claude that can't be read stays untouched", (t) => {
  const file = place(t);
  for (const text of ["{ broken", "[]"]) {
    fs.writeFileSync(file, text);
    assert.equal(connectClaudeApp(server, file), "unreadable");
    assert.equal(fs.readFileSync(file, "utf8"), text);
  }
  assert.equal(connectClaudeApp(server, undefined), "missing");
});
test("the settings Claude used last are the ones that change", (t) => {
  const [old, recent] = [place(t), place(t)];
  fs.writeFileSync(old, "{}");
  fs.writeFileSync(recent, "{}");
  fs.utimesSync(old, 1000, 1000);
  assert.equal(settingsFile([path.dirname(old), path.dirname(recent)]), recent);
  fs.rmSync(recent);
  assert.equal(settingsFile([path.dirname(recent)]), recent);
  assert.equal(settingsFile(["/not/there"]), undefined);
});
