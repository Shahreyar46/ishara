// A clear Bangla command becomes the English phrase the instant commands
// already know, so every check and rule stays the same. Anything that is not
// clearly one of these returns null and goes on as it was said. Bangla puts
// the verb last: “ক্রোম খোলো” is “Chrome open”. Ported in part from Mikuda
// (MIT), src/instant/bangla.rs.

const isBangla = (text) => /[\u0980-\u09ff]/.test(text);

// Bangla letters such as “ড়” can be written as one letter or as two. Here they
// are always one, joiners are dropped and Bangla digits are written as ours.
function plainLetters(text) {
  return String(text)
    .replace(/\u09a1\u09bc/g, "\u09dc")
    .replace(/\u09a2\u09bc/g, "\u09dd")
    .replace(/\u09af\u09bc/g, "\u09df")
    .replace(/[\u200b-\u200d\u2060\ufeff]/g, "")
    .replace(/[\u09e6-\u09ef]/g, (d) => String(d.charCodeAt(0) - 0x09e6));
}
// One space between words, no punctuation at the end or between them.
function plain(text) {
  return plainLetters(text)
    .replace(/[,;?？!।]/g, " ")
    .replace(/\.+(?=\s|$)/g, " ")
    .trim()
    .split(/\s+/)
    .join(" ")
    .toLowerCase();
}

// Polite words around a request.
const politeBefore = [
  "ইশারা",
  "হে",
  "হেই",
  "প্লিজ",
  "একটু",
  "দয়া করে",
  "আচ্ছা",
  "তুমি",
  "আপনি",
  "এখন",
  "এবার",
  // “My Facebook” is just Facebook.
  "আমার",
].map(plain);
const politeAfter = ["প্লিজ", "তো", "একটু", "এখন", "দয়া করে"].map(plain);
function bare(text) {
  let words = text;
  for (;;) {
    const was = words;
    for (const s of politeBefore)
      if (words.startsWith(s + " ")) words = words.slice(s.length + 1);
    for (const e of politeAfter)
      if (words.endsWith(" " + e)) words = words.slice(0, -e.length - 1);
    if (words === was) return words;
  }
}
// “ক্রোম খোলো খোলো”: a word said twice at the end counts once.
function once(words) {
  const list = words.split(" ");
  while (list.length > 2 && list.at(-1) === list.at(-2)) list.pop();
  return list.join(" ");
}
// Ways to say “do” at the end, all made “করো”.
const doing = ["করে দাও", "করে দিন", "করে দে", "করুন", "করেন", "কর"].map(plain);
function withDo(words) {
  for (const e of doing)
    if (words.endsWith(" " + e)) return words.slice(0, -e.length) + "করো";
  return words;
}

const cross = (nouns, verbs) =>
  nouns.flatMap((n) => verbs.map((v) => n + " " + v));
const sound = ["ভলিউম", "সাউন্ড", "আওয়াজ", "শব্দ"];
const song = ["গান", "গানটা", "গানটি", "মিউজিক", "গানটাকে"];

