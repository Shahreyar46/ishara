// “Every weekday at 8:00 …” in English and Bangla. Read on this computer, and
// only when the whole phrase is clear. Everything else stays a normal request.
const hour = 3600000;
const digits = "০১২৩৪৫৬৭৮৯";
const latin = (text) =>
  String(text)
    .normalize("NFC")
    .replace(/[০-৯]/g, (d) => digits.indexOf(d));
const everyDay = [0, 1, 2, 3, 4, 5, 6];
const english = "sun mon tues wednes thurs fri satur".split(" ");
const bangla = ["রবি", "সোম", "মঙ্গল", "বুধ", "বৃহস্পতি|বৃহঃ", "শুক্র", "শনি"].map(
  (name) => name.normalize("NFC"),
);
const end = "(?![\\p{L}\\p{M}\\d])";
const re = (source, flags = "iu") =>
  new RegExp(
    source.normalize("NFC").replace(/ \?/g, "\\s*").replace(/ +/g, "\\s+"),
    flags,
  );
const enDay = `(?:${english.join("|")})days?`;
const bnDay = `(?:${bangla.join("|")})(?:বার)(?:ে)?`;
const days = [
  [re(`(?:every ?day|each day|daily)${end}`), () => everyDay],
  [
    re(`(?:every |on )?(?:week ?days?|work(?:ing)? ?days?)${end}`),
    () => [1, 2, 3, 4, 5],
  ],
  [
    re(`every ${enDay}(?:(?:,| and|, and) ${enDay})*${end}`),
    (found) =>
      english.flatMap((name, i) => (re(`${name}day`).test(found) ? [i] : [])),
  ],
  [re(`(?:প্রতিদিন|প্রত্যেক দিন|প্রতি দিন|রোজ)${end}`), () => everyDay],
  // The working week in Bangladesh.
  [re(`(?:প্রতি )?কর্মদিবসে?${end}`), () => [0, 1, 2, 3, 4]],
  [
    re(`(?:প্রতি|প্রত্যেক) ${bnDay}(?:(?:,| ও| আর| এবং) ${bnDay})*${end}`),
    (found) =>
      bangla.flatMap((name, i) =>
        re(`(?:${name})বার`).test(found) ? [i] : [],
      ),
  ],
];
const repeats = [
  [re(`every (\\d{1,2})? ?hours?${end}`), (n) => +(n || 1)],
  [re(`প্রতি (\\d{1,2}) ঘণ্টায়${end}`), (n) => +n],
  [re(`প্রতি ঘণ্টায়${end}`), () => 1],
];
const enTime = re(
  `(?:at )?(\\d{1,2})(?:[:.](\\d{2}))? ?(am|pm|a\\.m\\.|p\\.m\\.|(?:o'?clock )?in the (?:morning|afternoon|evening)|o'?clock)?${end}`,
);
const bnTime = re(
  `(?:(ভোর|সকাল|দুপুর|বিকাল|বিকেল|সন্ধ্যা|রাত)ে? )?(সাড়ে|সোয়া|পৌনে)? ?(\\d{1,2})(?:[:.](\\d{2}))? ?(?:টা|টায়|টার সময়|মিনিটে|এ)?${end}`,
);
// These ask for something in a calendar or a clock, not for work at that time.
const elsewhere =
  /\b(?:calendar|alarm|reminder|remind me|timer)\b|ক্যালেন্ডার|অ্যালার্ম|এলার্ম|রিমাইন্ডার|টাইমার/iu;

const two = (n) => String(n).padStart(2, "0");
const valid = (h, m) =>
  h >= 0 && h < 24 && m >= 0 && m < 60 ? two(h) + ":" + two(m) : "";
