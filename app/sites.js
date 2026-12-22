// Which of the person's browsers they use for a site, so “open Freemius” goes
// straight to the one where they work with it. It reads the browsers' own list
// of visited pages, keeps only host names and counts in memory, and an AI hears
// about a site only when the request names it.
const { promises: fs, existsSync } = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { browsers } = require("./about-pc");
const { asksToDelete } = require("./gmail");

const day = 864e5;
// Google's services share one domain. People call them by these names.
const google = {
  mail: ["gmail", "https://mail.google.com/mail/"],
  docs: ["google docs", "https://docs.google.com/document/"],
  drive: ["google drive", "https://drive.google.com/"],
  calendar: ["google calendar", "https://calendar.google.com/"],
  analytics: ["google analytics", "https://analytics.google.com/"],
  search: ["search console", "https://search.google.com/search-console"],
  meet: ["google meet", "https://meet.google.com/"],
  ads: ["google ads", "https://ads.google.com/"],
};
const shared = new Set(["co", "com", "org", "net", "gov", "ac", "edu"]);
function siteName(host) {
  const parts = host.replace(/^www\./, "").split(".");
  if (host.endsWith(".google.com")) return google[parts[0]]?.[0] || "";
  if (parts.length < 2) return "";
  return shared.has(parts.at(-2)) && parts.length > 2
    ? parts.at(-3)
    : parts.at(-2);
}

// Bangla and English spellings of one name share their consonants:
// “ফ্রিমিয়াস” and “freemius” are both f-r-m-s.
const bangla = {
  কখ: "k",
  গঘ: "g",
  চছ: "c",
  জঝয: "j",
  টঠতথৎ: "t",
  ডঢদধ: "d",
  নণঙংঞ: "n",
  প: "p",
  ফ: "f",
  বভ: "b",
  ম: "m",
  রঢ়ড়: "r",
  ল: "l",
  শষস: "s",
};
const letters = new Map(
  Object.entries(bangla).flatMap(([from, to]) => [...from].map((c) => [c, to])),
);
function skeleton(word) {
  const text = String(word)
    .normalize("NFC")
    .toLowerCase()
    .replace(/\u09af\u09bc/g, "");
  const out = /\p{Script=Bengali}/u.test(text)
    ? [...text].map((c) => letters.get(c) || "").join("")
    : text
        .replace(/ph/g, "f")
        .replace(/sh/g, "s")
        .replace(/ch/g, "c")
        .replace(/c(?=[eiy])/g, "s")
        .replace(/ck|c(?!$)|q/g, "k")
        .replace(/x/g, "ks")
        .replace(/v/g, "b")
        .replace(/z/g, "j")
        .replace(/[^a-z]|[aeiouhwy]/g, "");
  return out.replace(/(.)\1+/g, "$1");
}
// Too few consonants to compare by sound.
const spelled = {
  youtube: /(?:ইউ|ইয়ু|ইউ ?)(?:টি|টু)উ?ব/u,
};
const endings = /(?:গুলোতে|গুলো|টাতে|টায়|টাকে|টার|তে|টা|এর|ের|কে|ে|র)$/u;
const tokens = (text) =>
  String(text)
    .normalize("NFC")
    .toLowerCase()
    .match(/[\p{L}\p{M}\p{N}]+/gu) || [];
// How surely a request names something: 2 for the same word, 1 for a name that
// only sounds alike, 0 for no.
function names(request, name) {
  const said = tokens(request);
  const want = name.toLowerCase();
  if (want.includes(" ")) return said.join(" ").includes(want) ? 2 : 0;
  if (want.length > 2 && said.includes(want)) return 2;
  if (spelled[want]?.test(String(request).normalize("NFC"))) return 2;
  const bones = skeleton(want);
  if (bones.length < 3) return 0;
  return said.some(
    (word) =>
      /\p{Script=Bengali}/u.test(word) &&
      [word, word.replace(endings, "")].some((w) => skeleton(w) === bones),
  )
    ? 1
    : 0;
}

