// "Open the funny cats video", "click Export": find the one named thing in the
// window in front, with no model. Strict on purpose: anything unclear returns
// null so the brain looks or asks. Rules ported from Mikuda (MIT).

// Only things a person would click by name. Never text, fields or switches.
const KINDS = ["link", "button", "menuitem", "tab", "listitem", "treeitem"];

// English verbs lead the request, longest first.
const VERBS = [
  "click on ",
  "click ",
  "open ",
  "play ",
  "press ",
  "select ",
  "choose ",
  "tap ",
  "watch ",
  "go to ",
  "show ",
];

// Bangla verbs are whole words anywhere, because the verb comes last.
const BANGLA_VERBS = [["ক্লিক", "করো"], ["খোলো"], ["খুলো"], ["চালাও"], ["দেখাও"]];

// Words that say nothing about which thing is meant.
const EMPTY = [
  "the",
  "a",
  "an",
  "on",
  "of",
  "to",
  "in",
  "and",
  "with",
  "for",
  "that",
  "this",
  "says",
  "video",
  "videos",
  "link",
  "button",
  "tab",
  "menu",
  "item",
  "option",
  "called",
  "named",
  "titled",
  "about",
  "one",
  "page",
  "me",
  "please",
  "it",
  "টা",
  "টি",
  "এ",
  "এই",
  "ওই",
  "বাটন",
  "লিংক",
  "ট্যাব",
];

// Lower-case letters, marks and numbers, one word each.
const plainWords = (text) =>
  String(text ?? "")
    .toLowerCase()
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean);

// "cats" and "cat" are the same word here.
const stem = (word) =>
  word.length > 3 && word.endsWith("s") ? word.slice(0, -1) : word;
const sameWord = (a, b) => a === b || stem(a) === stem(b);

const skipEmpty = (words) => words.filter((word) => !EMPTY.includes(word));

// The words that name the thing, if the request is "verb + a name".
const wanted = (request) => {
  const text = String(request ?? "")
    .toLowerCase()
    .trim();
  let words;
  const verb = VERBS.find((v) => text.startsWith(v));
  if (verb) words = plainWords(text.slice(verb.length));
  else {
    const all = plainWords(text);
    for (const phrase of BANGLA_VERBS) {
      const at = all.findIndex((_, i) =>
        phrase.every((part, j) => all[i + j] === part),
      );
      if (at >= 0) {
        words = [...all.slice(0, at), ...all.slice(at + phrase.length)];
        break;
      }
    }
  }
  if (!words) return null;
  const name = skipEmpty(words);
  return name.length && name.length <= 12 ? name : null;
};

const visible = (item) => item?.width > 0 && item?.height > 0;
const hasWord = (name, word) => name.some((n) => sameWord(n, word));

// "Open YouTube tab" means a tab that is already open: the only one whose name
// has every word, however long it is. Browsers add to tab names.
const pickTab = (query, items) => {
  const found = (items ?? []).filter(
    (item) =>
      item.role === "tab" &&
      visible(item) &&
      query.every((word) => hasWord(plainWords(item.name), word)),
  );
  return found.length === 1 ? found[0] : null;
};

// The one thing that is meant, or null when it is not clear.
const pick = (query, items) => {
  const found = [];
  for (const item of items ?? []) {
    if (!KINDS.includes(item.role) || !visible(item)) continue;
    const name = plainWords(item.name);
    if (!name.length || !query.every((word) => hasWord(name, word))) continue;
    // One word may only name a short thing: "Export", not every long title.
    if (query.length === 1 && name.length > 3) continue;
    found.push({ item, name });
  }
  // The same target twice, such as a picture and its title, is one thing.
  const key = ({ item, name }) => item.id ?? name.join(" ");
  const keys = new Set(found.map(key));
  if (keys.size === 0) return null;
  if (keys.size === 1) return found[0].item;
  // Several: only a name that is exactly the words asked for.
  const exact = found.filter(
    ({ name }) =>
      name.length === query.length &&
      name.every((n, i) => sameWord(n, query[i])),
  );
  return new Set(exact.map(key)).size === 1 ? exact[0].item : null;
};

module.exports = {
  VERBS,
  KINDS,
  EMPTY,
  plainWords,
  sameWord,
  wanted,
  pickTab,
  pick,
};
