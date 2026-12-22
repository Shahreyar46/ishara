// Adds Ishara to the Claude desktop app, as one of its local servers. Claude
// then plans with the person's own plan, and Ishara is its eyes and hands.
// Only Ishara's own entry in the list changes, and a copy is kept first.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const name = "claude_desktop_config.json";

function folders(env = process.env, platform = process.platform) {
  if (platform === "darwin")
    return [
      path.join(os.homedir(), "Library", "Application Support", "Claude"),
    ];
  if (platform !== "win32") return [];
  const { APPDATA, LOCALAPPDATA } = env;
  const inside = (folder) => {
    try {
      return fs.readdirSync(folder).map((entry) => path.join(folder, entry));
    } catch {
      return [];
    }
  };
  // The app has kept its settings in several places over the years. The Store
  // version has its own, and company versions end in -3p.
  return [
    path.join(APPDATA, "Claude"),
    path.join(LOCALAPPDATA, "Claude-3p"),
    ...inside(path.join(LOCALAPPDATA, "Claude-Data")),
    ...inside(path.join(LOCALAPPDATA, "Packages"))
      .filter((folder) => /^Claude_/i.test(path.basename(folder)))
      .map((folder) => path.join(folder, "LocalCache", "Roaming", "Claude")),
  ];
}
// The one Claude wrote to last is the one it uses.
function settingsFile(places) {
  const age = (file) => {
    try {
      return fs.statSync(file).mtimeMs;
    } catch {
      return 0;
    }
  };
  const files = places.map((folder) => path.join(folder, name));
  const used = files
    .filter((file) => age(file))
    .sort((a, b) => age(b) - age(a))[0];
  return used || files.find((file) => fs.existsSync(path.dirname(file)));
}
// The caller names the file. A missing one must never mean the real one.
function connectClaudeApp(server, file) {
  if (!file) return "missing";
  let settings = {};
  if (fs.existsSync(file)) {
    const text = fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "");
    try {
      settings = text.trim() ? JSON.parse(text) : {};
    } catch {
      // Never overwrite what can't be read.
      return "unreadable";
    }
    if (!settings || typeof settings !== "object" || Array.isArray(settings))
      return "unreadable";
    if (JSON.stringify(settings.mcpServers?.ishara) === JSON.stringify(server))
      return "connected";
    fs.copyFileSync(file, file + ".before-ishara");
  }
  settings.mcpServers = { ...settings.mcpServers, ishara: server };
  const draft = file + ".ishara-new";
  fs.writeFileSync(draft, JSON.stringify(settings, null, 2));
  fs.renameSync(draft, file);
  return "connected";
}
module.exports = { connectClaudeApp, folders, settingsFile };
