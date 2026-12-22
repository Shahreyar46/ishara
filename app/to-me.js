// Sends a finished report to the person's own WhatsApp. No AI chooses the chat
// or the text: WhatsApp itself opens the chat of the number they entered, and
// nothing is sent unless the text reads back exactly from that chat.
const digits = "০১২৩৪৫৬৭৮৯";
// “+880 17…”, “00880 17…” or a number in Bangladesh, such as “017…”.
function ownNumber(value) {
  const said = String(value ?? "")
    .normalize("NFC")
    .replace(/[০-৯]/g, (d) => digits.indexOf(d))
    .replace(/[\s().-]/g, "");
  if (/^01\d{9}$/.test(said)) return "88" + said;
  const found = /^(?:\+|00)?([1-9]\d{7,14})$/.exec(said);
  return found ? found[1] : "";
}
// WhatsApp writes bold with one star and has no headings or named links.
const forChat = (text) =>
  String(text)
    .replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, "$1: $2")
    .replace(/^\s*#{1,6}\s+(.+)$/gm, "*$1*")
    .replace(/\*\*([^*\n]+)\*\*/g, "*$1*")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
// Editors change spaces, line breaks and list signs. The words have to match.
const words = (text) =>
  String(text)
    .normalize("NFC")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, "");

// One typing step takes up to 5000 characters. A longer report goes into the
// same message box in parts, each ending at a line where it can.
function pieces(text, most = 4000) {
  const all = [];
  let rest = String(text);
  while (rest.length > most) {
    const cut = rest.lastIndexOf("\n", most);
    const end = cut > most / 2 ? cut + 1 : most;
    all.push(rest.slice(0, end));
    rest = rest.slice(end);
  }
  if (rest) all.push(rest);
  return all;
}
async function sendToMe(
  { number, title, text },
  { open, front, type, press, copied, wait, sending = () => {} },
) {
  if (!ownNumber(number)) throw Error("Enter your number first.");
  // Only the chat of this number gets the title, so reading it back later
  // proves that the text stands in the right place.
  await open(
    `whatsapp://send?phone=${ownNumber(number)}&text=${encodeURIComponent(title + "\n")}`,
  );
  let there = false;
  for (let i = 0; i < 100 && !there; i++) {
    await wait(200);
    there = front();
  }
  if (!there) throw Error("WhatsApp didn’t open.");
  const all = async () => {
    await press("ctrl+a");
    const text = await copied();
    await press("right");
    return words(text);
  };
  // A cold start takes a while before the chat is there.
  let ready = false;
  for (let i = 0; i < 12 && !ready; i++) {
    await wait(1200);
    if (!front()) throw Error("WhatsApp didn’t stay in front.");
    ready = (await all()) === words(title);
  }
  if (!ready)
    throw Error("WhatsApp didn’t open your own chat. Check the number.");
  for (const part of pieces(text)) await type(part);
  await wait(500);
  if (!front() || (await all()) !== words(title + text))
    throw Error("The text didn’t arrive in your chat, so nothing was sent.");
  // From here on it may have been sent, so it is never tried again.
  sending();
  await press("enter");
}
// Posts a report in a chat or group the person named, such as “News”. WhatsApp
// names the chat in its message box, so nothing goes out unless that box says
// it writes to exactly this chat and holds exactly this text.
async function sendToChat(
  { chat, text },
  { open, front, find, read, type, press, wait, sending = () => {} },
) {
  const name = String(chat ?? "").trim();
  if (!name) throw Error("Name the chat first.");
  const ours = (box) =>
    [`Type a message to group ${name}`, `Type a message to ${name}`].includes(
      box,
    );
  await open("whatsapp://");
  let there = false;
  for (let i = 0; i < 100 && !there; i++) {
    await wait(200);
    there = front();
  }
  if (!there) throw Error("WhatsApp didn’t open.");
  let box = null;
  // A cold start takes a while before the chats are there.
  for (let i = 0; i < 8 && !ours(box?.box); i++) {
    if (i) await wait(1500);
    box = await find(name).catch(() => null);
  }
  if (!ours(box?.box)) throw Error("WhatsApp has no chat with that name.");
  if (words(box.value))
    throw Error("That chat has an unsent text, so nothing was sent.");
  if (!front()) throw Error("WhatsApp didn’t stay in front.");
  for (const part of pieces(text)) await type(part);
  // A long text takes WhatsApp a moment.
  let now = null;
  for (let i = 0; i < 10 && words(now?.value) !== words(text); i++) {
    await wait(400);
    now = await read();
  }
  if (!front() || !ours(now.box) || words(now.value) !== words(text))
    throw Error("The text didn’t arrive in that chat, so nothing was sent.");
  // From here on it may have been sent, so it is never tried again.
  sending();
  await press("enter");
}
module.exports = { ownNumber, forChat, pieces, sendToMe, sendToChat };
