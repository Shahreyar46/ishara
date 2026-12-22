// One line per request in a file on this computer, so speed is measured,
// not guessed. The request text is trimmed and nothing the model said, no
// picture and no key ever goes in. When a request went wrong, the reason
// Ishara showed is kept too, so the file can be sent when asking for help.
const fs = require("node:fs");
const path = require("node:path");

const HEAD =
  "time (UTC),brain,lane,request,first action (s),all (s),replies,ended,correct,why\n";
// The same tasks Mikuda times itself with, so the two can be compared row
// by row. Task 12 is the person's own.
const TEST_TASKS = [
  "Open Notepad and type hello from Ishara",
  "Open youtube.com",
  "Search the web for weather today",
  "Open Calculator and work out 48 times 37",
  "Open my Downloads folder",
  "Make a new folder called Test on the desktop",
  "Scroll down",
  "Open the Display page in Windows Settings",
  "Copy the address of this browser tab and paste it into Notepad",
  "Open a new browser tab and go to wikipedia.org",
  "Find 4 YouTube videos about cats and list their titles and links in a new Google Sheet",
];
const requestLength = 120;
const reasonLength = 200;
// A change smaller than this is "the same".
const same = 0.1;

const seconds = (ms) => (ms / 1000).toFixed(1);
const endings = { done: "finished", stopped: "stopped", paused: "stopped" };

// One text field: on one line, short, never read as a formula.
function quoted(value, length) {
  let text = String(value ?? "")
    .replace(/[\r\n]+/g, " ")
    .trim()
    .slice(0, length);
  // A spreadsheet must not take a request for a formula.
  if (/^[=+\-@]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}
function line(item, now = Date.now) {
  const at = Number.isFinite(item.at) ? item.at : now();
  const ended = Number.isFinite(item.ended) ? item.ended : now();
  const request = quoted(item.text, requestLength);
  const ending = endings[item.state] || "problem";
  return [
    new Date(at).toISOString().replace(/\.\d{3}Z$/, "Z"),
    item.brain || "none",
    item.lane || "screen",
    request,
    Number.isFinite(item.firstAt) ? seconds(item.firstAt - at) : "",
    seconds(Math.max(0, ended - at)),
    item.replies || 0,
    ending,
    "",
    // Only what went wrong. A finished request's answer is the model's.
    ending === "problem" && item.answer
      ? quoted(item.answer, reasonLength)
      : "",
  ].join(",");
}

// One CSV line into its fields. Quotes are doubled inside a quoted field.
function fields(text) {
  const out = [];
  let field = "",
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') ((field += '"'), i++);
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") (out.push(field), (field = ""));
    else field += c;
  }
  out.push(field);
  return out;
}

function parseRows(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return [];
  const head = fields(lines[0]).map((h) => h.trim());
  const at = (name) => head.indexOf(name);
  const [time, brain, request] = [at("time (UTC)"), at("brain"), at("request")];
  if (time < 0 || brain < 0 || request < 0) return [];
  const [lane, first, all, replies, ended, correct] = [
    at("lane"),
    at("first action (s)"),
    at("all (s)"),
    at("replies"),
    at("ended"),
    at("correct"),
  ];
  return lines.slice(1).map((l) => {
    const f = fields(l);
    const text = (i) => (i >= 0 ? (f[i] ?? "").trim() : "");
    const number = (i) => {
      const n = Number.parseFloat(text(i));
      return Number.isFinite(n) ? n : null;
    };
    const yes = text(correct).toLowerCase();
    return {
      time: text(time),
      brain: text(brain),
      lane: text(lane),
      request: text(request).replace(/^'/, ""),
      first: number(first),
      all: number(all),
      replies: number(replies),
      ended: text(ended),
      correct: yes ? ["yes", "y", "true", "1"].includes(yes) : null,
    };
  });
}

class Times {
  constructor({ file, now = Date.now, fs: files = fs } = {}) {
    Object.assign(this, { file, now, fs: files });
  }
  path() {
    return typeof this.file === "function" ? this.file() : this.file;
  }
  // Never let the log stop a request.
  record(item) {
    try {
      const file = this.path();
      if (!this.fs.existsSync(file)) {
        this.fs.mkdirSync(path.dirname(file), { recursive: true });
        this.fs.writeFileSync(file, HEAD);
      }
      this.fs.appendFileSync(file, line(item, this.now) + "\n");
    } catch {
      // The folder may be read-only. Timing is a convenience.
    }
  }
  rows() {
    try {
      return parseRows(this.fs.readFileSync(this.path(), "utf8"));
    } catch {
      return [];
    }
  }
}

// Words only, small letters, without "hey Ishara" before them: a spoken
// request is written a little differently each time.
function plain(text) {
  const words = String(text)
    .toLowerCase()
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean);
  for (const start of [["hey", "ishara"], ["ishara"], ["ইশারা"]])
    if (start.every((w, i) => words[i] === w)) words.splice(0, start.length);
  return words.join(" ");
}

