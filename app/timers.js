// Timers and reminders, in English and Bangla, with no AI. They are saved in
// timers.json in the data folder, so closing Ishara does not lose them: one
// that came due while Ishara was closed is told once at the next start.
// The wording and the way a timer survives a restart follow Mikuda (MIT).
const fs = require("node:fs");
const path = require("node:path");
const { englishTime, banglaTime } = require("./schedule");

const second = 1000;
const day = 24 * 3600000;
// A timer can be a second to a day. A reminder by the clock may be tomorrow's.
const longest = day;
const furthest = 2 * day;
const most = 20;
// A ring this much late was missed: Ishara was closed or the computer slept.
const late = 60 * second;
const digits = "০১২৩৪৫৬৭৮৯";
const banglaLetters = /[\u0980-\u09ff]/;

const nfc = (text) => String(text).normalize("NFC");
const latin = (text) => nfc(text).replace(/[০-৯]/g, (d) => digits.indexOf(d));
const inBangla = (text) => String(text).replace(/\d/g, (d) => digits[d]);
const re = (source, flags = "iu") => new RegExp(nfc(source), flags);

// ---- Lengths of time -----------------------------------------------------

const small =
  "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(
    " ",
  );
const tens = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
const wordsToDigits = (text) =>
  text
    .replace(
      new RegExp(
        `\\b(${tens.join("|")})(?:[ -](${small.slice(0, 9).join("|")}))?\\b`,
        "g",
      ),
      (_, ten, one) =>
        tens.indexOf(ten) * 10 + 20 + (one ? small.indexOf(one) + 1 : 0),
    )
    .replace(
      new RegExp(`\\b(${small.join("|")})\\b`, "g"),
      (_, w) => small.indexOf(w) + 1,
    );
const unitMs = (name) =>
  /^h/.test(name) ? 3600000 : /^m/.test(name) ? 60000 : second;
const englishPart = re(
  "\\s*(\\d{1,15}(?:\\.\\d{1,2})?|an?)\\s*(hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)(?![a-z])\\s*(?:(?:and|,)\\s*)?",
  "iy",
);
// "ten minutes", "half an hour", "1 hour and 30 minutes", "5 min". The whole
// text has to be a length, or it is not one.
function englishLength(text) {
  let rest = String(text)
    .toLowerCase()
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\ban hour and a half\b/, "90 minutes")
    .replace(/\bhalf an hour\b/, "30 minutes")
    .replace(/\b(?:a )?quarter of an hour\b/, "15 minutes")
    .replace(/\bhalf a minute\b/, "30 seconds");
  rest = wordsToDigits(rest);
  const part = new RegExp(englishPart.source, "iy");
  let total = 0;
  let found = 0;
  let at = 0;
  while (at < rest.length) {
    part.lastIndex = at;
    const m = part.exec(rest);
    if (!m) return null;
    const count = /^an?$/.test(m[1]) ? 1 : parseFloat(m[1]);
    total += count * unitMs(m[2]);
    found++;
    at = part.lastIndex;
  }
  return found > 0 && Number.isFinite(total) ? Math.round(total) : null;
}
const bnWords = {
  এক: 1,
  দুই: 2,
  তিন: 3,
  চার: 4,
  পাঁচ: 5,
  ছয়: 6,
  সাত: 7,
  আট: 8,
  নয়: 9,
  দশ: 10,
  পনেরো: 15,
  বিশ: 20,
  ত্রিশ: 30,
  পঞ্চাশ: 50,
};
const bnNumber = `(\\d{1,15}(?:\\.\\d{1,2})?|${Object.keys(bnWords).join("|")})`;
const bnUnit = "(সেকেন্ড|সেকেণ্ড|মিনিট|ঘণ্টা|ঘন্টা)(?:ের|র|ে)?";
const bnPart = re(
  `(?:(আধা|আধ|দেড়|সোয়া)|সাড়ে\\s*${bnNumber}|${bnNumber})\\s*${bnUnit}`,
  "gu",
);
const fractions = Object.fromEntries(
  Object.entries({ আধা: 0.5, আধ: 0.5, দেড়: 1.5, সোয়া: 1.25 }).map(([k, v]) => [
    nfc(k),
    v,
  ]),
);
const bnUnitMs = (name) =>
  /^ঘ/u.test(name) ? 3600000 : /^মি/u.test(name) ? 60000 : second;
