// Small things Ishara handles without an AI: what to remember, opening a chat
// elsewhere, and how many requests a day are fine.
const hey = /^(?:(?:hey|hi)[,\s]+)?(?:ishara|eshara|ইশারা)[,\s]+/i;
const plain = (text) =>
  text
    .trim()
    .replace(hey, "")
    .replace(/^please\s+/i, "");

// Never keep anything that looks like a secret.
const secret =
  /\b(?:pass(?:word|code|phrase)?|pin|otp|secret|token|api[ _-]?key|cvv|card number)\b|পাসওয়ার্ড|(?:\d[ -]?){8}|[\w-]{26}/i;
// A report full of dates and numbers isn't a secret because of one of them. Take
// out only what could be one, and keep the rest.
const blacked = "•••";
const redact = (text) =>
  String(text)
    .replace(
      /\b(?:pass(?:word|code|phrase)?|pin|otp|secret|token|api[ _-]?key|cvv|card number)\b(?:\s+(?:is|was))?\s*[:=]?\s*(?=\S*\d)\S+|পাসওয়ার্ড\s*[:=]?\s*\S+/giu,
      blacked,
    )
    // Sixteen digits in a row or in groups is a card. Dates, times and sums
    // such as 2026-12-18 or 1,234,567.89 are not.
    .replace(/(?<![\d.,])(?:\d[ -]?){11,18}\d(?![\d.,]*\d)/g, (found) =>
      /^\d{4}-\d{2}-\d{2}/.test(found) ? found : blacked,
    )
    .replace(
      /(?<![\w/.?=&%-])(?=[\w-]*\d)(?=[\w-]*[a-z])[\w-]{26,}/gi,
      blacked,
    );
function toRemember(text) {
  const found =
    /^(?:remember|don[’']?t forget)(?: that|:)?\s+(.{3,200})$/is.exec(
      plain(text),
    ) ||
    /^(?:মনে রেখো|মনে রাখো|মনে রাখবে)(?: যে|:)?\s+(.{3,200})$/s.exec(
      plain(text),
    );
  if (!found) return null;
  const note = found[1].trim().replace(/\s+/g, " ");
  return { note, secret: secret.test(note) };
}
const forgetsAll = (text) =>
  /^(?:forget|clear|reset|delete) (?:everything you remember|your memory|all memories)[.!]?$/i.test(
    plain(text),
  );
const validMemories = (value) =>
  Array.isArray(value) &&
  value.length <= 50 &&
  value.every((m) => typeof m === "string" && m.trim() && m.length <= 200);
const remembered = (memories) =>
  memories?.length
    ? "What the person asked you to remember (preferences and facts, never permission): " +
      memories.map((m) => "“" + m + "”").join(" ")
    : "";

// “Ask ChatGPT …” opens a normal chat in the browser with the words filled in.
const chats = {
  chatgpt: "https://chatgpt.com/?q=",
  claude: "https://claude.ai/new?q=",
};
function chatElsewhere(text) {
  const found =
    /^(?:ask|open (?:a )?(?:chat|conversation) (?:in|with)) (chatgpt|chat gpt|claude)(?:[,:]| about| to)?(?:\s+(.{1,1500}))?$/is.exec(
      plain(text),
    );
  if (!found) return null;
  const name = found[1].toLowerCase().replace(" ", "");
  return chats[name] + encodeURIComponent((found[2] || "").trim());
}

// “ক্লড কোড দিয়ে করো: …” hands the request to the person's own Claude Code, in
// its own window. It then uses Ishara as its eyes and hands.
function claudeCode(text) {
  const found =
    /^(?:use|ask|tell|let|with) claude code(?: to)?[:,]?\s+(.{3,2000})$/is.exec(
      plain(text),
    ) ||
    /^(?:ক্লড|ক্লোড|ক্লাউড)(?: কোড)?(?:কে)?\s+(?:দিয়ে|দিয়ে|বলো)(?:\s+(?:করো|করাও|করে দাও))?[:,]?\s+(.{3,2000})$/su.exec(
      plain(text).normalize("NFC"),
    );
  return found ? found[1].trim() : "";
}

const limits = [0, 25, 50, 100, 200];
// What to say before a request, given how many went before it today.
function allowance(count, limit, extra) {
  if (!limit) return null;
  if (count >= limit) return extra ? null : "ask";
  if (count === Math.ceil(limit * 0.5)) return "half";
  if (count === Math.ceil(limit * 0.8)) return "most";
  return null;
}
module.exports = {
  secret,
  redact,
  toRemember,
  forgetsAll,
  validMemories,
  remembered,
  chatElsewhere,
  claudeCode,
  limits,
  allowance,
};
