// Every app in the person's own Start menu or Applications folder can be
// opened by its name. The list stays on this computer: an AI only learns that
// it may use the name of any installed app.
const { execFile, spawn } = require("node:child_process");
const { once } = require("node:events");
const { promises: fs } = require("node:fs");
const os = require("node:os");
const path = require("node:path");

// Manuals, websites and uninstallers sit in the Start menu too.
const notApps =
  /^https?:|\.(?:url|html?|txt|pdf|chm|ini|md|rtf|docx?)$|^app\.ishara/i;
const removes = /\b(?:uninstall|uninstaller|remove|deinstallieren)\b/i;
// The names people use in Bangla.
const bangla = {
  নোটপ্যাড: "notepad",
  ক্যালকুলেটর: "calculator",
  পেইন্ট: "paint",
  পেন্ট: "paint",
  ক্রোম: "chrome",
  ব্রেভ: "brave",
  স্ল্যাক: "slack",
  হোয়াটসঅ্যাপ: "whatsapp",
  ওয়ার্ড: "word",
  এক্সেল: "excel",
  ক্যামেরা: "camera",
  সেটিংস: "settings",
  ক্যালেন্ডার: "calendar",
  ফটোস: "photos",
  অভ্র: "avro keyboard",
  ক্লক: "clock",
  ঘড়ি: "clock",
  আউটলুক: "outlook",
  টিমস: "teams",
  এজ: "edge",
  টার্মিনাল: "terminal",
  টেলিগ্রাম: "telegram",
  ডিসকর্ড: "discord",
  জুম: "zoom",
  স্পটিফাই: "spotify",
  ফিগমা: "figma",
  ফটোশপ: "photoshop",
  ইলাস্ট্রেটর: "illustrator",
  প্রিমিয়ার: "premiere pro",
  ক্যাপকাট: "capcut",
  ফিলমোরা: "filmora",
  ক্লিপচ্যাম্প: "clipchamp",
  ব্লেন্ডার: "blender",
  পাওয়ারপয়েন্ট: "powerpoint",
  কার্সর: "cursor",
  এন্টিগ্র্যাভিটি: "antigravity",
  অ্যান্টিগ্র্যাভিটি: "antigravity",
  এন্টিগ্রাভিটি: "antigravity",
  অ্যান্টিগ্রাভিটি: "antigravity",
  "এন্টি ক্যাভিটি": "antigravity",
  "অ্যান্টি ক্যাভিটি": "antigravity",
  এন্টিক্যাভিটি: "antigravity",
  অ্যান্টিক্যাভিটি: "antigravity",
  ডকার: "docker desktop",
  "মিডিয়া প্লেয়ার": "media player",
  "ভিএস কোড": "visual studio code",
  "টাস্ক ম্যানেজার": "task manager",
  "ফাইল এক্সপ্লোরার": "file explorer",
  "কন্ট্রোল প্যানেল": "control panel",
  "স্নিপিং টুল": "snipping tool",
  "স্টিকি নোটস": "sticky notes",
};
const plain = (text) =>
  String(text)
    .normalize("NFC")
    .toLowerCase()
    .replace(/\.app$/, "")
    .replace(/[^\p{L}\p{M}\p{N}+#]+/gu, " ")
    .trim();
const names = Object.fromEntries(
  Object.entries(bangla).map(([from, to]) => [plain(from), to]),
);
const toEnglish = (text) =>
  Object.hasOwn(names, plain(text)) ? names[plain(text)] : text;
const unbranded = (text) =>
  plain(text).replace(/^(?:microsoft|google|adobe|windows) (?=.)/, "");

let apps = [];
function setApps(list) {
  const seen = new Set();
  apps = list.filter(({ name, id }) => {
    if (typeof name !== "string" || typeof id !== "string") return false;
    const key = plain(name);
    if (!key || name.length > 100 || /[\0-\x1f"]/.test(name + id)) return false;
    if (notApps.test(id) || removes.test(name) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
// The exact name, the name without its maker, and, unless `exact`, the only
// app with these words in its name ("foxit" is “Foxit PDF Reader”).
function findApp(text, exact = false) {
  const want = plain(toEnglish(text));
  if (!want) return;
  const hit =
    apps.find((app) => plain(app.name) === want) ||
    apps.find((app) => unbranded(app.name) === unbranded(want));
  if (hit || exact || want.length < 3) return hit;
  const some = apps.filter((app) =>
    (" " + plain(app.name) + " ").includes(" " + want + " "),
  );
  const first = some.filter((app) => plain(app.name).startsWith(want + " "));
  return some.length === 1
    ? some[0]
    : first.length === 1
      ? first[0]
      : undefined;
}

// The app on this computer that a request has to happen in. A messenger counts
// by its name alone, other names only when an app is asked for: “photos” or
// “settings” may as well be a page on a website.
const messengers =
  /^(?:slack|whatsapp|telegram|signal|discord|teams|messenger|wechat|viber|skype|zoom|kakaotalk|lark|feishu|dingtalk)\b/;
const browsers = /^(?:chrome|edge|firefox|brave|opera|safari|vivaldi|arc)\b/;
const asApp = /(?:^| )(?:apps?|application|desktop)(?: |$)|অ্যাপ|এপ|ডেস্কটপ/u;
const asSite =
  /(?:^| )(?:web|website|site|browser|online)(?: |$)|\w\.(?:com|org|net|io|dev)\b|ও\S{1,2}েব|ব্রাউজার|সাইট/u;
function namedApp(text) {
  // “ওয়” is written with one character or two.
  const said = String(text).normalize("NFC").toLowerCase();
  if (asSite.test(said) || asSite.test(plain(said))) return;
  let words = ` ${plain(said)} `;
  // Bangla joins endings to a name: “স্ল্যাকে”.
  for (const [from, to] of Object.entries(names))
    if (words.includes(" " + from)) words += to + " ";
  return apps
    .filter((app) => {
      const name = unbranded(app.name);
      return (
        name.length > 2 &&
        words.includes(` ${name} `) &&
        !browsers.test(name) &&
        (messengers.test(name) || asApp.test(words))
      );
    })
    .sort((a, b) => b.name.length - a.name.length)[0];
}

// “Read my sales, then send them on WhatsApp” begins somewhere else. Only an app
// that the first part names holds the work from the start.
const afterwards =
  /\b(?:and then|then|after(?:wards| that)|when (?:it|that)[’']?s done)\b|(?<!\p{L})(?:তারপর|এরপর|তার পর|এর পর|শেষ হলে|হয়ে গেলে)(?:ে)?(?!\p{L})/iu;
function appToStart(text) {
  const [first, ...rest] = String(text).normalize("NFC").split(afterwards);
  return rest.length && first.trim().length > 12
    ? namedApp(first)
    : namedApp(text);
}

// “Open Notepad and write …” and “ক্যালকুলেটরে … যোগ করো” say right away which
// app they need. It can open while the AI still has to read the request.
const opening =
  /^(?:(?:please|now|hey ishara|ইশারা|এখন|আমার|একটু) )*(?:(?:open|launch|start|go to|switch to|in|use) (?:up )?(?:the |my )?)?/u;
const endings = /(?:টাতে|টায়|তে|টা|ে|য়|র)$/u;
function firstApp(text, lookup = (name) => findApp(name, true)?.name) {
  const said = plain(text);
  // “ক্যালকুলেটর বন্ধ করে দাও” must not open it.
  if (
    /(?:বন্ধ|অফ|ক্লোজ)(?: |$)|(?:^| )(?:close|quit|uninstall)(?: |$)/u.test(said)
  )
    return;
  const lead = opening.exec(said)[0];
  const verb = /(?:open|launch|start|go to|switch to|in|use) /.test(lead);
  const rest = said.slice(lead.length).split(" ");
  for (let count = Math.min(3, rest.length - 1); count; count--) {
    const name = rest.slice(0, count).join(" ");
    const bare = name.replace(endings, "");
    const bangla = /\p{Script=Bengali}/u.test(rest.slice(count).join(" "));
    // Without a verb in front, only Bangla puts the app first.
    if (!verb && !bangla) continue;
    if (
      !verb &&
      bare === name &&
      !/^(?:খুলে|খোলো|ওপেন|চালু|open|অ্যাপে|অ্যাপ)/u.test(
        rest.slice(count).join(" "),
      )
    )
      continue;
    const found = lookup(name) || lookup(bare);
    if (found && !browsers.test(unbranded(found))) return found;
  }
}
const appList = () => apps.map((app) => app.name);

const run = (file, args) =>
  new Promise((resolve, reject) =>
    execFile(
      file,
      args,
      { windowsHide: true, timeout: 20000, maxBuffer: 4 << 20 },
      (error, out) => (error ? reject(error) : resolve(out)),
    ),
  );
async function windowsList(env = process.env, ask = run) {
  const shell = path.win32.join(
    env.SystemRoot || "C:\\Windows",
    "System32\\WindowsPowerShell\\v1.0\\powershell.exe",
  );
  const out = await ask(shell, [
    "-NoProfile",
    "-NonInteractive",
    "-Command",
    "[Console]::OutputEncoding=[Text.Encoding]::UTF8;ConvertTo-Json -Compress @(Get-StartApps|Select-Object Name,AppID)",
  ]);
  return [JSON.parse(out)]
    .flat()
    .map((app) => ({ name: app?.Name, id: app?.AppID }));
}
async function macList(
  roots = [
    "/Applications",
    "/Applications/Utilities",
    "/System/Applications",
    "/System/Applications/Utilities",
    path.join(os.homedir(), "Applications"),
  ],
) {
  const list = [];
  for (const root of roots)
    for (const file of await fs.readdir(root).catch(() => []))
      if (file.endsWith(".app"))
        list.push({ name: file.slice(0, -4), id: path.join(root, file) });
  return list;
}
async function loadApps(platform = process.platform) {
  if (platform === "win32") setApps(await windowsList());
  else if (platform === "darwin") setApps(await macList());
}
async function openInstalled(
  name,
  { platform = process.platform, env = process.env, start = spawn } = {},
) {
  const app = findApp(name, true);
  if (!app) throw Error("Unsupported app");
  const [file, args] =
    platform === "win32"
      ? [
          path.win32.join(env.SystemRoot || "C:\\Windows", "explorer.exe"),
          ["shell:AppsFolder\\" + app.id],
        ]
      : ["/usr/bin/open", ["-a", app.id]];
  try {
    const child = start(file, args, {
      detached: true,
      stdio: "ignore",
      shell: false,
    });
    await once(child, "spawn");
    child.unref();
  } catch {
    throw Error("Could not open " + app.name + ".");
  }
}
module.exports = {
  appList,
  findApp,
  firstApp,
  loadApps,
  macList,
  namedApp,
  appToStart,
  openInstalled,
  plain,
  setApps,
  toEnglish,
  unbranded,
  windowsList,
};
