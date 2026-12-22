const { languageCode } = require("./languages");
const { pointerMode } = require("./input-guard");
const { validNotes } = require("./personal");
const { validMemories, limits } = require("./habits");
const { ownNumber } = require("./to-me");
const { isTheme } = require("./themes");

// Settings apply one at a time, as soon as someone changes them. Each has its
// own check, so a window can't store anything else.
const flag = (value) => typeof value === "boolean";
const options = {
  voice: flag,
  autoListen: flag,
  localVoice: flag,
  googleVoice: flag,
  hearing: (value) => ["here", "google"].includes(value),
  pace: (value) => ["careful", "normal", "fast"].includes(value),
  shareControls: flag,
  automaticUpdates: flag,
  agents: flag,
  speak: flag,
  mark: flag,
  quick: flag,
  theme: isTheme,
  appearance: (value) => ["", "light", "dark"].includes(value),
  uiLanguage: (value) =>
    ["", "en", "bn", "ko", "zh-Hans", "zh-Hant"].includes(value),
  resume: flag,
  beside: flag,
  watch: flag,
  sign: flag,
  ownPhone: (value) => value === "" || ownNumber(value) === value,
  knows: flag,
  chrome: flag,
  holdToTalk: flag,
  stillMouse: flag,
  memories: validMemories,
  dailyLimit: (value) => limits.includes(value),
  wakeWord: flag,
  appNotes: validNotes,
  skillsOff: (value) =>
    Array.isArray(value) &&
    value.length <= 200 &&
    value.every((id) => typeof id === "string" && /^[a-z0-9-]{1,40}$/.test(id)),
  mode: (value) => ["act", "preview", "guide"].includes(value),
  reviewMode: (value) => ["matters", "all", "never"].includes(value),
  speed: (value) => ["", "priority", "ultrafast"].includes(value),
  pointerMode: (value) => value === pointerMode(value),
  language: (value) =>
    typeof value === "string" && languageCode(value) === value,
  view: (value) => ["front", "screen"].includes(value),
  privateWords: (value) =>
    Array.isArray(value) &&
    value.length <= 50 &&
    value.every((w) => typeof w === "string" && w.trim() && w.length <= 60),
  preferences: (value) => typeof value === "string" && value.length <= 3000,
  show: (value) => ["bar", "dock", "both"].includes(value),
  setupStep: (value) =>
    typeof value === "string" && /^[a-z]{1,20}$/.test(value),
};
function setOption(config, name, value) {
  if (!Object.hasOwn(options, name) || !options[name](value))
    throw Error("That setting couldn’t be changed.");
  const next = { ...config, [name]: value };
  // Sharing button names is on by default for the person's own plan. Turning
  // it off here is their choice and is kept.
  if (name === "shareControls") next.namesChosen = true;
  return next;
}
module.exports = { setOption };