// Whole commands, said one way or another.
const phrases = [
  [
    [
      "নিচে স্ক্রল করো",
      "নিচে যাও",
      "নিচে নামো",
      "নিচে যান",
      "নিচে নামুন",
      "স্ক্রল ডাউন",
      "স্ক্রল ডাউন করো",
      "নিচে",
    ],
    "scroll down",
  ],
  [
    [
      "উপরে স্ক্রল করো",
      "ওপরে স্ক্রল করো",
      "উপরে যাও",
      "ওপরে যাও",
      "উপরে যান",
      "ওপরে যান",
      "উপরে ওঠো",
      "ওপরে ওঠো",
      "স্ক্রল আপ",
      "স্ক্রল আপ করো",
    ],
    "scroll up",
  ],
  [["কপি করো", "কপি"], "copy"],
  [["পেস্ট করো", "পেস্ট"], "paste"],
  [["কাট করো"], "cut"],
  [
    [
      "আনডু করো",
      "আনডু",
      "আগের মতো করো",
      "আগের অবস্থায় ফেরাও",
      "আগের অবস্থায় যাও",
      "আগের অবস্থায় ফিরে যাও",
    ],
    "undo",
  ],
  [["রিডু করো", "রিডু"], "redo"],
  [
    [
      "সব সিলেক্ট করো",
      "সব নির্বাচন করো",
      "সব বাছাই করো",
      "সবকিছু সিলেক্ট করো",
      "সবগুলো সিলেক্ট করো",
      "সিলেক্ট অল করো",
      "সিলেক্ট অল",
    ],
    "select all",
  ],
  [["সেভ করো", "সেভ", "সংরক্ষণ করো"], "save"],
  [
    [
      "নতুন ট্যাব খোলো",
      "নতুন ট্যাব",
      "একটা নতুন ট্যাব খোলো",
      "নতুন ট্যাব খুলে দাও",
      "নতুন ট্যাব খুলুন",
      "নতুন ট্যাব ওপেন করো",
    ],
    "new tab",
  ],
  [
    [
      "ট্যাব বন্ধ করো",
      "ট্যাবটা বন্ধ করো",
      "এই ট্যাব বন্ধ করো",
      "ট্যাব ক্লোজ করো",
      "ট্যাবটি বন্ধ করো",
    ],
    "close tab",
  ],
  [
    [
      "বন্ধ করা ট্যাব খোলো",
      "বন্ধ করা ট্যাব আবার খোলো",
      "বন্ধ ট্যাব আবার খোলো",
      "আগের ট্যাব আবার খোলো",
      "ট্যাব আবার খোলো",
      "ট্যাবটা আবার খোলো",
      "বন্ধ করা ট্যাবটা খোলো",
    ],
    "reopen tab",
  ],
  [
    [
      "রিফ্রেশ করো",
      "রিফ্রেশ",
      "রিলোড করো",
      "পেজ রিফ্রেশ করো",
      "পেজটা রিফ্রেশ করো",
      "পেজ রিলোড করো",
    ],
    "refresh",
  ],
  [
    [
      "পেছনে যাও",
      "পিছনে যাও",
      "পেছনে যান",
      "পিছনে যান",
      "পেছনে চলো",
      "পিছনে চলো",
      "ব্যাক করো",
      "আগের পেজে যাও",
    ],
    "go back",
  ],
  [
    ["সামনে যাও", "সামনে যান", "সামনে চলো", "ফরওয়ার্ড করো", "পরের পেজে যাও"],
    "go forward",
  ],
  [["জুম ইন করো", "জুম ইন", "জুম বাড়াও"], "zoom in"],
  [["জুম আউট করো", "জুম আউট", "জুম কমাও"], "zoom out"],
  [
    ["ডেস্কটপ দেখাও", "ডেস্কটপ দেখান", "ডেস্কটপে যাও", "ডেস্কটপ দেখাও"],
    "show desktop",
  ],
  [
    [
      "সব ছোট করো",
      "সব মিনিমাইজ করো",
      "সবকিছু ছোট করো",
      "সব উইন্ডো ছোট করো",
      "সবগুলো ছোট করো",
    ],
    "minimize all",
  ],
  [
    [
      "কী কী খোলা আছে",
      "কি কি খোলা আছে",
      "কী খোলা আছে",
      "কি খোলা আছে",
      "কী কী অ্যাপ খোলা আছে",
      "কি কি অ্যাপ খোলা আছে",
      "কোন কোন অ্যাপ খোলা আছে",
    ],
    "what is open",
  ],
  [["ছোট করো", "মিনিমাইজ করো", "এটা ছোট করো"], "minimize it"],
  [["বড় করো", "ম্যাক্সিমাইজ করো", "এটা বড় করো"], "maximize it"],
  [["বন্ধ করো", "ক্লোজ করো"], "close it"],
  [
    cross(sound, ["বাড়াও", "বাড়ান", "বাড়িয়ে দাও", "বেশি করো", "বাড়িয়ে দিন"]),
    "volume up",
  ],
  [
    cross(sound, ["কমাও", "কমান", "কমিয়ে দাও", "কম করো", "কমিয়ে দিন"]),
    "volume down",
  ],
  [["মিউট করো", "মিউট", ...cross(sound, ["বন্ধ করো", "মিউট করো"])], "mute"],
  [
    ["আনমিউট করো", "আনমিউট", ...cross(sound, ["চালু করো", "আনমিউট করো"])],
    "unmute",
  ],
  [
    [
      "পরের গান",
      "পরের গানটা",
      "নেক্সট গান",
      "পরের গান চালাও",
      "পরের গানে যাও",
      "পরের গান বাজাও",
    ],
    "next song",
  ],
  [
    [
      "আগের গান",
      "আগের গানটা",
      "আগের গান চালাও",
      "আগের গানে যাও",
      "আগের গান বাজাও",
      "প্রিভিয়াস গান",
    ],
    "previous song",
  ],
  [
    ["থামাও", "পজ করো", ...cross(song, ["থামাও", "পজ করো", "বন্ধ করো"])],
    "pause",
  ],
  [
    [
      "প্লে করো",
      ...cross(song, ["চালাও", "চালু করো", "বাজাও", "ছাড়ো", "প্লে করো"]),
    ],
    "play",
  ],
];
const phraseTable = new Map();
for (const [said, english] of phrases)
  for (const one of said) {
    const key = plain(one);
    if (!phraseTable.has(key)) phraseTable.set(key, english);
  }