const bnNumberOf = (word) =>
  /^\d/.test(word) ? parseFloat(word) : bnWords[word];
// The first length in the text: "১০ মিনিট", "আধা ঘণ্টা", "১ ঘণ্টা ৩০ মিনিট",
// with "পরে" after it if it is there. Where it is, and how long it is.
function banglaLength(text) {
  const parts = [...text.matchAll(new RegExp(bnPart.source, "gu"))];
  if (!parts.length) return null;
  const first = parts[0];
  let end = first.index + first[0].length;
  let total = 0;
  let used = 0;
  for (const m of parts) {
    if (used && !/^\s*(?:ও|এবং|আর)?\s*$/u.test(text.slice(end, m.index))) break;
    const unit = bnUnitMs(m[4]);
    const count = m[1]
      ? fractions[nfc(m[1])]
      : m[2]
        ? bnNumberOf(m[2]) + 0.5
        : bnNumberOf(m[3]);
    total += count * unit;
    end = m.index + m[0].length;
    used++;
  }
  const after = /^\s*(?:পরে|পরেই|পর|বাদে)(?![\p{L}\p{M}])/u.exec(
    text.slice(end),
  );
  if (after) end += after[0].length;
  return Number.isFinite(total)
    ? { ms: Math.round(total), start: first.index, end }
    : null;
}

// ---- Times of day --------------------------------------------------------

const part = /am|pm|a\.m|p\.m|morning|afternoon|evening|o'?clock/i;
const bnPartOfDay = /ভোর|সকাল|দুপুর|বিকাল|বিকেল|সন্ধ্যা|রাত/u;
const wholeWord = (found, said) =>
  found && found.said.trim().toLowerCase() === said.trim().toLowerCase();
// “at 5 pm”, “17:30”, “noon”, “tomorrow at 9”. Without am or pm, a time up to
// 12 may be either, and the next one to come is meant.
function englishClock(text) {
  const tomorrow = /\btomorrow\b/i.test(text);
  const said = text
    .replace(/\btomorrow\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(?:for|on) /i, "");
  const named = /^(?:at )?(noon|midnight)$/i.exec(said);
  if (named)
    return {
      hour: /noon/i.test(named[1]) ? 12 : 0,
      minute: 0,
      ambiguous: false,
      tomorrow,
    };
  const found = englishTime(said);
  if (!wholeWord(found, said)) return null;
  const [hour, minute] = found.at.split(":").map(Number);
  return {
    hour,
    minute,
    ambiguous: !part.test(found.said) && hour >= 1 && hour <= 12,
    tomorrow,
  };
}
// The whole of the text, as a length or as a time of day.
function englishWhen(text) {
  const said = text.trim();
  const ms = englishLength(said.replace(/^(?:in|after|for) /i, ""));
  if (ms !== null) return { kind: "set", ms };
  const clock = englishClock(said);
  return clock && { kind: "at", ...clock };
}
// The text after “remind me”. The time comes first (“in 20 minutes to call”)
// or last (“to call at 5 pm”); what is left is what to say when it is due.
function englishReminder(rest) {
  const text = rest.trim();
  if (/^to\s/i.test(text)) {
    const body = text.slice(3);
    for (const at of [...body.matchAll(/\s+/g)].map((m) => m.index)) {
      const tail = body.slice(at).trim();
      if (!/^(?:in|after|at|on|tomorrow|for)\b/i.test(tail)) continue;
      const when = englishWhen(tail);
      if (when) return { ...when, about: body.slice(0, at).trim() };
    }
    return null;
  }
  for (const m of text.matchAll(/\s+(?:to|that)\s+/gi)) {
    const when = englishWhen(text.slice(0, m.index));
    if (when)
      return { ...when, about: text.slice(m.index + m[0].length).trim() };
  }
  const when = englishWhen(text);
  return when && { ...when, about: "" };
}

const reminderVerb = re(
  "(?:মনে\\s*করি(?:য়ে|এ)\\s*দ(?:িও|াও|িন|েবে|িবে|েন)|মনে\\s*করাও|মনে\\s*করিও|রিমাইন্ডার\\s*(?:দাও|দিও|দিন|সেট\\s*করো)|রিমাইন্ড(?:\\s*করো|\\s*করুন|\\s*দিও)?)",
  "u",
);
const politeBangla = re(
  "(?:^|\\s)(?:আমাকে|আমায়|একটু|প্লিজ|দয়া করে)(?=\\s|$)",
  "gu",
);
const tidy = (text) =>
  text
    .replace(politeBangla, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s,:;।-]+|[\s,:;-]+$/gu, "")
    .trim();
