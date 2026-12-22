const test = require("node:test");
const assert = require("node:assert/strict");
const { banglaCommand, plainLetters } = require("../app/bangla");
const { LocalCommands, said, answersIn } = require("../app/commands");
const { translate } = require("../app/i18n");

test("clear Bangla commands become the English phrase", () => {
  for (const [heard, wanted] of [
    ["কপি করো", "copy"],
    ["কপি করে দাও", "copy"],
    ["কপি করুন", "copy"],
    ["পেস্ট করো", "paste"],
    ["কাট করো", "cut"],
    ["আনডু করো", "undo"],
    ["আগের অবস্থায় ফেরাও", "undo"],
    ["রিডু করো", "redo"],
    ["সেভ করো", "save"],
    ["সব সিলেক্ট করো", "select all"],
    ["নতুন ট্যাব খোলো", "new tab"],
    ["ট্যাব বন্ধ করো", "close tab"],
    ["বন্ধ করা ট্যাব আবার খোলো", "reopen tab"],
    ["রিফ্রেশ করো", "refresh"],
    ["পেছনে যাও", "go back"],
    ["পিছনে যাও", "go back"],
    ["সামনে যাও", "go forward"],
    ["জুম ইন করো", "zoom in"],
    ["জুম আউট করো", "zoom out"],
    ["ডেস্কটপ দেখাও", "show desktop"],
    ["ছোট করো", "minimize it"],
    ["এটা ছোট করো", "minimize it"],
    ["বড় করো", "maximize it"],
    ["এটা বন্ধ করো", "close it"],
    ["বন্ধ করো", "close it"],
    ["সব ছোট করো", "minimize all"],
    ["কী কী খোলা আছে?", "what is open"],
    ["নিচে যাও", "scroll down"],
    ["নিচে নামো", "scroll down"],
    ["উপরে যাও", "scroll up"],
    ["ওপরে যান", "scroll up"],
    ["সাউন্ড বাড়াও", "volume up"],
    ["ভলিউম বাড়াও", "volume up"],
    ["ভলিউম কমাও", "volume down"],
    ["শব্দ কমিয়ে দাও", "volume down"],
    ["শব্দ বন্ধ করো", "mute"],
    ["মিউট করো", "mute"],
    ["শব্দ চালু করো", "unmute"],
    ["পরের গান", "next song"],
    ["আগের গান", "previous song"],
    ["গান থামাও", "pause"],
    ["গান চালাও", "play"],
    ["লেখো আমি আসছি", "type আমি আসছি"],
    ["ইউটিউব খোলো", "open youtube"],
    ["ক্যালকুলেটর খুলে দাও", "open calculator"],
    ["নোটপ্যাড বন্ধ করো", "close notepad"],
    ["ফেসবুকে যাও", "go to facebook"],
    ["গুগলে বিড়াল খোঁজো", "search বিড়াল"],
    ["ইউটিউবে বাংলা গান সার্চ করো", "search youtube for বাংলা গান"],
    ["ইশারা, কপি করো প্লিজ", "copy"],
    ["Figma খোলো", "open figma"],
  ])
    assert.equal(banglaCommand(heard), plainLetters(wanted), heard);
});

test("letters written two ways, digits and joiners are made plain", () => {
  assert.equal(plainLetters("বড\u09BC"), "ব\u09DC");
  assert.equal(plainLetters("ঢ\u09BC"), "\u09DD");
  assert.equal(plainLetters("য\u09BC"), "\u09DF");
  assert.equal(plainLetters("৫০"), "50");
  assert.equal(plainLetters("ক\u200Dর"), "কর");
  assert.equal(banglaCommand("বড\u09BC করো"), "maximize it");
  assert.equal(banglaCommand("ক\u200Dপি করো"), "copy");
});

test("what needs thinking or is a question goes to the AI", () => {
  for (const heard of [
    "চিঠি লিখে দাও",
    "একটা ইমেইল লেখো বসকে",
    "লেখো একটা কবিতা",
    "কপি করব কীভাবে?",
    "কপি করব কীভাবে",
    "জাপানের রাজধানী কী?",
    "আজকের আবহাওয়া কেমন",
    "আমাকে একটা গল্প বলো",
    "অজানা জিনিস খোলো",
    "লেখো",
    "copy",
    "",
    "কপি করা কীভাবে শিখব",
  ])
    assert.equal(banglaCommand(heard), null, heard);
});