// Apps and sites, as Whisper writes them in Bangla letters.
const names = Object.fromEntries(
  Object.entries({
    "গুগল ক্রোম": "google chrome",
    ক্রোম: "chrome",
    গুগল: "google",
    ইউটিউব: "youtube",
    জিমেইল: "gmail",
    গিটহাব: "github",
    উইকিপিডিয়া: "wikipedia",
    ফিগমা: "figma",
    ক্যালকুলেটর: "calculator",
    ক্যালকুলেটার: "calculator",
    নোটপ্যাড: "notepad",
    "নোট প্যাড": "notepad",
    "ফাইল এক্সপ্লোরার": "file explorer",
    সেটিংস: "settings",
    সেটিং: "settings",
    "মাইক্রোসফট এজ": "microsoft edge",
    এজ: "edge",
    ফটোশপ: "photoshop",
    এক্সেল: "excel",
    ওয়ার্ড: "word",
    পাওয়ারপয়েন্ট: "powerpoint",
    স্পটিফাই: "spotify",
    হোয়াটসঅ্যাপ: "whatsapp",
    টেলিগ্রাম: "telegram",
    ডিসকর্ড: "discord",
    "ভিএস কোড": "vs code",
    পেইন্ট: "paint",
    ক্যামেরা: "camera",
    ক্যালেন্ডার: "calendar",
    টার্মিনাল: "terminal",
    ফায়ারফক্স: "firefox",
    ফেসবুক: "facebook",
    ইনস্টাগ্রাম: "instagram",
    লিংকডইন: "linkedin",
    লিঙ্কডইন: "linkedin",
    নেটফ্লিক্স: "netflix",
    চ্যাটজিপিটি: "chatgpt",
    "টাস্ক ম্যানেজার": "task manager",
    "স্নিপিং টুল": "snipping tool",
    ঘড়ি: "clock",
  }).map(([bangla, english]) => [plain(bangla), english]),
);
// “এটা” and the like: the window in front.
const here = [
  "এটা",
  "এটি",
  "এটাকে",
  "এই উইন্ডো",
  "উইন্ডো",
  "উইন্ডোটা",
  "উইন্ডোটাকে",
  "এই অ্যাপ",
  "অ্যাপটা",
  "অ্যাপটাকে",
].map(plain);

// Words for what kind of thing was named, said after the name.
const kinds = [
  "অ্যাপটাকে",
  "অ্যাপটা",
  "অ্যাপটি",
  "অ্যাপে",
  "অ্যাপ",
  "ব্রাউজারটা",
  "ব্রাউজারে",
  "ব্রাউজার",
  "সফটওয়্যারটা",
  "সফটওয়্যার",
  "প্রোগ্রামটা",
  "প্রোগ্রাম",
].map(plain);

// The English name of an app said in Bangla, or as it is if it is written in
// English letters already.
function name(said) {
  let thing = said.trim();
  if (!thing) return null;
  if (here.includes(thing)) return "it";
  // “পেইন্ট অ্যাপটা”, “Chrome ব্রাউজারে”: the kind of thing after its name.
  for (const kind of kinds)
    if (thing.endsWith(" " + kind)) {
      thing = thing.slice(0, -kind.length - 1).trim();
      break;
    }
  if (!isBangla(thing)) return thing;
  // “ক্রোমটা”, “ক্রোমে”, “ক্রোমের”: the name with an ending.
  const forms = [thing];
  for (const e of ["টাকে", "টা", "টি", "তে", "ের", "র", "ে", " এ", "-এ", "এ"])
    if (thing.endsWith(e) && thing.length > e.length)
      forms.push(thing.slice(0, -e.length).trim());
  for (const form of forms) if (Object.hasOwn(names, form)) return names[form];
  // “Chrome-এ”: an English name with a Bangla ending.
  const english = forms.find((form) => form !== thing && !isBangla(form));
  return english || null;
}