// Where a request first speaks of a site. What comes later is often only an
// example or an exception.
function mentioned(text, name) {
  const at = [
    text.toLowerCase().indexOf(name.toLowerCase()),
    spelled[name.toLowerCase()] ? text.search(spelled[name.toLowerCase()]) : -1,
    name === "gmail" ? text.search(mail) : -1,
  ].filter((i) => i >= 0);
  return at.length ? Math.min(...at) : text.length;
}
function readVisits(file, since) {
  const { DatabaseSync } = require("node:sqlite");
  // The browser keeps this file open. “immutable” reads it without a lock and
  // without leaving a copy anywhere.
  const address = pathToFileURL(file);
  address.search = "?mode=ro&immutable=1";
  const db = new DatabaseSync(address, { readOnly: true });
  try {
    // Chrome counts microseconds from 1601.
    const from = (since + 11644473600000) * 1000;
    // Edge copies Chrome's history and Chrome copies other computers'. Those
    // rows have a source. Only visits made here say where someone works.
    return db
      .prepare(
        `SELECT substr(u.url, 1, 120) url, COUNT(*) n,
           CAST(MAX(v.visit_time) / 1000000 AS INTEGER) t
         FROM visits v JOIN urls u ON u.id = v.url
         LEFT JOIN visit_source s ON s.id = v.id
         WHERE s.id IS NULL AND v.visit_time > ? AND u.url LIKE 'https://%'
         GROUP BY u.id`,
      )
      .all(from);
  } finally {
    db.close();
  }
}
const entrance = /\/(?:log-?in|sign-?in|log-?out|sign-?up|auth|oauth|sso)\b/i;
// Whether a profile has loaded Ishara's extension from this folder.
async function hasExtension(profile, folder) {
  const said = JSON.stringify(folder).slice(1, -1).toLowerCase();
  for (const name of ["Secure Preferences", "Preferences"]) {
    const text = await fs
      .readFile(path.join(profile, name), "utf8")
      .catch(() => "");
    if (text.toLowerCase().includes(said)) return true;
  }
  return false;
}
async function readSites(
  env = process.env,
  { now = Date.now(), visits = readVisits, extension = "" } = {},
) {
  const out = [];
  for (const [browser, folder] of browsers(env)) {
    const state = await fs
      .readFile(path.join(folder, "Local State"), "utf8")
      .then((text) => JSON.parse(text))
      .catch(() => null);
    for (const [id, info] of Object.entries(state?.profile?.info_cache || {})) {
      if (!/^(?:Default|Profile \d{1,3})$/.test(id)) continue;
      const linked =
        !!extension && (await hasExtension(path.join(folder, id), extension));
      const file = path.join(folder, id, "History");
      let rows = [];
      try {
        if (existsSync(file)) rows = visits(file, now - 60 * day);
      } catch {
        // In use, or a format this version doesn't know.
      }
      const hosts = new Map();
      for (const { url, n, t } of rows) {
        const host = URL.parse(url)?.host;
        if (!host || entrance.test(url)) continue;
        const entry = hosts.get(host) || { host, visits: 0, last: 0 };
        entry.visits += Number(n) || 0;
        entry.last = Math.max(entry.last, Number(t) * 1000 - 11644473600000);
        hosts.set(host, entry);
      }
      for (const entry of hosts.values()) {
        const name = siteName(entry.host);
        if (!name || entry.visits < 3) continue;
        const ago = (now - entry.last) / day;
        out.push({
          ...entry,
          name,
          browser,
          id,
          linked,
          profile: String(info?.name || "").slice(0, 60),
          account: String(info?.user_name || "").slice(0, 80),
          score:
            entry.visits * (ago < 3 ? 4 : ago < 14 ? 2 : ago < 45 ? 1 : 0.3),
        });
      }
    }
  }
  return out;
}

// “send a mail to …”, not “read my mail”.
const mail = /\b(?:e-?mails?|g-?mail|mails?|inbox)\b|মেইল|মেল|জিমেইল|ইমেইল/iu;
const writes =
  /\b(?:send|write|compose|draft)\b|\b(?:e-?)?mail (?:to )?\p{Lu}|(?:মেইল|মেল|ইমেইল|জিমেইল)\s+(?:টা |একটা )?(?:করো|কর|করে দাও|করে দে|দাও|দিয়ে দাও|পাঠাও|পাঠিয়ে দাও|লেখো|লিখো)(?![\p{L}\p{M}])|(?:পাঠাও|পাঠিয়ে দাও|লেখো|লিখে দাও)(?![\p{L}\p{M}])/u;

// “the mails I sent”: Gmail has a page for those.
const sent = /\bsent\b|পাঠানো মে(?:ই)?ল/iu;

