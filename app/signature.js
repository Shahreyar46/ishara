// People should know when an agent wrote to them, so what Ishara sends says so.
const line = "Sent from Ishara agent";
const signRule = `SIGN: Every message, comment and mail you send to people for the person ends with a line of its own: “${line}”. Always, also when the person doesn't mention it, and once. In a chat, type the text and this line together in one step, with a line break between them, and send it as one message. Searches, documents and forms don't get it.`;
const signed = (text) =>
  text.includes(line) ? text : text.trimEnd() + "\n\n" + line;
module.exports = { line, signRule, signed };
