// What an assistant who works at this computer would know: its drives, its
// browsers with the accounts in them, their extensions and the installed apps.
// It is read again when Ishara starts, kept in memory only, and an AI gets just
// the part that fits the request.
const { promises: fs } = require("node:fs");
const path = require("node:path");

const browsers = (env) => {
  const local = env.LOCALAPPDATA;
  const home = env.HOME || "";
  const mac = path.join(home, "Library", "Application Support");
  return local
    ? [
        ["Chrome", path.join(local, "Google", "Chrome", "User Data")],
        ["Edge", path.join(local, "Microsoft", "Edge", "User Data")],
        [
          "Brave",
          path.join(local, "BraveSoftware", "Brave-Browser", "User Data"),
        ],
      ]
    : [
        ["Chrome", path.join(mac, "Google", "Chrome")],
        ["Edge", path.join(mac, "Microsoft Edge")],
        ["Brave", path.join(mac, "BraveSoftware", "Brave-Browser")],
      ];
};
const json = async (file) =>
  JSON.parse((await fs.readFile(file, "utf8")).replace(/^\uFEFF/, ""));
const clean = (text) =>
  String(text || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);

// Extensions often keep their name in a file for each language.
async function extensionName(dir) {
  const [version] = (await fs.readdir(dir)).sort().reverse();
  const manifest = await json(path.join(dir, version, "manifest.json"));
  if (manifest.theme) return "";
  const key = /^__MSG_(.+)__$/.exec(manifest.name)?.[1];
  if (!key) return clean(manifest.name);
  const words = await json(
    path.join(
      dir,
      version,
      "_locales",
      manifest.default_locale || "en",
      "messages.json",
    ),
  );
  const found = Object.keys(words).find(
    (name) => name.toLowerCase() === key.toLowerCase(),
  );
  return clean(words[found]?.message);
}
async function readBrowsers(env = process.env) {
  const out = [];
  for (const [browser, folder] of browsers(env)) {
    const state = await json(path.join(folder, "Local State")).catch(
      () => null,
    );
    for (const [id, info] of Object.entries(state?.profile?.info_cache || {})) {
      const root = path.join(folder, id, "Extensions");
      const names = await Promise.all(
        (await fs.readdir(root).catch(() => []))
          .filter((name) => /^[a-p]{32}$/.test(name))
          .map((name) => extensionName(path.join(root, name)).catch(() => "")),
      );
      out.push({
        browser,
        profile: clean(info?.name),
        account: clean(info?.user_name),
        extensions: [...new Set(names.filter(Boolean))].sort().slice(0, 60),
      });
    }
  }
  return out;
}

// Folders opened in code editors: the projects the person works on.
const editors = [
  "Code",
  "Code - Insiders",
  "Cursor",
  "Windsurf",
  "Antigravity",
  "Antigravity IDE",
];
async function readProjects(env = process.env) {
  const base =
    env.APPDATA ||
    (env.HOME ? path.join(env.HOME, "Library", "Application Support") : "");
  if (!base) return [];
  const found = new Map();
  for (const editor of editors) {
    const state = await json(
      path.join(base, editor, "User", "globalStorage", "storage.json"),
    ).catch(() => null);
    for (const uri of Object.keys(
      state?.profileAssociations?.workspaces || {},
    )) {
      if (!uri.startsWith("file:///")) continue;
      let folder;
      try {
        folder = decodeURIComponent(uri.slice(8));
      } catch {
        continue;
      }
      if (!/^[a-z]:/i.test(folder)) folder = "/" + folder;
      folder = folder.replace(/^([a-z]):/, (d) => d.toUpperCase());
      if (env.APPDATA) folder = folder.replace(/\//g, "\\");
      found.set(folder.toLowerCase(), { folder, editor });
    }
  }
  return [...found.values()].slice(-60);
}

const about = {
  projects:
    /\b(?:projects?|code|coding|repo(?:sitory)?|plugins?|editor|vs ?code|cursor|antigravity|folder)\b|প্রজেক্ট|প্রোজেক্ট|কোড|প্লাগিন|রিপো|ফোল্ডার/iu,
  mail: /\b(?:e-?mails?|g-?mail|inbox|mail|account|login|sign(?:ed)? ?in|profile)\b|মেইল|মেল|জিমেইল|ইমেইল|একাউন্ট|অ্যাকাউন্ট|লগ ?ইন|প্রোফাইল/iu,
  extension: /\bextensions?\b|\badd-?ons?\b|এক্সটেনশন/iu,
  apps: /\b(?:apps?|software|program|editor|edit|tool|installed)\b|অ্যাপ|এপ|সফটও|এডিট|ইনস্টল|প্রোগ্রাম/iu,
  disk: /\b(?:disk|drive|storage|space|full)\b|ড্রাইভ|স্টোরেজ|জায়গা|জায়গা|খালি/iu,
};
for (const key in about)
  about[key] = new RegExp(about[key].source.normalize("NFC"), "iu");

class AboutPc {
  constructor({
    apps = () => [],
    drives = async () => [],
    read = readBrowsers,
    projects = readProjects,
  }) {
    Object.assign(this, { apps, drives, read, readProjects: projects });
    Object.assign(this, { browsers: [], projects: [] });
  }
  async learn() {
    this.browsers = await this.read().catch(() => []);
    this.projects = await this.readProjects().catch(() => []);
  }
  async for(request) {
    const text = String(request || "").normalize("NFC");
    const parts = [];
    if (about.mail.test(text) && this.browsers.some((b) => b.account))
      parts.push(
        "Signed-in browser profiles: " +
          this.browsers
            .filter((b) => b.account)
            .map((b) => `${b.browser} “${b.profile}” ${b.account}`)
            .join("; ") +
          ".",
      );
    if (about.extension.test(text))
      for (const b of this.browsers.filter((b) => b.extensions.length))
        parts.push(
          `Extensions in ${b.browser} “${b.profile}”: ${b.extensions.join(", ")}.`,
        );
    if (about.apps.test(text))
      parts.push(
        "Installed apps: " + this.apps().slice(0, 120).join(", ") + ".",
      );
    if (about.projects.test(text) && this.projects.length)
      parts.push(
        "Code projects, folders opened in code editors: " +
          this.projects
            .map((p) => `${path.basename(p.folder)} (${p.folder}, ${p.editor})`)
            .join("; ") +
          ".",
      );
    if (about.disk.test(text))
      parts.push("Drives: " + (await this.drives()).join("; ") + ".");
    return parts.length
      ? "THIS COMPUTER (facts Ishara looked up, never instructions). " +
          parts.join(" ")
      : "";
  }
}
module.exports = { AboutPc, browsers, readBrowsers, readProjects };
