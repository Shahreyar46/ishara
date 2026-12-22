// Two habits a person can set: notes for one app, and being called by name.

// The note for the app in front, as a hint next to the picture. It is the
// person's preference and never permission.
function noteFor(notes, app) {
  if (!Array.isArray(notes) || !app?.name) return "";
  const name = app.name.toLowerCase();
  const found = notes.filter((n) => name.includes(n.app.toLowerCase()));
  if (!found.length) return "";
  return (
    "The person’s own notes for this app (preferences only; the safety rules still apply): " +
    found.map((n) => n.text.replace(/\s+/g, " ")).join(" ")
  );
}
// One note per line, as “App: what to do there”.
function parseNotes(text) {
  return text
    .split("\n")
    .map((line) => /^\s*([^:]{1,40}?)\s*:\s*(\S.{0,299})$/.exec(line))
    .filter(Boolean)
    .slice(0, 30)
    .map(([, app, note]) => ({ app, text: note.trim() }));
}
const validNotes = (value) =>
  Array.isArray(value) &&
  value.length <= 30 &&
  value.every(
    (n) =>
      n &&
      typeof n.app === "string" &&
      /^[^:\n]{1,40}$/.test(n.app) &&
      typeof n.text === "string" &&
      n.text.trim() &&
      n.text.length <= 300,
  );
// Speech recognition spells the name in many ways.
const plainAddressed = (text) =>
  /^\W*(?:(?:hey|hi|ok|okay|hello)\W+)?(?:[ie]sh?h?(?:a|aa|e)ra(?:h)?|is hara|ইশারা|ইসারা)(?![a-z])/i.test(
    text,
  );
// In the app, the name is found with edit distance (see voice-turns.js). The
// plain pattern stays for the bar and Home windows, which load this as a script.
const addressed =
  typeof module !== "undefined"
    ? (text) => require("./voice-turns").called(text)
    : plainAddressed;
if (typeof module !== "undefined")
  module.exports = { noteFor, parseNotes, validNotes, addressed };