const tomorrowWord = re("(?:^|\\s)(?:আগামীকাল|আগামী কাল|কাল)(?=\\s|$)", "u");
// A length or a time of day somewhere in the text, and the text without it.
function banglaWhen(text) {
  const length = banglaLength(text);
  if (length)
    return {
      when: { kind: "set", ms: length.ms },
      rest: text.slice(0, length.start) + " " + text.slice(length.end),
    };
  const tomorrow = tomorrowWord.exec(text);
  const clean = tomorrow
    ? text.slice(0, tomorrow.index) +
      " " +
      text.slice(tomorrow.index + tomorrow[0].length)
    : text;
  const found = banglaTime(clean);
  if (!found) return null;
  const [hour, minute] = found.at.split(":").map(Number);
  const at = clean.indexOf(found.said);
  return {
    when: {
      kind: "at",
      hour,
      minute,
      ambiguous: !bnPartOfDay.test(found.said) && hour >= 1 && hour <= 12,
      tomorrow: !!tomorrow,
    },
    rest: clean.slice(0, at) + " " + clean.slice(at + found.said.length),
  };
}

// ---- What was asked ------------------------------------------------------

const forTimer = new Set(
  "টাইমার টাইমারটা দাও দিন দিও সেট করো করুন কর চালু শুরু লাগাও একটা একটি প্লিজ".split(
    " ",
  ),
);
const cancelEnglish =
  /^(?:cancel|stop|clear|delete|remove|dismiss|turn off)(?: (?:the|my|all|that|this|every|any))*(?: (timer|reminder)s?)(?: please)?$/i;
