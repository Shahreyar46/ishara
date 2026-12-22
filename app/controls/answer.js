// Hears “Allow” or the other button while a question is open. Speech becomes
// text on this computer, even when a live model was listening before.
const { Speech } = require("../speech");

const bare = (text) =>
  String(text)
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();
// Short, whole answers in English and Bangla. Anything else asks again.
const refusals = [
  "no",
  "cancel",
  "stop",
  "dont",
  "no thanks",
  "dont do it",
  "না",
  "করো না",
  "বাতিল",
  "থামো",
].map(bare);
const agreements = ["allow", "yes", "হ্যাঁ", "হা", "করো", "অনুমতি দিলাম"].map(
  bare,
);

// Yes counts only as the whole sentence. Saying no is easier on purpose.
function spokenAnswer(text, { yes, no }) {
  const said = bare(text);
  if (!said) return null;
  if ([bare(no), ...refusals].includes(said)) return false;
  return said === bare(yes) || agreements.includes(said) ? true : null;
}
// Whether a spoken yes answers this question. Sending and deleting need the
// talk key held while it was said, so a video or someone nearby can't.
function voiceAllows(words, yes, keyHeld) {
  if (yes !== true) return false;
  if (words.spoken) return true;
  return words.held === true && keyHeld === true;
}

class Answer {
  constructor({ rate, words, transcribe, answer, level, held }) {
    this.controller = new AbortController();
    // Whether the talk key was down for every loud block of what was said.
    this.held = held;
    this.keyed = true;
    // Whatever was being said when the question appeared isn't an answer to it.
    this.quiet = 0;
    const { signal } = this.controller;
    this.level = level;
    this.speech = new Speech(
      () => {},
      async (audio) => {
        // Taken when the words end, before the wait for the text.
        const keyed = !!this.held && this.keyed;
        this.keyed = true;
        const text = await transcribe(audio, signal).catch(() => "");
        if (signal.aborted) return;
        const result = spokenAnswer(text, words);
        if (result !== null) answer(result, { held: keyed });
      },
      undefined,
      rate,
    );
    // One or two words, so there is no pause to wait out.
    this.speech.pauseBlocks = 18;
  }
  audio(bytes) {
    if (this.controller.signal.aborted) return;
    const data = Buffer.from(bytes);
    if (this.quiet < 8) {
      let peak = 0;
      for (let i = 0; i + 1 < data.length; i += 2)
        peak += data.readInt16LE(i) ** 2;
      this.quiet = peak / (data.length / 2) < 380 ** 2 ? this.quiet + 1 : 0;
      return;
    }
    if (this.held) {
      let power = 0;
      for (let i = 0; i + 1 < data.length; i += 2)
        power += data.readInt16LE(i) ** 2;
      if (power / (data.length / 2) >= 380 ** 2 && this.held() !== true)
        this.keyed = false;
    }
    this.speech.push(data);
  }
  // The talk key was pressed to answer: nothing before it is still going.
  listen() {
    this.quiet = 8;
  }
  // The talk key was let go: what was said so far is the whole answer.
  finish() {
    if (!this.controller.signal.aborted) this.speech.finish();
  }
  close() {
    this.controller.abort();
    this.speech.reset();
  }
}
module.exports = { Answer, spokenAnswer, voiceAllows };
