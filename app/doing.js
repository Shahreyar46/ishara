// What Ishara is doing, from the request's own words, so that it costs no
// model trip: "Playing 2048" from "can you play 2048 for me?". Said and shown
// the moment the work starts. Null when the request does not say what to do.
// The English rules follow Mikuda's live.rs.
const WORDS_AT_MOST = 6;
const LETTERS_AT_MOST = 38;
// What starts a request, and how the title says it.
const DOING = {
  add: "Adding",
  answer: "Answering",
  arrange: "Arranging",
  book: "Booking",
  build: "Building",
  change: "Changing",
  check: "Checking",
  clean: "Cleaning",
  click: "Clicking",
  close: "Closing",
  compare: "Comparing",
  convert: "Converting",
  copy: "Copying",
  create: "Creating",
  crop: "Cropping",
  delete: "Deleting",
  describe: "Describing",
  design: "Designing",
  download: "Downloading",
  draft: "Drafting",
  draw: "Drawing",
  edit: "Editing",
  export: "Exporting",
  fill: "Filling",
  find: "Finding",
  fix: "Fixing",
  go: "Going",
  install: "Installing",
  look: "Looking",
  make: "Making",
  move: "Moving",
  mute: "Muting",
  open: "Opening",
  organize: "Organizing",
  paint: "Painting",
  pause: "Pausing",
  plan: "Planning",
  play: "Playing",
  post: "Posting",
  prepare: "Preparing",
  press: "Pressing",
  read: "Reading",
  remove: "Removing",
  rename: "Renaming",
  reply: "Replying",
  resize: "Resizing",
  save: "Saving",
  schedule: "Scheduling",
  scroll: "Scrolling",
  search: "Searching",
  send: "Sending",
  show: "Showing",
  sketch: "Sketching",
  sort: "Sorting",
  start: "Starting",
  stop: "Stopping",
  summarize: "Summarizing",
  switch: "Switching",
  translate: "Translating",
  turn: "Turning",
  type: "Typing",
  update: "Updating",
  write: "Writing",
};
// What people say before what they want.
const BEFORE = new Set(
  "a ahead alright and can could go hello help hey hi i ishara just kindly let's lets like me need next no now ok okay please so then to want will would yes you".split(
    " ",
  ),
);
// Words that begin another thought.
const JOINS = new Set([
  "and",
  "then",
  "because",
  "so",
  "but",
  "which",
  "that",
  "please",
]);
// A title never ends in the middle of a thought.
const DANGLING = new Set(
  "a an the to in on of for my with me your from at by".split(" "),
);
// Bangla puts the verb last: "ফেসবুক খোলো" becomes "ফেসবুক খুলছি".
const BANGLA = [
  ["ওপেন করো", "খুলছি"],
  ["ওপেন কর", "খুলছি"],
  ["খোলো", "খুলছি"],
  ["খুলো", "খুলছি"],
  ["খোল", "খুলছি"],
  ["বন্ধ করো", "বন্ধ করছি"],
  ["বন্ধ কর", "বন্ধ করছি"],
  ["ক্লোজ করো", "বন্ধ করছি"],
  ["প্লে করো", "চালাচ্ছি"],
  ["চালাও", "চালাচ্ছি"],
  ["চালা", "চালাচ্ছি"],
  ["লেখো", "লিখছি"],
  ["লিখো", "লিখছি"],
  ["লেখ", "লিখছি"],
  ["সার্চ করো", "খুঁজছি"],
  ["খোঁজো", "খুঁজছি"],
  ["খুঁজো", "খুঁজছি"],
  ["পাঠাও", "পাঠাচ্ছি"],
  ["দেখাও", "দেখাচ্ছি"],
];
const ENDS = /[,.;:!?।]+$/;
const bare = (word) =>
  word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "").toLowerCase();

function doing(request) {
  const words = String(request || "")
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return null;
  if (/[\u0985-\u09b9]/.test(request)) return bangla(words);
  const says = (word) => DOING[bare(word)] || null;
  let start = null;
  for (let at = 0; at < words.length; at++) {
    const said = says(words[at]);
    // "Go ahead and play" is about playing.
    if (
      said &&
      !(said === "Going" && words[at + 1] && bare(words[at + 1]) !== "to")
    ) {
      start = [at, said];
      break;
    }
    if (!BEFORE.has(bare(words[at]))) return null;
  }
  if (!start) return null;
  // "Open Excalidraw and draw a plan" is about drawing.
  if (["Opening", "Going", "Starting"].includes(start[1]))
    for (let at = start[0] + 2; at < words.length; at++) {
      const joined =
        ["and", "then"].includes(bare(words[at - 1])) ||
        ENDS.test(words[at - 1]);
      const next = joined && says(words[at]);
      if (next) {
        start = [at, next];
        break;
      }
    }
  const title = [start[1]];
  for (const word of words.slice(start[0] + 1)) {
    const plain = bare(word);
    if (JOINS.has(plain) || title.length >= WORDS_AT_MOST) break;
    if (title.length === 1 && plain === "me") continue;
    const clean = word.replace(ENDS, "");
    const long = title.reduce((n, w) => n + w.length + 1, 0);
    if (long + clean.length > LETTERS_AT_MOST) break;
    title.push(clean);
    if (ENDS.test(word)) break;
  }
  while (title.length > 1 && DANGLING.has(bare(title.at(-1)))) title.pop();
  return title.join(" ");
}

function bangla(words) {
  const text = words.join(" ").replace(ENDS, "");
  for (const [verb, says] of BANGLA) {
    if (!text.endsWith(" " + verb)) continue;
    const what = text.slice(0, -verb.length).trim().split(/\s+/);
    if (!what.length || what.length > WORDS_AT_MOST) return null;
    return what.join(" ") + " " + says;
  }
  return null;
}

module.exports = { doing };
