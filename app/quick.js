// Which requests the quick model may do. Judged by the words alone, with no
// model trip. When unsure, say no: a hard task on the quick model costs more
// time than a simple one on the clever model. Rules follow Mikuda's quick.rs.
const WORDS_AT_MOST = 14;
// Words that join two pieces of work. One join is still simple.
const JOINS = ["and", "then", "after", "also", "plus", "এবং", "তারপর"];
// Beginnings of words that mean thinking, writing or many items.
const HEAVY = [
  "sheet",
  "spreadsheet",
  "table",
  "excel",
  "doc",
  "design",
  "banner",
  "logo",
  "draw",
  "write",
  "essay",
  "story",
  "summar",
  "compare",
  "explain",
  "why",
  "plan",
  "analy",
  "translat",
  "fix",
  "debug",
  "code",
  "research",
  "email",
  "mail",
  "each",
  "every",
  "list",
  "find",
  "figure",
  "লিখ",
  "লেখ",
  "ব্যাখ্যা",
  "তুলনা",
  "খুঁজ",
  "তালিকা",
  "প্রত্যেক",
  "ইমেইল",
  "মেইল",
  "শিট",
  "ডিজাইন",
  "লোগো",
];
// More than two of something is a bigger task. Bangla ones take a suffix.
const MANY = ["three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const MANY_START = ["তিন", "চার", "পাঁচ", "ছয়", "সাত", "আট", "নয়", "দশ"];
const GO_ON = new Set(
  "ok okay yes yeah sure please go ahead on do it continue proceed again try now".split(
    " ",
  ),
);

function words(text) {
  return String(text ?? "")
    .toLowerCase()
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean);
}

// Whether it only says to go on with what was talked about, such as "Okay,
// go ahead". How hard that is, these words do not tell.
function goesOn(text) {
  const list = words(text);
  return list.length > 0 && list.every((word) => GO_ON.has(word));
}

// Whether the quick model may do this request.
function simple(text) {
  const list = words(text);
  if (!list.length || list.length > WORDS_AT_MOST) return false;
  const heavy = (word) => HEAVY.some((start) => word.startsWith(start));
  const many = (word) =>
    MANY.includes(word) ||
    MANY_START.some((start) => word.startsWith(start)) ||
    (/^\d+$/.test(word) && Number(word) > 2);
  if (list.some((word) => heavy(word) || many(word))) return false;
  let joins = list.filter((word) => JOINS.includes(word)).length;
  // "তার পর" is written as two words.
  for (let i = 0; i < list.length - 1; i++)
    if (list[i] === "তার" && list[i + 1] === "পর") joins++;
  return joins <= 1;
}

module.exports = { simple, goesOn };