function middle(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const half = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[half]
    : (sorted[half - 1] + sorted[half]) / 2;
}
const shown = (value) => (value === null ? "–" : value.toFixed(1));
const count = (value) => (value === null ? "–" : String(Math.round(value)));

// A time counts only when the work finished: a stopped task is quick for
// the wrong reason.
function sum(rows) {
  const done = rows.filter((r) => r.ended === "finished");
  const pick = (get) => middle(done.map(get).filter((v) => Number.isFinite(v)));
  return {
    tries: rows.length,
    finished: done.length,
    first: pick((r) => r.first),
    all: pick((r) => r.all),
    replies: pick((r) => r.replies),
  };
}
const tries = (s) => `${s.tries} (${s.finished} finished)`;

function verdict(before, after) {
  if (before === null && after === null) return "–";
  if (before === null) return "new";
  if (after === null) return "not tried again";
  if (after < before * (1 - same)) return "faster";
  if (after > before * (1 + same)) return "slower";
  return "same";
}

function taskNumber(request) {
  const asked = plain(request);
  const i = TEST_TASKS.findIndex((t) => plain(t) === asked);
  return i < 0 ? null : i + 1;
}

// The tables, in Markdown. With `since` (YYYY-MM-DD), rows before that day
// are "before" and the rest "after".
function table(rows, { since } = {}) {
  const after = (row) => !since || row.time >= since;
  const split = !!since;
  let text = "## Test tasks\n\n";
  text += since
    ? `Before ${since} → from ${since} on. Times are middle values of finished tries.\n\n`
    : "Times are middle values of finished tries.\n\n";
  text +=
    "| # | Brain | Lane | Tries | First action (s) | Whole (s) | Replies |" +
    (split ? " Change |" : "") +
    "\n|---|---|---|---|---|---|---|" +
    (split ? "---|" : "") +
    "\n";
  const groups = new Map();
  for (const row of rows) {
    const number = taskNumber(row.request);
    if (!number) continue;
    const key = `${String(number).padStart(2, "0")}|${row.brain}|${row.lane}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  const seen = new Set();
  for (const key of [...groups.keys()].sort()) {
    const group = groups.get(key);
    const [number, brain, lane] = key.split("|");
    seen.add(Number(number));
    const now = sum(group.filter(after));
    const was = sum(group.filter((r) => !after(r)));
    const whole = split
      ? `${shown(was.all)} → ${shown(now.all)}`
      : shown(now.all);
    text += `| ${Number(number)} | ${brain} | ${lane} | ${tries(now)} | ${shown(now.first)} | ${whole} | ${count(now.replies)} |`;
    if (split) text += ` ${verdict(was.all, now.all)} |`;
    text += "\n";
  }
  const missing = TEST_TASKS.map((_, i) => i + 1).filter((n) => !seen.has(n));
  if (missing.length)
    text += `\nNot tried yet: ${missing.join(", ")}. The tasks are in app/times.js (TEST_TASKS).\n`;
  text +=
    "\n## All requests\n\n| Lane | Tries | First action (s) | Whole (s) |\n|---|---|---|---|\n";
  const lanes = new Map();
  for (const row of rows.filter(after)) {
    if (!lanes.has(row.lane)) lanes.set(row.lane, []);
    lanes.get(row.lane).push(row);
  }
  for (const lane of [...lanes.keys()].sort()) {
    const s = sum(lanes.get(lane));
    text += `| ${lane} | ${tries(s)} | ${shown(s.first)} | ${shown(s.all)} |\n`;
  }
  return text;
}

// The same folder Electron's app.getPath("userData") gives.
function dataFolder(env = process.env, platform = process.platform) {
  if (env.ISHARA_DATA) return env.ISHARA_DATA;
  if (platform === "win32")
    return path.win32.join(
      env.APPDATA ||
        path.win32.join(env.USERPROFILE || "", "AppData", "Roaming"),
      "Ishara",
    );
  const home = env.HOME || "";
  if (platform === "darwin")
    return path.posix.join(home, "Library", "Application Support", "Ishara");
  return path.posix.join(
    env.XDG_CONFIG_HOME || path.posix.join(home, ".config"),
    "Ishara",
  );
}

module.exports = {
  HEAD,
  TEST_TASKS,
  Times,
  line,
  parseRows,
  plain,
  table,
  dataFolder,
};