const leftEnglish = [
  /^how (?:much time|long)(?: is| are| do i have| have i got)?(?: there)? (?:left|remaining)(?: (?:on|for) (?:the|my) (?:timer|reminder)s?)?$/i,
  /^(?:the )?time (?:is )?(?:left|remaining)$/i,
  /^how long (?:until|till|before) (?:the|my) (?:timer|reminder)(?: (?:ends|rings|goes off|is done))?$/i,
  /^what(?:'s| is) left on (?:the|my) timer$/i,
];
const leftBangla = re(
  "(?:কত\\s*সময়|কতক্ষণ|কত\\s*মিনিট).*(?:বাকি|বাকী|আছে)|আর কত সময়",
  "u",
);
const clean = (input) => {
  let text = nfc(input).trim();
  if (text.length > 300 || /[\n\r]/.test(text)) return "";
  return text
    .replace(/[.!?।]+$/u, "")
    .replace(/^(?:hey,?\s+)?(?:[ie]sh(?:a|aa)ra|ইশারা),?\s+/iu, "")
    .replace(/^please,?\s+/i, "")
    .replace(/^(?:can|could|would)\s+you\s+(?:please\s+)?/i, "")
    .replace(/,?\s+please$/i, "")
    .trim();
};

// What a request asks for, or null when it is not about a timer.
//   { kind: "set", ms, about, bn }   after a length (timer: true when a timer)
//   { kind: "at", hour, minute, ambiguous, tomorrow, about, bn }
//   { kind: "cancel", what, bn }     { kind: "left", bn }
function parse(input) {
  const text = clean(input);
  if (!text) return null;
  const bn = banglaLetters.test(text);
  return bn ? parseBangla(latin(text)) : parseEnglish(text);
}
function parseEnglish(text) {
  const cancel = cancelEnglish.exec(text);
  if (cancel)
    return { kind: "cancel", what: cancel[1].toLowerCase(), bn: false };
  if (leftEnglish.some((pattern) => pattern.test(text)))
    return { kind: "left", bn: false };
  const timer =
    /^(?:(?:set|start|create|make|begin)(?: me)?(?: up)? )?(?:an? )?(?:timer|countdown)(?: (?:for|of))? (.+)$/i.exec(
      text,
    ) ||
    /^(?:(?:set|start|create|make)(?: me)?(?: up)? )?(?:an? )?(.+?) (?:timer|countdown)$/i.exec(
      text,
    );
  if (timer) {
    const ms = englishLength(timer[1]);
    return ms !== null
      ? { kind: "set", ms, about: "", bn: false, timer: true }
      : null;
  }
  const remind =
    /^(?:remind me|(?:set|create|add|make)(?: me)? an? reminder)(?: (.+))?$/i.exec(
      text,
    );
  if (!remind?.[1]) return null;
  const found = englishReminder(remind[1]);
  return found && { ...found, bn: false };
}
function parseBangla(text) {
  const timerWord = /টাইমার/u.test(text);
  const reminderWord = /রিমাইন্ডার/u.test(text);
  if (
    (timerWord || reminderWord) &&
    /বাতিল|বন্ধ|ক্যানসেল|মুছে|থামাও|থামান/u.test(text) &&
    text.length < 60
  )
    return { kind: "cancel", what: timerWord ? "timer" : "reminder", bn: true };
  if (leftBangla.test(text) && text.length < 60)
    return { kind: "left", bn: true };
  const verb = reminderVerb.exec(text);
  if (verb) {
    const before = text.slice(0, verb.index);
    const after = text.slice(verb.index + verb[0].length);
    for (const [in_, other] of [
      [before, after],
      [after, before],
    ]) {
      const found = banglaWhen(in_);
      if (!found) continue;
      const about = tidy(found.rest + " " + other);
      return { ...found.when, about, bn: true };
    }
    return null;
  }
  if (!timerWord) return null;
  const length = banglaLength(text);
  if (!length) return null;
  const left = (text.slice(0, length.start) + " " + text.slice(length.end))
    .split(/[\s,।]+/u)
    .filter(Boolean);
  if (left.some((word) => !forTimer.has(word))) return null;
  return { kind: "set", ms: length.ms, about: "", bn: true, timer: true };
}

// ---- Saying it -----------------------------------------------------------

// “6 minutes 30 seconds”, in the words of the language of the request.
function lengthText(ms, tr, bn) {
  const total = Math.max(1, Math.ceil(ms / second));
  const h = Math.floor(total / 3600);
  const m = Math.floor(total / 60) % 60;
  const s = total % 60;
  const n = (count) => (bn ? inBangla(count) : String(count));
  const out = [];
  if (h)
    out.push(tr(h === 1 ? "{count} hour" : "{count} hours", { count: n(h) }));
  if (m)
    out.push(
      tr(m === 1 ? "{count} minute" : "{count} minutes", { count: n(m) }),
    );
  if (s && !h)
    out.push(
      tr(s === 1 ? "{count} second" : "{count} seconds", { count: n(s) }),
    );
  return out.join(" ");
}
// “5:00 PM”, “2:00 AM tomorrow”. A Bangla reader gets “বিকেল ৫:০০”.
function clockText(when, now, tr, bn) {
  const date = new Date(when);
  const hour = date.getHours();
  const time = `${((hour + 11) % 12) + 1}:${String(date.getMinutes()).padStart(2, "0")}`;
  let said;
  if (!bn) said = tr(hour < 12 ? "{time} AM" : "{time} PM", { time });
  else {
    const t = { time: inBangla(time) };
    said =
      hour >= 5 && hour < 12
        ? tr("{time} in the morning", t)
        : hour >= 12 && hour < 16
          ? tr("{time} in the afternoon", t)
          : hour >= 16 && hour < 19
            ? tr("{time} in the evening", t)
            : tr("{time} at night", t);
  }
  const today = new Date(now);
  const same =
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate();
  return same ? said : tr("{time} tomorrow", { time: said });
}
// The next time the clock shows this, by the wall clock of this computer.
function nextClock(now, { hour, minute, ambiguous, tomorrow }) {
  const today = new Date(now);
  const hours = ambiguous ? [hour % 12, (hour % 12) + 12] : [hour];
  const at = (h, days) =>
    new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() + days,
      h,
      minute,
      0,
      0,
    ).getTime();
  // Tomorrow at 9 is in the morning.
  if (tomorrow) return at(hours[0], 1);
  return Math.min(...hours.map((h) => (at(h, 0) > now ? at(h, 0) : at(h, 1))));
}

// ---- The saved list ------------------------------------------------------

