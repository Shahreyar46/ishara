// Plain sums need no AI. Only a request that is nothing but a sum counts.
const digits = "০১২৩৪৫৬৭৮৯";
const bangla = (text) => text.replace(/\d/g, (d) => digits[d]);
const number = "(-?\\d[\\d,]*(?:\\.\\d+)?)";
const signs = [
  ["+", /^(?:\+|plus|and|আর|এবং|ও|যোগ|প্লাস)$/u],
  ["−", /^(?:[-−–]|minus|বিয়োগ|মাইনাস|থেকে)$/u],
  ["×", /^(?:[×x*]|times|multiplied by|গুণ|গুণন|ইনটু|কে)$/u],
  ["÷", /^(?:[÷/]|divided by|ভাগ)$/u],
];
const words =
  "\\+|plus|and|আর|এবং|ও|যোগ|প্লাস|[-−–]|minus|বিয়োগ|মাইনাস|থেকে|[×x*]|times|multiplied by|গুণ|গুণন|ইনটু|কে|[÷/]|divided by|ভাগ";
const verb = [
  ["+", /যোগ|\badd\b|\bsum\b/u],
  ["−", /বিয়োগ|বাদ|\bsubtract\b/u],
  ["×", /গুণ|\bmultiply\b/u],
  ["÷", /ভাগ|\bdivide\b/u],
];
const calculator =
  /(?:(?:in|on|with|using|open) (?:the )?calculator(?: and)?|ক্যালকুলেটর(?:ে|টা|টাতে)?(?: (?:খুলে|খোলো|দিয়ে))?)[,।]?/u;
// What may stand around a sum. Anything else means a real request.
const around =
  /^(?:what|what's|is|how|much|calculate|work|out|sum|of|add|multiply|divide|subtract|tell me|and|the|please|equals?|=|\?|কত|হয়|হবে|হলো|করো|কর|করে|করলে|বলো|বলেন|দাও|আমাকে|একটু|যোগ|বিয়োগ|বাদ|গুণ|ভাগ|যোগফল|গুণফল|ভাগফল|হিসাব|দিলে|দিয়ে|তে|কে|কি)$/u;

function sum(input) {
  let text = String(input)
    .normalize("NFC")
    .toLowerCase()
    .replace(/[০-৯]/g, (d) => digits.indexOf(d))
    .replace(/(?<=\d)(?:কে|এর|র)(?= )/gu, (end) => " " + end)
    .replace(/[?।!]+\s*$/u, "")
    .replace(/\.$/, "")
    .trim();
  const shown = calculator.test(text);
  text = text.replace(calculator, " ").trim();
  let left;
  let right;
  let sign;
  let rest;
  const part = RegExp(
    `${number} ?(?:%|percent|শতাংশ|পারসেন্ট) (?:of )?${number}`,
    "u",
  ).exec(text);
  const of = RegExp(
    `${number} (?:এর|র) ${number} ?(?:%|percent|শতাংশ|পারসেন্ট)`,
    "u",
  ).exec(text);
  if (part || of) {
    const found = part || of;
    [left, right] = part ? [found[1], found[2]] : [found[2], found[1]];
    sign = "%";
    rest = text.replace(found[0], " ");
  } else {
    const found = RegExp(`${number}\\s*(${words})\\s*${number}`, "u").exec(
      text,
    );
    if (!found) return null;
    [, left, , right] = found;
    rest = text.replace(found[0], " ");
    // “450 আর 375 গুণ করো”: the verb says more than the word between them.
    sign =
      verb.find(([, say]) => say.test(rest))?.[0] ||
      signs.find(([, say]) => say.test(found[2]))[0];
    if (
      ["কে", "থেকে", "and", "আর", "এবং", "ও"].includes(found[2]) &&
      !verb.some(([, s]) => s.test(rest))
    )
      return null;
  }
  const extra = rest.split(/[\s,]+/).filter(Boolean);
  if (!extra.every((word) => around.test(word))) return null;
  const [a, b] = [left, right].map((n) => Number(n.replaceAll(",", "")));
  if (![a, b].every((n) => Math.abs(n) < 1e12) || (sign === "÷" && !b))
    return null;
  const value = {
    "+": a + b,
    "−": a - b,
    "×": a * b,
    "÷": a / b,
    "%": (a * b) / 100,
  }[sign];
  const show = (n) =>
    Number(n.toPrecision(12)).toLocaleString("en-US", {
      maximumFractionDigits: 8,
    });
  const line =
    sign === "%"
      ? `${show(b)} × ${show(a)}% = ${show(value)}`
      : `${show(a)} ${sign} ${show(b)} = ${show(value)}`;
  const word = {
    "+": "plus",
    "−": "minus",
    "×": "times",
    "÷": "divided by",
  }[sign];
  return {
    answer: /[\u0980-\u09ff]/u.test(input) ? bangla(line) : line,
    // Said aloud when the answer's language has no voice here.
    spoken:
      sign === "%"
        ? `${show(a)} percent of ${show(b)} is ${show(value)}`
        : `${show(a)} ${word} ${show(b)} is ${show(value)}`,
    // For someone who wants to see it in Calculator.
    typed: shown
      ? sign === "%"
        ? `${b}*${a}/100`
        : `${a}${{ "+": "+", "−": "-", "×": "*", "÷": "/" }[sign]}${b}`
      : "",
  };
}
module.exports = { sum };
