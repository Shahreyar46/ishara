// Decides whether words were meant for Ishara, from the text alone. No sound
// and no model here. Ported from Mikuda (MIT), src/voice/heard.rs.
// Nothing in this file approves an action. It only says: ignore, listen, a
// sentence for Ishara, stop, or bye.
const ARMED = 8000;
const FOLLOW = 8000;
const SAME = 2000;
const GREETINGS = ["hey", "hi", "hay", "hello", "ok", "okay", "ei"];
// Bangla words Ishara listens for, as the English they stand for.
const BANGLA = {
  হে: "hey",
  হেই: "hey",
  হাই: "hi",
  ওকে: "ok",
  এই: "ei",
  থামো: "stop",
  থামুন: "stop",
  থাম: "stop",
  থামাও: "stop",
  স্টপ: "stop",
  বাই: "bye",
  বিদায়: "bye",
  দাঁড়াও: "wait",
  চুপ: "quiet",
};
const NAME = "ishara";
const BANGLA_NAME = "ইশারা";
// Bangla letters can be written with or without a dot below.
const plain = (word) =>
  word
    .replace(/\u09BC/g, "")
    .replace(/\u09DC/g, "\u09A1")
    .replace(/\u09DD/g, "\u09A2")
    .replace(/\u09DF/g, "\u09AF")
    .replace(/শ/g, "স");
const isBangla = (word) => /[\u0980-\u09FF]/.test(word);
function distance(a, b) {
  const x = [...a];
  const y = [...b];
  let row = Array.from({ length: y.length + 1 }, (_, i) => i);
  x.forEach((c, i) => {
    let diagonal = row[0];
    row[0] = i + 1;
    y.forEach((d, j) => {
      const next = Math.min(
        diagonal + (c === d ? 0 : 1),
        row[j] + 1,
        row[j + 1] + 1,
      );
      diagonal = row[j + 1];
      row[j + 1] = next;
    });
  });
  return row[y.length];
}
// Notes speech recognition writes for sounds, such as [BLANK_AUDIO].
function clean(text) {
  return String(text ?? "")
    .replace(/\[[^\]]*\]|\([^)]*\)|[*♪]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