test("instant matching runs the ones already built in, from Bangla", () => {
  const commands = new LocalCommands(() => 0);
  const win = (text) => commands.match(text, "bn", "win32");
  assert.deepEqual(win("ইউটিউব খোলো"), {
    action: "open",
    text: "https://youtube.com/",
  });
  assert.deepEqual(win("নিচে নামো"), { action: "scroll", dy: 600 });
  assert.deepEqual(win("উপরে যাও"), { action: "scroll", dy: -600 });
  assert.deepEqual(win("নোটপ্যাড বন্ধ করো"), {
    action: "close",
    text: "notepad",
  });
  assert.deepEqual(win("ফেসবুকে যাও"), {
    action: "open",
    text: "https://facebook.com/",
  });
  assert.match(win("গুগলে বিড়াল খোঁজো").text, /google\.com\/search\?q=/);
  assert.deepEqual(win("লেখো আমি আসছি"), {
    action: "type",
    text: "আমি আসছি",
  });
  assert.equal(win("একটা ইমেইল লেখো বসকে"), undefined);
  assert.equal(win("কপি করব কীভাবে?"), undefined);
});

test("the answer to a Bangla command is in Bangla", () => {
  const tr = (text, values) => translate("en", text, values);
  const ask = "কপি করো";
  const bn = answersIn(ask, tr);
  const press = (text) => said({ action: "press", text }, bn);
  assert.equal(press("primary+c"), "কপি করেছি");
  assert.equal(press("primary+v"), "পেস্ট করেছি");
  assert.equal(press("primary+s"), "সেভ করেছি");
  const window = (op) => said({ action: "window", op, text: "current" }, bn);
  assert.equal(window("minimize"), "উইন্ডো ছোট করেছি");
  assert.equal(window("maximize"), "উইন্ডো বড় করেছি");
  assert.equal(press("volumeup"), "ভলিউম বাড়িয়েছি");
  // English requests keep English answers.
  assert.equal(said({ action: "press", text: "primary+c" }, tr), "Copied");
});

test("Bangla commands run the same built-in steps as English", () => {
  const { LocalCommands } = require("../app/commands");
  const local = new LocalCommands();
  const step = (text) => local.match(text, "bn", "win32");
  assert.deepEqual(step("কপি করো"), { action: "press", text: "primary+c" });
  assert.deepEqual(step("এটা ছোট করো"), {
    action: "window",
    op: "minimize",
    text: "current",
  });
  assert.equal(step("ভলিউম বাড়াও").text, "volumeup");
  assert.equal(step("পরের গান").text, "medianext");
  assert.deepEqual(step("কী কী খোলা আছে"), { action: "window", op: "list" });
  assert.equal(step("সব ছোট করো").text, "meta+d");
});

test("everyday ways to ask for an app open it without the AI", () => {
  for (const [heard, wanted] of [
    ["পেইন্ট অন করো", "open paint"],
    ["ক্রোম অন করে দাও", "open chrome"],
    ["পেইন্ট অ্যাপটা অন করো", "open paint"],
    ["পেইন্ট অ্যাপটা খোলো", "open paint"],
    ["আচ্ছা তুমি পেইন্ট অন করো", "open paint"],
    ["ক্রোম খোলো খোলো", "open chrome"],
    ["Chrome-এ যাও", "go to chrome"],
    ["Chrome ব্রাউজারে যাও", "go to chrome"],
    ["ক্রোম ব্রাউজারটা খোলো", "open chrome"],
  ])
    assert.equal(banglaCommand(heard), wanted, heard);
});

test("“now” and “my” before a request still open it without the AI", () => {
  for (const [heard, wanted] of [
    ["এখন তুমি আমার facebook এ যাও।", "go to facebook"],
    ["আমার ফেসবুক খোলো", "open facebook"],
    ["এখন ফেসবুক খোলো", "open facebook"],
    ["এবার ইউটিউব খোলো", "open youtube"],
  ])
    assert.equal(banglaCommand(heard), wanted, heard);
  // “My file” names nothing that can be opened. The AI looks.
  assert.equal(banglaCommand("আমার ফাইলটা খোলো"), null);
});

test("turning on something that is not an app is left to the AI", () => {
  for (const heard of ["লাইট অন করো", "ব্লুটুথ অন করো", "অ্যাপটা অন করো"])
    assert.equal(banglaCommand(heard), null, heard);
});

test("Messenger opens as a site, said in Bangla or English", () => {
  const commands = new LocalCommands(() => 0);
  for (const heard of ["মেসেঞ্জার খোলো", "মেসেঞ্জারে যাও", "open messenger"])
    assert.deepEqual(
      commands.match(heard, heard.startsWith("open") ? "en" : "bn", "win32"),
      { action: "open", text: "https://messenger.com/" },
      heard,
    );
});