function valid(item) {
  if (!item || typeof item !== "object") return null;
  if (typeof item.due !== "number" || !Number.isFinite(item.due)) return null;
  if (item.about !== undefined && typeof item.about !== "string") return null;
  return {
    due: item.due,
    about: (item.about || "").slice(0, 200),
    timer: item.timer === true,
    ms: Number.isFinite(item.ms) && item.ms > 0 ? item.ms : 0,
    bn: item.bn === true,
  };
}
class Timers {
  // `tr(bn)` gives the translator for Bangla or for the menu language.
  constructor({ file, tr, now = () => Date.now() }) {
    this.file = file;
    this.tr = tr;
    this.now = now;
    this.list = this.load();
  }
  load() {
    try {
      const saved = JSON.parse(fs.readFileSync(this.file, "utf8"));
      return (Array.isArray(saved?.timers) ? saved.timers : [])
        .map(valid)
        .filter(Boolean)
        .slice(0, most);
    } catch {
      return [];
    }
  }
  // Not saved only means it is lost if Ishara closes.
  save() {
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      const next = this.file + ".tmp";
      fs.writeFileSync(next, JSON.stringify({ timers: this.list }), {
        mode: 0o600,
      });
      fs.renameSync(next, this.file);
    } catch {}
  }
  // The timers that ended, once each: what to say, and in which language.
  due() {
    const now = this.now();
    const rung = this.list.filter((t) => t.due <= now);
    if (!rung.length) return [];
    this.list = this.list.filter((t) => t.due > now);
    this.save();
    return rung
      .sort((a, b) => a.due - b.due)
      .map((t) => {
        const tr = this.tr(t.bn);
        const said = t.about
          ? tr("Reminder: {about}", { about: t.about })
          : t.timer && t.ms
            ? tr("Your {time} timer is done", {
                time: lengthText(t.ms, tr, t.bn),
              })
            : tr("Reminder");
        return {
          text:
            now - t.due > late
              ? tr("This was due at {time}. {text}", {
                  time: clockText(t.due, t.due, tr, t.bn),
                  text: said,
                })
              : said,
          bn: t.bn,
        };
      });
  }
  // What to say, or null when the request is not about a timer.
  ask(input) {
    const ask = parse(input);
    if (!ask) return null;
    const tr = this.tr(ask.bn);
    const now = this.now();
    if (ask.kind === "cancel") return this.cancel(ask, tr);
    if (ask.kind === "left") return this.left(now, tr, ask.bn);
    const due = ask.kind === "at" ? nextClock(now, ask) : now + ask.ms;
    const wait = due - now;
    if (wait < second || wait > (ask.kind === "at" ? furthest : longest))
      return tr("A timer can be from 1 second to 24 hours.");
    if (this.list.length >= most)
      return tr("Too many timers are set. Cancel one first.");
    this.list.push({
      due,
      about: ask.about,
      timer: ask.timer === true,
      ms: ask.kind === "set" ? ask.ms : 0,
      bn: ask.bn,
    });
    this.save();
    if (ask.timer)
      return tr("Timer set for {time}", {
        time: lengthText(ask.ms, tr, ask.bn),
      });
    if (ask.kind === "set") {
      const time = lengthText(ask.ms, tr, ask.bn);
      return ask.about
        ? tr("I’ll remind you in {time} to {about}", { time, about: ask.about })
        : tr("I’ll remind you in {time}", { time });
    }
    const time = clockText(due, now, tr, ask.bn);
    return ask.about
      ? tr("I’ll remind you at {time} to {about}", { time, about: ask.about })
      : tr("I’ll remind you at {time}", { time });
  }
  cancel({ what, bn }, tr) {
    const isTimer = what === "timer";
    const gone = this.list.filter((t) => t.timer === isTimer).length;
    this.list = this.list.filter((t) => t.timer !== isTimer);
    if (gone) this.save();
    if (!gone)
      return tr(isTimer ? "There is no timer." : "There is no reminder.");
    if (gone === 1)
      return tr(isTimer ? "Cancelled the timer." : "Cancelled the reminder.");
    const count = bn ? inBangla(gone) : gone;
    return tr(
      isTimer ? "Cancelled {count} timers." : "Cancelled {count} reminders.",
      {
        count,
      },
    );
  }
  left(now, tr, bn) {
    if (!this.list.length) return tr("There is no timer.");
    const soonest = [...this.list].sort((a, b) => a.due - b.due)[0];
    const time = lengthText(soonest.due - now, tr, bn);
    if (this.list.length > 1)
      return tr("{time} left on the next of {count}", {
        time,
        count: bn ? inBangla(this.list.length) : this.list.length,
      });
    return soonest.about && !soonest.timer
      ? tr("{time} left for {about}", { time, about: soonest.about })
      : tr("{time} left", { time });
  }
}
module.exports = { parse, Timers, lengthText, clockText };