const verbs = (list) => list.map(plain);
const open = verbs([
  "খুলে দাও",
  "খুলে দিন",
  "খোলো",
  "খুলো",
  "খোল",
  "খুলুন",
  "ওপেন করো",
  "চালু করো",
  "অন করো",
  "লঞ্চ করো",
  "স্টার্ট করো",
]);
const go = verbs(["যাও", "চলো", "যান", "চলুন", "সুইচ করো", "নিয়ে যাও"]);
const close = verbs(["বন্ধ করো", "ক্লোজ করো"]);
const small = verbs(["মিনিমাইজ করো", "ছোট করো"]);
const big = verbs(["ম্যাক্সিমাইজ করো", "বড় করো"]);
const search = verbs([
  "সার্চ করো",
  "খোঁজো",
  "খুঁজো",
  "খোঁজ",
  "খুঁজে দাও",
  "খুঁজে দেখাও",
  "খোঁজ করো",
]);
const asking = new Set(
  verbs([
    "কী",
    "কি",
    "কীভাবে",
    "কিভাবে",
    "কেন",
    "কোথায়",
    "কখন",
    "কেমন",
    "কত",
    "কে",
    "কার",
    "কাকে",
    "কোন",
  ]),
);

// What comes before one of `list` at the end.
function head(words, list) {
  for (const verb of list) {
    if (words.endsWith(" " + verb)) {
      const rest = words.slice(0, -verb.length - 1).trim();
      if (rest) return rest;
    }
  }
  return null;
}

// Writing a letter or a poem needs thinking, not typing.
const composing =
  /ইমেইল|ইমেল|চিঠি|কবিতা|গল্প|প্রবন্ধ|রচনা|আবেদন|কোড|অনুচ্ছেদ|email|letter|essay|poem|story|code/iu;
// “লেখো আমি আসছি” or “আমি আসছি টাইপ করো”. Kept as it was said. “লেখো”
// counts only at the very start: “চিঠি লিখে দাও” asks to write a letter.
function toType(text) {
  const said = text
    .trim()
    .replace(/^(?:ইশারা|হে ইশারা)[,،]?\s+/u, "")
    .replace(/[\u200b-\u200d\ufeff]/g, "");
  let typed;
  for (const verb of ["লেখো", "লিখো", "টাইপ করো"]) {
    if (said.startsWith(verb + " ")) {
      typed = said.slice(verb.length).trim();
      break;
    }
  }
  if (typed === undefined) {
    const end = said.replace(/[।.!]+$/u, "").trimEnd();
    for (const verb of ["টাইপ করে দাও", "টাইপ করো"]) {
      if (end.endsWith(" " + verb)) {
        typed = end.slice(0, -verb.length - 1).trim();
        break;
      }
    }
  }
  if (typed === undefined) return undefined;
  return typed && !composing.test(typed) ? typed : null;
}

// The English for a Bangla command, or null when it isn't a clear one.
function banglaCommand(text) {
  if (typeof text !== "string" || !isBangla(text) || /[\n\r]/.test(text))
    return null;
  const typed = toType(text);
  if (typed !== undefined) return typed ? "type " + typed : null;
  const words = withDo(bare(once(plain(text))));
  const whole = phraseTable.get(words);
  if (whole) return whole;
  if (/[?？]/.test(text) || words.split(" ").some((w) => asking.has(w)))
    return null;
  const query = head(words, search);
  if (query) {
    for (const [site, english] of [
      ["ইউটিউবে", "search youtube for "],
      ["ইউটিউব এ", "search youtube for "],
      ["গুগলে", "search "],
      ["গুগল এ", "search "],
    ]) {
      const start = plain(site) + " ";
      if (query.startsWith(start) && query.length > start.length)
        return english + query.slice(start.length);
    }
    return "search " + query;
  }
  for (const [list, verb] of [
    [close, "close"],
    [small, "minimize"],
    [big, "maximize"],
    [open, "open"],
    [go, "go to"],
  ]) {
    const thing = head(words, list);
    if (!thing) continue;
    const english = name(thing);
    if (!english || (english === "it" && ["open", "go to"].includes(verb)))
      return null;
    return `${verb} ${english}`;
  }
  return null;
}

module.exports = { banglaCommand, plainLetters, isBangla };