class Sites {
  constructor({
    read = readSites,
    hidden = () => false,
    extension = () => "",
  } = {}) {
    Object.assign(this, { read, hidden, extension, list: [] });
  }
  async learn() {
    this.list = await this.read(process.env, {
      extension: this.extension(),
    }).catch(() => []);
  }
  // The profile someone works in most, for “open Chrome”. Without one, a
  // browser with several profiles asks whose window to open.
  profile(browser) {
    const total = new Map();
    for (const s of this.list)
      if (s.browser === browser)
        total.set(s.id, (total.get(s.id) || 0) + s.score);
    return [...total].sort((a, b) => b[1] - a[1])[0]?.[0] || "";
  }
  // Where the person is signed in to the site of an address.
  at(url) {
    const name = siteName(URL.parse(url)?.host || "");
    const [best] = this.list
      .filter((s) => name && s.name === name && !this.hidden(s.host))
      .sort((a, b) => b.score - a.score);
    return best ? { ...best, url } : null;
  }
  // The browser and profile to use for what a request names.
  for(request) {
    const text = String(request || "").normalize("NFC");
    const aboutMail = mail.test(text);
    const found = [];
    for (const site of this.list) {
      const sure =
        names(text, site.name) || (aboutMail && site.name === "gmail" ? 2 : 0);
      if (sure && !this.hidden(site.host))
        found.push({ ...site, sure, first: mentioned(text, site.name) });
    }
    if (!found.length) return null;
    // A named profile or account wins over the one used most.
    const asked = (s) =>
      [
        s.profile,
        s.account.split("@")[0],
        s.account.split("@")[1]?.split(".")[0],
      ]
        .filter((one) => one && one.toLowerCase() !== s.name && one !== "gmail")
        .some((one) => names(text, one) === 2);
    found.sort(
      (a, b) =>
        asked(b) - asked(a) ||
        b.sure - a.sure ||
        // “Clean my mail, but keep what WordPress.org sent” is about the mail.
        a.first - b.first ||
        // With accounts in several profiles, stay in the one that has Ishara's
        // extension. Work that began there must not go on in another mailbox.
        !!b.linked - !!a.linked ||
        b.score - a.score,
    );
    const [best] = found;
    const home =
      Object.values(google).find(([name]) => name === best.name)?.[1] ||
      `https://${best.host}/`;
    // A full address in the request goes straight there, in that profile.
    const exact = (text.match(/https:\/\/[^\s"'<>()]+/g) || [])
      .map((one) => one.replace(/[.,;:!?।]+$/u, ""))
      .find((one) => URL.parse(one)?.host === URL.parse(home).host);
    const url =
      exact ||
      (best.name === "gmail" && sent.test(text) ? home + "#sent" : home);
    const seen = new Set([best.browser + best.id]);
    // Looking in another profile is for reading. Nothing is deleted there.
    const others = (asksToDelete(text) ? [] : found).filter((s) => {
      const key = s.browser + s.id;
      return s.name === best.name && !seen.has(key) && seen.add(key);
    });
    return {
      ...best,
      url,
      // Writing a mail has its own way, which fills the message in.
      compose: best.name === "gmail" && writes.test(text),
      others: others.slice(0, 3).map((s) => ({ ...s, url })),
    };
  }
}
const letter = ({ subject, text }) =>
  "https://mail.google.com/mail/?view=cm&fs=1&tf=1&su=" +
  encodeURIComponent(subject) +
  "&body=" +
  encodeURIComponent(text);

const programs = {
  Chrome: ["Google\\Chrome\\Application\\chrome.exe", "Google Chrome"],
  Edge: ["Microsoft\\Edge\\Application\\msedge.exe", "Microsoft Edge"],
  Brave: [
    "BraveSoftware\\Brave-Browser\\Application\\brave.exe",
    "Brave Browser",
  ],
};
// The program and arguments that open an address in one profile.
function opener(
  { browser, id, url },
  { platform = process.platform, env = process.env, exists = existsSync } = {},
) {
  const [file, app] = programs[browser] || [];
  if (!file || !/^(?:Default|Profile \d{1,3})$/.test(id)) return null;
  if (url !== undefined && !/^https:\/\/[^\s"]+$/.test(url)) return null;
  const args = [`--profile-directory=${id}`, ...(url ? [url] : [])];
  if (platform === "darwin")
    return ["/usr/bin/open", ["-na", app, "--args", ...args]];
  if (platform !== "win32") return null;
  const found = [env.ProgramFiles, env["ProgramFiles(x86)"], env.LOCALAPPDATA]
    .filter(Boolean)
    .map((root) => path.win32.join(root, file))
    .find(exists);
  return found ? [found, args] : null;
}
module.exports = {
  Sites,
  letter,
  readSites,
  siteName,
  skeleton,
  names,
  opener,
};