function englishTime(text) {
  const found = enTime.exec(text);
  if (!found || (!/^at/i.test(found[0]) && !found[2] && !found[3])) return null;
  let h = +found[1];
  const part = (found[3] || "").toLowerCase();
  if (/^p|afternoon|evening/.test(part) && h < 12) h += 12;
  if (/^a|morning/.test(part) && h === 12) h = 0;
  const at = valid(h, +(found[2] || 0));
  return at && { at, said: found[0] };
}
function banglaTime(text) {
  const found = bnTime.exec(text);
  // A bare number could be anything.
  if (!found || (!found[1] && !/টা|এ$/u.test(found[0]) && !found[4]))
    return null;
  let h = +found[3];
  const part = found[1] || "";
  if (/বিকা|বিকে|সন্ধ্যা/u.test(part) && h < 12) h += 12;
  if (part === "দুপুর" && h < 6) h += 12;
  if (part === "রাত") h = h === 12 ? 0 : h > 5 && h < 12 ? h + 12 : h;
  let minutes = h * 60 + +(found[4] || 0);
  const shift = (found[2] || "").normalize("NFC");
  minutes += { সাড়ে: 30, সোয়া: 15, পৌনে: -15 }[shift] ?? extra(shift);
  const at = valid(Math.floor(minutes / 60), minutes % 60);
  return at && { at, said: found[0] };
}
// “ড়” and “য়” have two spellings, and the table above may carry the other.
const extra = (word) =>
  word ? (word.startsWith("সা") ? 30 : word.startsWith("সো") ? 15 : -15) : 0;

function readSchedule(input) {
  // Numbers are read as 0–9, and the task keeps them as they were written.
  const said = String(input).normalize("NFC").trim();
  const text = latin(said);
  const without = (at, length) =>
    tidy(said.slice(0, at) + " " + said.slice(at + length));
  if (text.length > 2000 || elsewhere.test(text)) return null;
  const tidy = (rest) =>
    rest
      .replace(/\s+/g, " ")
      .replace(/^[\s,:;।-]+|[\s,:;-]+$/gu, "")
      .trim();
  for (const [pattern, hours] of repeats) {
    const found = pattern.exec(text);
    if (!found || !atEdge(text, found)) continue;
    const every = hours(found[1]);
    const rest = without(found.index, found[0].length);
    if (every >= 1 && every <= 24 && rest.length > 3)
      return { when: { every }, text: rest };
  }
  for (const [pattern, which] of days) {
    const found = pattern.exec(text);
    if (!found) continue;
    const after = text.slice(found.index + found[0].length);
    const time = /[\u0980-\u09ff]/.test(found[0])
      ? banglaTime(after)
      : englishTime(after);
    // The time has to follow the day at once: “every day at 8”.
    if (!time || after.indexOf(time.said) > 3) continue;
    const phrase = text.slice(
      found.index,
      found.index +
        found[0].length +
        after.indexOf(time.said) +
        time.said.length,
    );
    if (!atEdge(text, { 0: phrase, index: found.index })) continue;
    const rest = without(found.index, phrase.length);
    if (rest.length > 3)
      return { when: { days: which(found[0]), at: time.at }, text: rest };
  }
  return null;
}
// At the start, after a name such as “Rina,” or at the very end.
function atEdge(text, { 0: phrase, index }) {
  const before = text.slice(0, index).trim();
  const after = text.slice(index + phrase.length).trim();
  return (
    !after.replace(/[.।!]/gu, "") ||
    !before ||
    (/[,:]$/.test(before) && before.length < 45)
  );
}
const validWhen = (when) =>
  !!when &&
  typeof when === "object" &&
  (Number.isInteger(when.every)
    ? when.every >= 1 && when.every <= 24
    : /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(when.at) &&
      Array.isArray(when.days) &&
      when.days.length > 0 &&
      when.days.every((d) => everyDay.includes(d)));
// The first moment after `from`, by the clock on the wall. Going through Date
// keeps 8:00 at 8:00 when summer time begins or ends.
function nextTime(when, from) {
  if (when.every) return from + when.every * hour;
  const [h, m] = when.at.split(":").map(Number);
  const day = new Date(from);
  for (let i = 0; i < 8; i++) {
    const at = new Date(
      day.getFullYear(),
      day.getMonth(),
      day.getDate() + i,
      h,
      m,
    );
    if (at > from && when.days.includes(at.getDay())) return at.getTime();
  }
  return null;
}
module.exports = {
  readSchedule,
  nextTime,
  validWhen,
  hour,
  englishTime,
  banglaTime,
};
