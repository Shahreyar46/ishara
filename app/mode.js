// How far Ishara may go. “act” does the work. “preview” lists what it would do
// and “guide” only explains and draws. Neither ever sends input.
const modes = ["act", "preview", "guide"];
const { drawings } = require("./commands");
const harmless = [...drawings, "wait", "zoom"];
const workMode = (value) => (modes.includes(value) ? value : "act");
const onlyMarks = (steps) => steps.every((s) => harmless.includes(s.action));
const guideRule =
  "GUIDE MODE: you must not act. Explain in short steps what the person should do, and mark the place with label, box or line. Never click, type, press, scroll or open anything.";

// Null when the steps may run. Otherwise nothing runs, and this is the reply.
function withheld(mode, steps, describe, tr) {
  if (workMode(mode) === "act" || onlyMarks(steps)) return null;
  if (mode === "guide") return tr("Guide mode is on. Nothing was done.");
  const list = steps
    .filter((s) => !harmless.includes(s.action))
    .map(
      (s) =>
        "• " +
        describe(s) +
        (["type", "press"].includes(s.action) ? ": " + s.text : ""),
    );
  return [tr("Preview. Nothing was done. Ishara would do this:"), ...list].join(
    "\n",
  );
}
// How quickly steps follow each other. “slow” is the setting from before.
const paces = {
  careful: { frames: 16, rest: 250 },
  normal: { frames: 1, rest: 55 },
  fast: { frames: 1, rest: 15 },
};
const paceName = ({ pace, slow }) =>
  Object.hasOwn(paces, pace ?? "") ? pace : slow ? "careful" : "normal";
const paceOf = (config) => paces[paceName(config)];
// “Clear the drawings”. Happens on this computer, without an AI.
const clearsMarks = (text) =>
  /^(?:(?:hey )?ishara,? )?(?:please )?(?:clear|remove|hide|erase) (?:all )?(?:the |your |my )?(?:drawings?|marks?|labels?|circles?|boxes)(?: please)?[.!]?$/i.test(
    text.trim(),
  );
module.exports = {
  workMode,
  withheld,
  guideRule,
  paceName,
  paceOf,
  clearsMarks,
};