function tokens(text) {
  return [...text.matchAll(/[\p{L}\p{M}\p{N}'’]+/gu)].map((m) => ({
    raw: m[0],
    start: m.index,
    end: m.index + m[0].length,
    word: m[0].replace(/['’]/g, "").toLowerCase(),
  }));
}
const words = (text) =>
  tokens(clean(text)).map((t) => BANGLA[t.word] ?? t.word);
const nearName = (word, slack) => {
  if (!word) return false;
  if (isBangla(word)) {
    const own = plain(word);
    return own.length >= 3 && distance(own, plain(BANGLA_NAME)) <= slack;
  }
  return word.length >= 4 && distance(word, NAME) <= slack;
};
// Speech writes the name in two words too: "is hara", "a shara".
const nearNameJoined = (a, b) => {
  const joined = a + b;
  return (
    !isBangla(joined) &&
    a.length <= 3 &&
    /^[aeiy]/.test(joined) &&
    /(?:ara|ra|rah)$/.test(joined) &&
    distance(joined, NAME) <= 1
  );
};
const greeting = (word) =>
  GREETINGS.includes(BANGLA[word] ?? word) || word === "ওকে";
const FILLERS = [
  "you",
  "um",
  "uh",
  "hmm",
  "hm",
  "mm",
  "mhm",
  "ah",
  "oh",
  "er",
  "okay",
  "ok",
  "thanks",
  "thank you",
  "yeah",
  "yes",
  "hey",
  "hi",
  "so",
  "আচ্ছা",
  "হুম",
  "হ্যাঁ",
  "ঠিক আছে",
  "ওকে",
  "ধন্যবাদ",
];
// Fillers a sentence may start with before the name.
const LEADING = ["um", "uh", "hmm", "er", "ah", "oh", "so", "well"];
// What follows the name when it is near the start, or null. The name counts
// as the first word, after a greeting, or after a filler such as "um".
function after(text) {
  const all = tokens(clean(text));
  const spot = (i) => {
    const one = all[i]?.word ?? "";
    const two = all[i + 1]?.word ?? "";
    const three = all[i + 2]?.word ?? "";
    if (nearName(one, 1)) return 1;
    if (nearNameJoined(one, two)) return 2;
    if (!greeting(one)) return 0;
    if (nearName(two, 2)) return 2;
    if (nearNameJoined(two, three)) return 3;
    return 0;
  };
  let start = 0;
  while (start < all.length && LEADING.includes(all[start].word)) start++;
  for (let i = 0; i < all.length; i++) {
    // A greeting anywhere may be followed by the name, but a bare name only
    // counts at the start: "I told Ishara to stop" is not a call.
    const first = i === start;
    const taken = spot(i);
    if (!taken) continue;
    const greet = greeting(all[i].word);
    if (!first && !greet) continue;
    const cleaned = clean(text);
    return cleaned
      .slice(all[i + taken - 1].end)
      .replace(/^[^\p{L}\p{N}]+/u, "")
      .trim();
  }
  return null;
}
const called = (text) => after(text) !== null;
const isStop = (text) =>
  [
    "stop",
    "stop it",
    "stop that",
    "stop stop",
    "stop now",
    "cancel",
    "enough",
  ].includes(words(text).join(" "));
const BYE = [
  "bye",
  "bye bye",
  "goodbye",
  "good bye",
  "ok bye",
  "okay bye",
  "thanks bye",
  "thank you bye",
  "bye ishara",
  "thats all",
  "that is all",
  "thanks thats all",
  "thank you thats all",
  "thanks that is all",
  "thank you that is all",
  "no thanks",
  "ঠিক আছে থাক",
  "থাক",
  "থাক ধন্যবাদ",
  "ধন্যবাদ থাক",
];
const isBye = (text) => BYE.includes(words(text).join(" "));
const isFiller = (text) => {
  const w = words(text).join(" ");
  return !w || FILLERS.includes(w);
};
// What Whisper writes for noise: it learned from videos, so it hears their
// endings.
const MADE_UP =
  /\b(?:thanks?(?: you)?(?: so much)? for (?:watching|listening)|please (?:like|subscribe)|like and (?:share|subscribe)|subscribe to (?:my|our|the) channel|don'?t forget to (?:like|subscribe)|see you (?:in the )?next (?:video|time)|subtitles by|captions by|amara\.org)\b|^\s*(?:and )?(?:please )?subscribe[.!\s]*$/i;
const isMadeUp = (text) => MADE_UP.test(clean(text).replace(/’/g, "'"));
// Whether most of what was heard is what Ishara itself just said.
function isEcho(text, own) {
  const heard = words(text);
  const said = new Set(words(own));
  const same = heard.filter((w) => said.has(w)).length;
  return heard.length >= 3 && same * 10 >= heard.length * 7;
}
// While Ishara talks: "stop" ends talk and task, "wait" or "quiet" only the
// talk, the name hands the turn over. Words Ishara is saying itself, and an
// echo of its sentence, never count.
function cutIn(text, own = "") {
  const t = clean(text);
  if (!t || isMadeUp(t)) return null;
  const said = new Set(words(own));
  const heard = words(t);
  if (isEcho(t, own) && heard.length >= 3) return null;
  if (called(t) && !said.has(NAME) && !said.has("ইশারা")) return "name";
  const asked = (word) => !said.has(word) && heard.includes(word);
  const be = heard.join(" ");
  if (asked("stop") || asked("cancel")) return "stop";
  if (asked("wait") || asked("quiet") || /\bbe quiet\b/.test(be))
    return "quiet";
  return null;
}
const order = (text) => {
  const rest = text.replace(/[.\u0964]+$/u, "");
  if (isStop(rest)) return { kind: "stop" };
  if (isBye(rest)) return { kind: "bye" };
  return { kind: "command", text: rest };
};
class Ears {
  constructor(clock = Date.now) {
    this.clock = clock;
    this.armedUntil = 0;
    this.followUntil = 0;
    this.holding = false;
    this.last = null;
  }
  // The name alone: the next sentence needs no name.
  arm(now = this.clock()) {
    this.armedUntil = now + ARMED;
  }
  // A task ended, so a short answer from the person needs no name.
  follow(now = this.clock()) {
    this.followUntil = now + FOLLOW;
  }
  // The person took over, pressed Stop, or hid Ishara.
  close() {
    this.armedUntil = this.followUntil = 0;
    this.holding = false;
    this.last = null;
  }
  get open() {
    return this.armedUntil > 0 || this.followUntil > 0;
  }
  // The window stays open while Ishara talks, and for a while after.
  speaking(on, now = this.clock()) {
    if (on && this.followUntil > now) {
      this.holding = true;
    } else if (!on && this.holding) {
      this.holding = false;
      this.followUntil = now + FOLLOW;
    }
  }
  hear(text, { busy = false, own = "", now = this.clock() } = {}) {
    // Asked twice for one sentence (heard, then submitted): same answer.
    if (this.last && this.last.text === text && now - this.last.at < SAME)
      return this.last.result;
    const result = this.decide(text, busy, own, now);
    this.last = { text, at: now, result };
    return result;
  }
  decide(text, busy, own, now) {
    const t = clean(text);
    if (!/[\p{L}\p{N}]/u.test(t) || isMadeUp(t)) return { kind: "ignore" };
    const rest = after(t);
    if (rest === "") {
      this.arm(now);
      return { kind: "listening" };
    }
    if (rest !== null) {
      this.armedUntil = this.followUntil = 0;
      const heard = order(rest);
      if (heard.kind === "bye") this.close();
      return heard;
    }
    if (busy && isStop(t)) return { kind: "stop" };
    if (this.armedUntil > now) {
      if (isFiller(t)) return { kind: "ignore" };
      this.armedUntil = 0;
      return order(t);
    }
    if (this.holding || this.followUntil > now) {
      if (isBye(t)) {
        this.close();
        return { kind: "bye" };
      }
      if (isFiller(t) || isEcho(t, own)) return { kind: "ignore" };
      this.followUntil = 0;
      this.holding = false;
      return order(t);
    }
    return { kind: "ignore" };
  }
}
module.exports = {
  Ears,
  after,
  called,
  cutIn,
  isBye,
  isEcho,
  isFiller,
  isMadeUp,
  isStop,
  clean,
  ARMED,
  FOLLOW,
};
